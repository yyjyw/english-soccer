// 화면을 빨리 찍는다: node tools/look.mjs <폴더> "<이름>=<JS>" ...   예) "wide=go(4);cam('match',0,0);go(0,1)"
// 환경변수 SIZE=960x540. 브라우저는 기계 전체에서 한꺼번에 2개만 돈다(flock).
import {createRequire} from 'module';import {spawnSync} from 'child_process';import http from 'http';import fs from 'fs';import path from 'path';
if(!process.env.LOCKED){const n=process.pid%2;const r=spawnSync('flock',['/tmp/soccer-gpu-'+n,process.execPath,...process.argv.slice(1)],{stdio:'inherit',env:{...process.env,LOCKED:'1'}});process.exit(r.status??1)}
const {chromium}=createRequire('/')('playwright'),root=path.resolve(import.meta.dirname,'..'),out=process.argv[2],[w,h]=(process.env.SIZE||'960x540').split('x').map(Number);fs.mkdirSync(out,{recursive:true});
const T={html:'text/html',js:'text/javascript',webp:'image/webp',png:'image/png',mp3:'audio/mpeg',ogg:'audio/ogg',json:'application/json',wasm:'application/wasm',woff2:'font/woff2'};
const s=http.createServer((q,r)=>fs.readFile(path.join(root,decodeURIComponent(q.url.split('?')[0])),(e,d)=>{r.writeHead(e?404:200,{'content-type':T[q.url.split('?')[0].split('.').pop()]||'application/octet-stream'});r.end(e?'':d)})).listen(0);await new Promise(r=>s.once('listening',r));
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:w,height:h}});
p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>m.type()==='error'&&console.log('CONSOLE',m.text().slice(0,400)));
const t0=Date.now();let bad=0;try{await p.goto(`http://localhost:${s.address().port}/${process.env.PAGE||'dev.html'}`);await p.waitForFunction('window.ready||window.fail',null,{timeout:150000});const f=await p.evaluate('window.fail');if(f)throw Error(f);console.log('load',Date.now()-t0,'ms');
for(const a of process.argv.slice(3)){const i=a.indexOf('='),n=a.slice(0,i),r=await p.evaluate(`(()=>{${a.slice(i+1)};const u=st.R.domElement.toDataURL('image/jpeg',.92),i=st.R.info;return [u,i.render.calls,i.render.triangles]})()`);fs.writeFileSync(`${out}/${n}.jpg`,Buffer.from(r[0].split(',')[1],'base64'));console.log(n,'calls',r[1],'tris',r[2],Date.now()-t0,'ms')}}catch(e){bad=1;console.log('FAIL',e.message)}
await b.close();s.close();process.exit(bad);
