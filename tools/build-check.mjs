// 앱에 들어간 게임이 앱 안과 같은 조건에서 열리는지 크롬으로 확인한다(휴대폰 실행을 대신하지는 못한다).
//   bash tools/build-apk.sh && node tools/build-check.mjs [사진 폴더]
// 완성된 APK 를 풀어 그 파일로만 답하고, 다른 주소로 나가려는 접속은 막고 적는다. speechSynthesis 를 지우고 AndroidTTS 를 흉내 낸다.
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {packageName} from './check-package.mjs';
if (!process.env.LOCKED) {
  const r = spawnSync('flock', ['/tmp/soccer-gpu-0', process.execPath, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, LOCKED: '1' } });
  process.exit(r.status ?? 1);
}
const { chromium } = createRequire('/')('playwright'),
  root = path.resolve(import.meta.dirname, '..'),
  apk = packageName,
  dir = path.join(root, 'build/apk-web'),
  shots = path.resolve(process.argv[2] || path.join(root, 'shots')),
  javaDir = path.join(root, 'android/app/src/main/java/com/yyjyw/englishsoccer'),
  src = fs.readFileSync(path.join(javaDir, 'Assets.java'), 'utf8'),
  types = Object.fromEntries([...src.matchAll(/"(\w+)", "(\w+\/[\w+.-]+)"/g)].map((m) => [m[1], m[2]])),
  // MainActivity 의 BACK 문장을 그대로 꺼내 쓴다
  back = [...fs.readFileSync(path.join(javaDir, 'MainActivity.java'), 'utf8').match(/BACK =([\s\S]*?);\n/)[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)]
    .map((m) => JSON.parse(`"${m[1]}"`))
    .join('');
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(shots, { recursive: true });
execFileSync('unzip', ['-q', path.join(root, 'build', apk), 'assets/web/*', '-d', dir]);
const bad = [],
  b = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--disable-accelerated-2d-canvas', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }),
  p = await b.newPage({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true });
p.setDefaultTimeout(60000);
p.on('pageerror', (e) => bad.push('오류 ' + e.message));
p.on('console', (m) => m.type() === 'error' && bad.push('콘솔 ' + m.text().slice(0, 300)));
await p.route('**/*', (r) => {
  const u = new URL(r.request().url()),
    f = path.join(dir, 'assets/web', decodeURIComponent(u.pathname));
  if (u.host !== 'appassets.androidplatform.net') return bad.push('바깥 접속 ' + u.href), r.abort();
  if (!fs.existsSync(f)) return bad.push('없는 파일 ' + u.pathname), r.fulfill({ status: 404 });
  r.fulfill({ body: fs.readFileSync(f), headers: { 'content-type': types[f.split('.').pop()] || 'application/octet-stream' } });
});
await p.addInitScript(() => {
  // 소프트웨어 렌더러에서는 검사하려는 프레임만 그린다.
  const raf = requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => f.name === 'frame' ? 0 : raf(f);
  delete Window.prototype.speechSynthesis;
  delete window.speechSynthesis;
  delete window.SpeechSynthesisUtterance;
  // Browser test double only. No physical microphone is exercised here.
  window.LocalMic = {
    available:()=>true, cancel(){},
    start(id){
      const emit=(status,text='')=>dispatchEvent(new CustomEvent('localmic',{detail:{id,status,text}}));
      setTimeout(()=>emit('loading'),5);
      if(document.getElementById('micNote')){
        if(!window.triedMic){window.triedMic=true;setTimeout(()=>emit('denied'),30);return;}
        setTimeout(()=>emit('ready'),25);
        setTimeout(()=>emit('result','jake is going to the garden'),360);
        return;
      }
      setTimeout(()=>emit('ready'),25);
      const prompt=SG.q[7].speak;
      const trial=window.trial=(window.trial||0)+1;
      setTimeout(()=>emit('result',trial===1?prompt.split(/\s+/).slice(1).join(' '):trial===2?'unrelated':prompt),220);
    },
  };
  window.said = [];
  window.AndroidTTS = {
    ready: () => true,
    speak: (...a) => (said.push(a), setTimeout(() => dispatchEvent(new CustomEvent('androidtts', { detail: 'end' })), 50)),
    stop: () => said.push('stop'),
  };
});
const t0 = Date.now(),
  shot = (n) => p.screenshot({ path: path.join(shots, n + '.png'), timeout: 120000 });
try {
  await p.goto('https://appassets.androidplatform.net/index.html');
  await p.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 240000 });
  console.log('첫 화면', Date.now() - t0, 'ms');
  await p.waitForTimeout(500);
  await p.evaluate(()=>SG.tick(.04));
  await shot('app-menu');
  const hero=await p.evaluate(()=>{
    const c=SG.st.chars[9];
    return [c.root.visible,c.tilt.visible,c.p.level,c.root.position.toArray()];
  });
  console.log('첫 화면 주장',hero);
  if(!hero[0]||!hero[1]||hero[2]!==0)bad.push('첫 화면 주장 표시 실패');
  console.log('글꼴', await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight + ' ' + f.style).join(' | ')));
  const u = await p.evaluate(
    () =>
      new Promise((ok) => {
        const u = new SpeechSynthesisUtterance('Hello');
        u.rate = 0.9;
        u.onend = () => ok(JSON.stringify(said));
        speechSynthesis.speak(u);
        setTimeout(() => ok('끝 알림 없음'), 3000);
      }),
  );
  console.log('읽어 주기 다리', u);
  if (!u.includes('["Hello","en-US",0.9]')) bad.push('읽어 주기 다리가 이어지지 않음');
  const b0 = await p.evaluate(back);
  console.log('첫 화면에서 뒤로 가기', b0, '(false 면 앱 끝내기 안내)');
  if (b0 !== false) bad.push('첫 화면에서 뒤로 가기로 앱을 끝낼 수 없음');
  // 경기 영어는 기기 음성이 없는 환경에서도 오프라인 녹음으로 재생되어야 한다.
  await p.evaluate(()=>{
    window.clips=[];
    const original=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function() {
      this.addEventListener('playing',()=>clips.push([this.src,this.playbackRate]),{once:true});
      return original.call(this);
    };
  });
  const tap=async selector=>{
    await p.locator(selector).first().tap({timeout:12000});
    await p.waitForTimeout(250);
  };
  await tap('[data-m=club]');
  await p.evaluate(()=>SG.tick(.04));
  await shot('app-face');
  const captain=await p.evaluate(()=>[document.querySelector('#modelName').textContent,SG.st.chars[9].root.visible,SG.st.chars[9].tilt.visible,SG.st.chars[9].p.level]);
  console.log('주장 근접 화면',captain);
  if(!captain[0].includes('윤성현')||!captain[1]||!captain[2]||captain[3]!==0)bad.push('주장 표시 오류');
  await tap('[data-pose="1"]');
  await tap('#modelTools [data-turn="1"]');
  await tap('#modelTools [data-size]');
  await p.evaluate(()=>{
    const s=SG.st;s.dry=true;
    for(let i=0;i<55;i++)SG.tick(.04);
    s.dry=false;SG.tick(.04);
  });
  await shot('app-player');
  if(!await p.evaluate(()=>SG.st.chars[1].root.visible&&!SG.st.chars[9].root.visible&&SG.st.cam.fov>26))bad.push('선수 선택 또는 전신 보기 실패');
  await tap('[data-pose="0"]');
  if(!await p.evaluate(()=>SG.st.chars[0].root.visible&&document.querySelector("#modelTools [data-size]").textContent==="얼굴"))bad.push("선수 변경 시 전신 보기 유지 실패");
  await tap('[data-x=q]');
  if(await p.evaluate(()=>!!document.querySelector('#modelTools')||!SG.st.ball.visible))bad.push('선수 카드 종료 실패');
  await tap('[data-m=ear]');
  await shot('app-ear');
  await tap('[data-x=testmic]');
  await tap('[data-x=mic]');
  await p.waitForFunction(()=>document.getElementById('micNote')?.textContent.includes('권한'),null,{timeout:3000});
  await tap('[data-x=mic]');
  await p.waitForFunction(()=>document.getElementById('micNote')?.textContent.includes('성공'),null,{timeout:3000});
  await shot('app-mic');
  await tap('[data-x=q]');
  console.log('경기 전 마이크 확인 · 권한 거절 및 재시도 통과 (모의 응답)');
  await tap('[data-x=book]');
  await tap('[data-season="3"]');
  await tap('[data-slower="0"]');
  await p.waitForTimeout(750);
  await shot('app-book');
  const shelf=await p.evaluate(()=>[document.querySelectorAll('.bookRows article').length,
    clips.some(([url,rate])=>url.endsWith('/75.mp3')&&rate<.75)]);
  console.log('시즌 4 표현 수와 저속 재생',shelf);
  if(shelf[0]!==15 || !shelf[1])bad.push('시즌 4 표현집 또는 슬로 재생 실패');
  await tap('[data-quiz="16"]');
  if(await p.evaluate(()=>SG.set.lg!=='1'))bad.push('미리 듣기가 리그 진도를 바꿈');
  await tap('[data-x=q]');
  await p.evaluate(() => document.querySelector('#play')?.click());
  await p.waitForFunction(() => !document.getElementById('hud').hidden, null, { timeout: 120000 });
  await p.selectOption('#preGrade','mid');
  if(!await p.evaluate(()=>SG.set.age==='mid'&&SG.set.career.age==='mid'))bad.push('학년 저장 실패');
  await shot('app-lineup');
  const panels = await p.evaluate(() => {
    const btn = document.querySelector('[data-x=k]').getBoundingClientRect();
    const lineup = document.querySelectorAll('.matchsheet svg.board').length;
    return { lineup, inView:btn.top>=0&&btn.bottom<=innerHeight, players:SG.G.S.P.length, halfLength:SG.G.S.len };
  });
  console.log('경기 전 배치',panels);
  if (!panels.inView || panels.lineup!==2 || panels.players!==22) bad.push('선발 화면 확인 필요');
  // 시작 안내를 넘기고 경기가 돌 때까지 단추를 누른다
  for (let i = 0; i < 25; i++) {
    if (await p.evaluate(() => document.getElementById('panel').hidden)) break;
    await p.evaluate(() => document.querySelector('#panel [data-x=k]:not(:disabled)')?.click());
    await p.waitForTimeout(800);
  }
  const phase = await p.evaluate(() => {
    const render = SG.st.render;
    SG.st.render = () => {};
    for(let i=0; i<55; i++) SG.tick(.04);
    SG.st.render = render;
    SG.tick(.04);
    return SG.G.S.phase;
  });
  if (phase !== 'play') bad.push('킥오프 실패 '+phase);
  await p.waitForTimeout(1200);
  await shot('app-play');
  const kits=await p.evaluate(()=>SG.st.clubs.map(x=>[x.ab,x.kit.a]));
  console.log('유니폼',kits);
  if(kits[1][0]!=='DUC'||kits[0][1]===kits[1][1])bad.push('유니폼 적용 실패');
  // The live toggle should change orientation and restore the previous lens.
  await tap('#lens');
  const drive=await p.evaluate(()=>{
    SG.tick(1/120);
    const {cam,cameraMode,ball}=SG.st;
    const v=ball.position.clone().project(cam);
    return [cameraMode,cam.matrixWorld.elements[2],v.x,v.y];
  });
  console.log('돌파 시점, 오른쪽 축과 공의 정규화 좌표', drive);
  if(drive[0]!=='drive'||drive[1]<.7||!drive.slice(2).every(v=>Math.abs(v)<.92))bad.push('돌파 카메라 구도 확인 필요');
  await shot('app-drive');
  await tap('#lens');
  if(!await p.evaluate(()=>SG.st.cameraMode==='auto'&&SG.set.camera==='auto'))bad.push('이전 카메라 복귀 실패');
  await p.evaluate(()=>SG.tick(1/60));
  const b1 = await p.evaluate(back),
    t1 = await p.evaluate(() => document.getElementById('panel').innerText.slice(0, 40));
  await tap('[data-val=wide]');
  await tap('[data-val=counter]');
  await shot('app-back');
  if(await p.evaluate(()=>SG.G.S.tactic!=='counter'||SG.st.cameraMode!=='wide'))bad.push('전술 또는 시점 변경 실패');
  await p.waitForTimeout(600);
  const b2 = await p.evaluate(back);
  await p.waitForTimeout(200);
  const h2 = await p.evaluate(() => document.getElementById('panel').hidden);
  console.log('경기에서 뒤로 가기', b1, JSON.stringify(t1), '/ 다시 뒤로 가기', b2, h2 ? '(이어서 함)' : '(멈춤 화면이 안 닫힘)');
  // 가상의 손가락으로 공을 가진 선수 옆 동료를 직접 선택한다.
  const teammate=await p.evaluate(()=>{
    const S=SG.G.S;
    const mate=S.P.find(q=>{
      if(q.t || !q.i || q.i===9 || q.off || q.stun>0) return false;
      const v=SG.st.CAM.screen(q.x,1.2,q.z);
      if(!v || v[0]<30||v[0]>innerWidth-220||v[1]<90||v[1]>innerHeight-100)return false;
      return Math.hypot(q.x-S.P[9].x,q.z-S.P[9].z)>3;
    });
    if(!mate)return null;
    S.ball.owner=9;S.ball.last=0;S.ctrl[0]=9;S.ball.x=S.P[9].x;S.ball.z=S.P[9].z;
    S.P[9].cool=0;S.P[9].stun=0;S.P[9].fix=0;
    return [mate.k,...SG.st.CAM.screen(mate.x,1.2,mate.z)];
  });
  if(teammate){
    await p.touchscreen.tap(teammate[1],teammate[2]);
    const selected=await p.evaluate(()=>{
      const k=SG.G.tap?.targetK;
      const render=SG.st.render;
      SG.st.render=()=>{};SG.tick(.04);SG.st.render=render;
      return [k,SG.G.S.pass?.to];
    });
    console.log('터치한 동료와 패스 도착 목표',teammate[0],selected);
    if(selected.some(k=>k!==teammate[0]))bad.push('직접 터치 패스 실패');
  }else bad.push('화면에서 터치할 동료를 찾지 못함');
  await p.evaluate(() => {
    window.drawShot=SG.st.render;
    SG.st.render=()=>{};
    window.takeShot=()=>{
      const S=SG.G.S;
      Object.assign(S,{phase:'play',sp:null,pass:null});
      for(const p of S.P){p.x=0;p.z=12;p.go=null;}
      Object.assign(S.P[9],{x:29,z:0,hold:1,stun:0});
      S.ctrl[0]=9;
      Object.assign(S.ball,{x:30,y:.2,z:0,owner:9,last:0,shot:null});
      dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'}));
      SG.tick(.025);
      dispatchEvent(new KeyboardEvent('keyup',{code:'KeyF'}));
      if(S.phase!=='play'||!S.ball.shot||!document.querySelector('#panel').hidden)throw Error('슛 즉시 진행 실패 '+S.phase);
    };
    window.cross=()=>{
      takeShot();
      for(let i=0;i<90&&SG.G.S.phase==='play';i++)SG.tick(1/60);
      if(SG.G.S.phase!=='confirm'||SG.G.S.score[0])throw Error('판정 대기 실패 '+SG.G.S.phase);
    };
    cross();
  });
  await p.waitForSelector('[data-o]',{timeout:8000});
  await p.waitForTimeout(650);
  await p.evaluate(()=>[...document.querySelectorAll('[data-o]')].find(x=>x.textContent!==SG.q[1]).click());
  await p.waitForFunction(()=>SG.G.S.phase==='kick',null,{timeout:6000});
  if(await p.evaluate(()=>SG.G.S.ball.owner!==11||SG.G.S.score[0]||SG.G.S.goalLog.length))bad.push('오답 처리 실패');
  await p.evaluate(()=>cross());
  await p.waitForSelector('[data-o]',{timeout:8000});
  await p.waitForTimeout(650);
  await shot('app-question');
  await p.evaluate(()=>[...document.querySelectorAll('[data-o]')].find(x=>x.textContent===SG.q[1]).click());
  await p.waitForSelector('[data-x=echo]',{timeout:6000});
  if(await p.evaluate(()=>SG.G.ok[0]!==1))bad.push('정답 횟수 확인 필요');
  await tap('[data-x=echo]');
  await shot('app-echo');
  await tap('[data-x=mic]');
  await p.waitForSelector('.echo mark',{timeout:5000});
  await shot('app-retry');
  const earned=await p.evaluate(()=>document.querySelector('[data-x=fire]').textContent.includes('파워'));
  if(await p.locator('[data-x=chunk]').count())await tap('[data-x=chunk]');
  await tap('[data-x=mic]');
  await p.waitForSelector('[data-x=mic]:enabled',{timeout:5000});
  if(earned&&!await p.evaluate(()=>document.querySelector('[data-x=fire]').textContent.includes('파워')))bad.push('재도전 시 파워 슛 소실');
  console.log('말하기 재도전',earned,await p.locator('.echo mark').count());
  await tap('[data-x=mic]');
  await p.waitForFunction(()=>SG.G.S.score[0]===1,null,{timeout:7000});
  await p.evaluate(()=>{ SG.tick(.02); takeShot(); });
  await p.waitForFunction(()=>SG.G.S.ball.shot?.kind==='legend',null,{timeout:7000});
  const result=await p.evaluate(()=>[SG.q[7].skill,SG.G.S.ball.shot.chain,SG.G.ok[0]]);
  console.log('중학년 말하기 모의 인식, 슛 단계, 실제 정답 수', result);
  if(!result[0]||result[1]!==3||result[2]!==1)bad.push('말하기 보상 오류');
  const effect=await p.evaluate(()=>{
    const st=SG.st;
    st.render=window.drawShot;
    st.dry=true;
    for(let i=0;i<90;i++){
      SG.tick(1/60);
      if(st.cine.on&&st.cine.ph===1)break;
    }
    st.dry=false;
    SG.tick(1/60);
    return [st.cine.on,st.cine.kind,st.cine.ph];
  });
  console.log('슛 연출',effect);
  if(!effect[0]||effect[1]!=='legend')bad.push('울트라 슛 연출 확인 필요');
  if(!await p.evaluate(()=>SG.G.S.ball.shot?.ultra && document.getElementById('call').textContent.includes('Ultra shot!')))bad.push('울트라 슛 중계 오류');
  if(!await p.evaluate(()=>document.getElementById('call').getBoundingClientRect().right<innerWidth*.42))bad.push('슛 자막이 중앙을 가림');
  await shot('app-ultra');
  const goal=await p.evaluate(()=>{
    const {st,G}=SG;
    st.dry=true;
    for(let i=0;i<480 && G.S.phase==='play';i++)SG.tick(1/60);
    st.dry=false;
    return [G.S.score[0],G.S.phase==='confirm' && G.S.ball.shot?.ultra];
  });
  console.log('말하기 득점과 기록',goal);
  if(goal[0]!==1||!goal[1])bad.push('말하기 슛 득점 기록 오류');
  await p.waitForSelector("[data-o]",{timeout:8000});
  await p.waitForTimeout(550);
  await p.evaluate(()=>[...document.querySelectorAll("[data-o]")].find(x=>x.textContent===SG.q[1]).click());
  await p.waitForFunction(()=>SG.G.S.score[0]===2,null,{timeout:7000});
  if(!await p.evaluate(()=>SG.G.S.goalLog.at(-1)?.ultra && SG.G.n[0]===3))bad.push("울트라 골 정답 확인 실패");
  if (!b1 || !b2 || !h2) bad.push('경기 중 뒤로 가기가 멈춤 화면을 여닫지 못함');
} catch (e) {
  bad.push('멈춤 ' + e.message.split('\n')[0]);
  await shot('app-fail').catch(() => {});
}
await b.close();
for (const x of new Set(bad)) console.log('문제:', x);
console.log(bad.length ? '실패' : '통과', apk);
process.exit(bad.length ? 1 : 0);
