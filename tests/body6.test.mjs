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

test('실제 선수 자료 24종, 완장과 공용 옷감, 장비 교체와 근접 표정',async t=>{
  const {loadBody,buildBody,IDS,shaderOK}=await import('../body.js');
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
  assert.equal(IDS.length,24);
  const kit={a:'#1241aa',b:'#7ac2ff',t:'#ffcf34',s:'#000044',k:'#202079',num:'#ffffff'};
  const cam=new THREE.PerspectiveCamera(45,2,.1,200);
  let shared;
  for (const [i,id] of IDS.entries()) {
    const b=buildBody(new THREE.Group(),id,{kit,no:i+1,gk:i===0,low:true});
    const m=b.mesh,u=m.material.userData.u;
    assert.equal(u.uCap.value,i===9?1:0);
    shared??=u.tKit.value;
    assert.equal(u.tKit.value,shared);
    const boot=u.uBt.value.getHex();
    b.setKit({...kit,bt:'#ffff00',bt2:'#00ff00'},10,'주장');
    assert.equal(u.uCap.value,1);
    b.setKit(kit,3,'동료');
    assert.equal(u.tKit.value,shared);
    assert.equal(u.uCap.value,0);
    assert.equal(u.uBt.value.getHex(),boot);
    let indices=0;
    for(const [distance,level] of [[55,2],[15,1],[5,0]]) {
      cam.position.set(0,1.2,distance);
      m.onBeforeRender(null,null,cam);
      assert.equal(b.level,level);
      assert.ok(m.geometry.index.count>indices);
      indices=m.geometry.index.count;
      assert.equal(m.geometry.attributes.aux.count,m.geometry.attributes.position.count);
    }
    b.mood('joy',1);
    for(let j=0;j<50;j++)b.tick(1/60,6);
    assert.ok(m.morphTargetInfluences[1]>.9);
    assert.ok(u.uGloss.value>.15);
    const s={...THREE.ShaderLib.standard,uniforms:{}};
    m.material.onBeforeCompile(s);
    assert.ok(s.fragmentShader.includes('uCap>.5')&&s.fragmentShader.includes('vK==8'));
    assert.equal(s.uniforms.uCap,u.uCap);
    b.dispose();
  }
});
