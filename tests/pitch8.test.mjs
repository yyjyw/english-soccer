import test from 'node:test';
import assert from 'node:assert/strict';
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
test('근접 잔디와 평면 잔디는 같은 태클 흔적과 지붕 그림자를 쓴다',async t=>{
  const {buildGrass}=await import('../grass.js');
  const {underRoof}=await import('../sun.js');
  const load=THREE.TextureLoader.prototype.load;
  t.after(()=>{THREE.TextureLoader.prototype.load=load;});
  THREE.TextureLoader.prototype.load=(_,done)=>done(new THREE.Texture());
  for(const low of [true,false]){
    const day={value:1};
    const field=buildGrass(new THREE.Scene(),{time:{value:0}},{low});
    await field.ready;
    assert.equal(!!field.blades,!low);
    const wear=field.uniforms.tWear.value.image;
    assert.equal(wear.data.some(Boolean),false);
    field.scar(0,0,Math.PI/2);
    assert.ok(wear.data.some(Boolean));
    for(const object of [field.ground,field.blades].filter(Boolean)){
      underRoof(object.material,day);
      const shader={...THREE.ShaderLib.standard,uniforms:{}};
      object.material.onBeforeCompile(shader);
      assert.equal(shader.uniforms.daySun,day);
      assert.equal(shader.uniforms.tWear.value.image,wear);
      assert.match(shader.fragmentShader,/directLight.color \*= roofLight/);
      if(object===field.blades)assert.match(shader.vertexShader,/textureLod\(tWear,/);
      else assert.match(shader.fragmentShader,/texture2D\(tWear,/);
    }
    field.resetWear();
    assert.equal(wear.data.some(Boolean),false);
  }
});
