import test from 'node:test';
import assert from 'node:assert/strict';
import {newMatch,step} from '../sim.js';
import {setScene} from '../lessons.js';

// Sprint toward each other over six fixed steps, using the normal input path.
// The ball and the opposition are present, but tackles cannot mask a collision.
function duel(distance,speed,angle=0){
  const S=newMatch({level:['human','human'],hard:1,seed:5});
  setScene(S,{me:[36,0],foes:[[36,0]]});
  const p=S.P[9],q=S.P[12],x=Math.cos(angle),z=Math.sin(angle);
  S.calm=3;
  for(const [player,s] of [[p,1],[q,-1]]) Object.assign(player,{
    x:-s*x*distance/2,z:-s*z*distance/2,vx:s*x*speed,vz:s*z*speed,stun:0
  });
  return {S,p,q};
}
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);

test('같은 점에 멈춰 있어도 작은 보폭으로 겹침을 풀고 고정 선수는 밀지 않는다',()=>{
  for(const fixed of [false,true]){
    const {S,p,q}=duel(0,0);
    if(fixed)q.fix=3;
    for(let i=0;i<6;i++){
      const x=p.x,z=p.z;
      step(S,1/60);
      assert.ok(Math.hypot(p.x-x,p.z-z)<=.32001);
      if(fixed) assert.ok(q.x===0&&q.z===0);
    }
    assert.ok(gap(p,q)>.999);
  }
});

test('16방향 × 4개 속도에서 같은 위치를 통과하지 않고 정면 충돌을 흡수한다', t=>{
  let contacts=0,total=0;
  for(const speed of [4,7,10,13]) for(let a=0;a<16;a++){
    const angle=a*Math.PI/8;
    const {S,p,q}=duel(1,speed,angle);
    const sprint=[1,-1].map(s=>({x:s*Math.cos(angle),z:s*Math.sin(angle),c:1}));
    let overlap=0;
    for(let i=0;i<6;i++){
      step(S,1/60,sprint);
      const separation=(q.x-p.x)*Math.cos(angle)+(q.z-p.z)*Math.sin(angle);
      assert.ok(separation>.95);
      overlap=Math.max(overlap,1-gap(p,q));
      assert.equal(p.stun+q.stun,0);
    }
    contacts++;
    total+=overlap;
  }
  // d3c0f0f used the same one-metre body spacing with position-only corrections.
  const baseline=.2007495941;
  t.diagnostic('평균 최대 겹침 '+baseline.toFixed(4)+' → '+(total/contacts).toFixed(4)+'m');
  assert.ok(total/contacts<baseline*.25);
});

test('두 선수가 어깨를 맞대고 달릴 때 옆으로 흐르는 속도는 남는다',()=>{
  const {S,p,q}=duel(1,6);
  p.vz=q.vz=4;
  step(S,1/60);
  assert.ok(p.vx<6&&q.vx>-6);
  assert.ok(p.vz>3.5&&q.vz>3.5);
});
