// 사용: node tools/shot.mjs <출력폴더> [가로x세로]  — 메뉴와 경기 화면을 찍고 오류를 모은다
import {createRequire} from 'module';import http from 'http';import fs from 'fs';import path from 'path';
const {chromium}=createRequire('/')('playwright');
const root=path.resolve(import.meta.dirname,'..'),out=process.argv[2]||'/tmp/shots',[w,h]=(process.argv[3]||'1280x720').split('x').map(Number);fs.mkdirSync(out,{recursive:true});
const T={html:'text/html',js:'text/javascript',mjs:'text/javascript',webp:'image/webp',png:'image/png',mp3:'audio/mpeg',json:'application/json',wasm:'application/wasm'};
const s=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':T[f.split('.').pop()]||'application/octet-stream'});r.end(e?'':d)})}).listen(0);
await new Promise(r=>s.once('listening',r));
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>m.type()==='error'&&console.log('CONSOLE',m.text().slice(0,200)));
await p.goto(`http://localhost:${s.address().port}/`);await p.waitForSelector('#menu:not([hidden])',{timeout:180000});await p.waitForTimeout(3000);
await p.screenshot({path:out+'/menu.png',timeout:120000});await p.click('.go');
for(let i=0;i<4;i++){await p.waitForTimeout(6000);await p.screenshot({path:`${out}/play${i}.png`,timeout:120000});const g=p.locator('#panel button.go:visible');if(await g.count())await g.first().click().catch(()=>{})}
await b.close();s.close();
