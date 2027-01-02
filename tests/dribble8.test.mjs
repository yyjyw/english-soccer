import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion,Vector3 } from '../vendor/three.core.min.js';
import { createAnimator,drive } from '../anim.js';
import { PEOPLE } from '../players.js';

// 최종 골반과 다리 관절을 독립적으로 합성한다. 발끝 뼈가 신발 표면과 정확히 같지는 않다.
function toe(a,J,root,k,scale) {
  const b=14+4*k;
  const q=new Quaternion();
  const p=new Vector3().fromArray(J[0]).add(new Vector3().fromArray(a.h));
  for(const joint of [0,b,b+1,b+2]){
    q.multiply(new Quaternion().fromArray(a.q,4*joint));
    const offset=new Vector3().fromArray(J[joint?joint+1:b]).sub(new Vector3().fromArray(J[joint]));
    p.add(offset.applyQuaternion(q));
  }
  return p.multiplyScalar(scale).applyAxisAngle(new Vector3(0,1,0),root.rotation.y)
    .add(new Vector3(root.position.x,0,root.position.z));
}

function run(id,v,lefty,hz,turn){
  const P=PEOPLE.chars[id], scale=1.35*P.hgt*1.8/P.H,J=P.J.slice(0,22),dt=1/hz;
  const root={position:{x:0,z:0},rotation:{y:0}},anim=createAnimator({root,joints:J,scale,seed:.3});
  const c={root,anim,act:anim.act,update:anim.update,over:anim.over};
  const p={k:9,i:9,face:0,x:0,z:0,vz:v,vx:0}, S={phase:'play',ball:{owner:9,x:0,y:.35,z:0}};
  const gaps=[];
  let pos,tp=0,d=.6,ang=0,minGap=Infinity,prior=0;
  for(let i=0;i<hz*5;i++){
    p.face=turn*i/hz;
    p.vx=v*Math.sin(p.face);
    p.vz=v*Math.cos(p.face);
    p.z+=p.vz*dt;
    p.x+=p.vx*dt;
    // sim.carry의 보통 달리기와 같은 간격으로 물리 공을 앞에 놓는다.
    tp+=dt/.44;
    if(tp>=1)tp=0;
    const w=tp<.38?Math.sin(tp/.38*Math.PI/2):.5+.5*Math.cos((tp-.38)/.62*Math.PI);
    d+=(.6+v*.075*w-d)*Math.min(1,dt*16);
    ang+=(p.face-ang)*Math.min(1,dt*(11-v*.4));
    const b=S.ball;
    b.x=p.x+d*Math.sin(ang);
    b.z=p.z+d*Math.cos(ang);
    drive(c,p,S,dt,{lefty,ball:b});
    // stage.sync와 같은 58cm 이동 한도와 표시 반지름을 적용한다.
    const a=anim.ball, m=Math.min(a.w,.58/Math.hypot(b.x-a.x,b.z-a.z,b.y-a.y));
    const x=b.x+(a.x-b.x)*m,z=b.z+(a.z-b.z)*m;
    const phase=(anim.phase+(lefty?.5:0))%1;
    if(i>hz){
      const vx=(x-pos.x)*hz,vz=(z-pos.z)*hz;
      assert.ok(Math.hypot(vx,vz)<23 && vx*Math.sin(p.face)+vz*Math.cos(p.face)>0);
      if(phase<prior){
        if(Number.isFinite(minGap))gaps.push(minGap);
        minGap=Infinity;
      }
      const t=toe(anim,J,root,lefty?0:1,scale);
      minGap=Math.min(minGap,Math.hypot(t.x-x,t.y-.21,t.z-z)-.21);
    }
    prior=phase;
    pos={x,z};
  }
  return gaps.slice(1); // 처음과 끝의 불완전한 보폭 제외
}

// f45bdbb 같은 조건에서 발끝 뼈와 공 표면의 보폭별 최근접 거리 절댓값 평균(미터)
for(const [hz,baseline] of [[30,.048772],[60,.035522],[120,.036442]]){
  test('좌우로 원을 그리며 공을 몰 때 발끝과 공의 거리 '+hz+'Hz',t=>{
    const gaps=[];
    for(const id of ['luna','rocky','minho'])for(const v of [4,8,10.4])
      for(const turn of [-1.5,1.5])for(const lefty of [true,false])
        gaps.push(...run(id,v,lefty,hz,turn).map(Math.abs));
    const mean=gaps.reduce((a,b)=>a+b,0)/gaps.length;
    t.diagnostic(gaps.length+'보 평균 '+mean.toFixed(5)+'m, 최대 '+Math.max(...gaps).toFixed(5)+'m');
    assert.ok(gaps.length>175 && mean<baseline*.2 && Math.max(...gaps)<.03);
  });
}
