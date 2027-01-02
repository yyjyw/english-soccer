import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { register } from 'node:module';
import * as THREE from '../vendor/three.module.min.js';

// 앱의 importmap을 Node에서도 똑같이 적용한다.
const three = new URL('../vendor/three.module.min.js',import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
  export function resolve(spec, context, next) {
    if (spec === 'three') return { url: '${three}', shortCircuit: true };
    return next(spec, context);
  }
`));

test('머리를 기준으로 공을 따라보며 30·60·120 Hz에서 자연스럽게 눈을 감고 뜬다',async t=>{
  const {loadBody,buildBody,shaderOK}=await import('../body.js');
  // 브라우저의 그림 입출력만 대역으로 두고 실제 뼈·재질·버텍스와 Three 청크를 검사한다.
  const canvasContext = new Proxy({
    measureText: s=>({width: s.length*30}),
    createLinearGradient: ()=>({addColorStop(){}}),
  }, {get:(obj,key)=>obj[key] ?? (()=>{})});
  const saved={fetch:globalThis.fetch,document:globalThis.document,Image:globalThis.Image};
  t.after(()=>Object.assign(globalThis,saved));
  globalThis.document={createElement:()=>({getContext:()=>canvasContext})};
  globalThis.Image=class { set src(url) {queueMicrotask(()=>this.onload());} };
  globalThis.fetch=async url=>new Response(await readFile(new URL(url)));
  await loadBody();
  assert.ok(shaderOK);
  const kit={a:'#1241aa',b:'#7ac2ff',t:'#ffcf34',s:'#000044',k:'#202079',num:'#ffffff'};
  for(const hz of [30,60,120]) {
    const root=new THREE.Group();
    const p=buildBody(root,'minho',{kit});
    p.setLod(0);
    const u=p.mesh.material.userData.u;
    const g=u.uGaze.value, f=p.mesh.morphTargetInfluences;
    const ball=new THREE.Vector3(5,.22,6);
    let peak=0;
    for(let i=0;i<6*hz;i++){
      p.tick(1/hz,5,0,ball);
      peak=Math.max(peak,f[0]);
      assert.ok(f.every(w=>w>=0&&w<=1));
    }
    assert.ok(peak>.97);
    assert.ok(g.x>.25 && g.y<-.11);
    root.rotation.y=Math.PI/2;
    for(let i=0;i<hz/2;i++)p.tick(1/hz,3,0,ball);
    assert.ok(g.x<-.25 && g.y<-.11);
    for(let i=0;i<hz/2;i++)p.tick(1/hz,3,0,{x:-1,y:2,z:0});
    assert.ok(Math.abs(g.x)<.08 && Math.abs(g.y)<.05);
    p.mood('joy',1);
    for(let i=0;i<hz/5;i++)p.tick(1/hz,0);
    assert.ok(Math.abs(f[1]-(1-Math.exp(-1.6)))<1e-6);
    p.dispose();
  }
});
