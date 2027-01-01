import test from 'node:test';
import assert from 'node:assert/strict';
import {frameDelta,relativeStick,driveFrame,composition} from '../broadcast.js';
import {createMatchFramer} from '../match-camera.js';
import {F} from '../sim.js';

test('60·90·120·144 Hz 실시간 프레임과 가변 주기에서도 시간 보존',()=>{
  for(const hz of [60,90,120,144]){
    let count=0,last=0,sum=0,old=0,prev=0;
    for(let i=1;i<=hz*10;i++){
      const now=Math.round(i*1000/hz);
      if(now-prev>=10){old++;prev=now;}
      const dt=frameDelta(now-last,false);
      if(dt){sum+=dt;count++;last=now;}
    }
    assert.equal(count,hz*10);
    assert.ok(Math.abs(sum-10)<1e-9);
    if(hz===120)assert.equal(old,600);
  }
  assert.equal(frameDelta(12,true),0);
  assert.equal(frameDelta(400,false),.05);
});
test('돌파 시점에서 전후반, 양 터치라인, 공중 패스와 역방향 이동을 정확히 투영',()=>{
  for(const sign of [-1,1])for(const x of [-F.L,-12,0,12,F.L])
    for(const z of [-F.W,0,F.W])for(const y of [.2,1.8,5.4])
      for(const vx of [-23,0,23])for(const vz of [-20,20])for(const aspect of [2.2,1.6,.57]){
        const f=driveFrame({},aspect,{x,y,z},{x:vx,z:vz},sign);
        const X=f.x-f.px,Y=f.y-f.py,Z=f.z-f.pz,h=Math.hypot(X,Z),l=Math.hypot(h,Y);
        const [dx,dz]=relativeStick(0,-1,-Z,X);
        assert.ok(dx*sign>.8&&Math.abs(Math.hypot(dx,dz)-1)<1e-7);
        const a=x-f.px,b=y-f.py,c=z-f.pz;
        const d=(X*a+Y*b+Z*c)/l;
        const half=d*Math.tan(f.fov*Math.PI/360);
        const u=(-Z*a+X*c)/h/half/aspect, v=(h*b-(X*a+Z*c)*Y/h)/l/half;
        assert.ok(d>0&&Math.abs(u)<.95&&Math.abs(v)<.95,JSON.stringify({x,y,z,vx,vz,sign,aspect,u,v}));
      }
});
test('패스 후보가 바뀌어도 중계 중심과 줌이 한 프레임에 튀지 않는다',t=>{
  const calc=createMatchFramer(), smooth=composition();
  const b={x:0,y:.25,z:0,owner:1},speed={x:0,z:0},S={flip:1,ctrl:[1,1],level:['human','L1'],ball:b,P:[]};
  S.P[1]={x:0,z:0,t:0,i:1};
  let peak=0,baseline=0,zoom=0,last,old;
  for(let i=0;i<180;i++){
    S.P[2]={t:0,i:2,x:9,z:i%12<6?13:-13};
    const f=calc('auto',2,S,b,speed);
    if(i)baseline=Math.max(baseline,Math.abs(f.z-old));
    old=f.z;
    const sample={...smooth(f,b,'auto',1/60)};
    if(i){
      peak=Math.max(peak,Math.abs(sample.z-last.z));
      zoom=Math.max(zoom,Math.abs(sample.fov-last.fov));
    }
    last=sample;
  }
  t.diagnostic('목표 최대 이동 '+baseline.toFixed(2)+' → '+peak.toFixed(2)+'m, 최대 화각 변화 '+zoom.toFixed(2)+'°');
  assert.ok(baseline>5&&peak<=.151&&zoom<.54);
});
