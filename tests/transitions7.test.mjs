import {createAnimator,drive,BN} from '../anim.js';
import {PEOPLE} from '../players.js';
import test from 'node:test';
import assert from 'node:assert/strict';

function measure(action,hz=60,speed=7,seed=.27){
 const root={position:{x:0,z:0},rotation:{y:0}};
 const a=createAnimator({joints:PEOPLE.chars.minho.J.slice(0,22),root,seed});
 const c={root,anim:a,act:a.act,over:a.over,update:a.update};
 const p={k:9,i:9,x:0,z:0,vx:0,vz:speed,face:0};
 const S={phase:'play',ball:{owner:null,x:0,z:4,y:.3}};
 let until=0,last,prev=new Float64Array(22),hi=0,acc=0,peak=0,bad='',active=false;
 for(let i=-hz;i<2*hz;i++){
   const t=i/hz;
   p.z+=speed/hz;
   if(i===0)p.act={n:action};
   if(i===hz)p.act=null;
   drive(c,p,S,1/hz);
   if(a.busy){active=true;until=t+.12;}
   if(i>=-1)for(let j=0;j<22;j++){
     let dot=0;
     for(let k=j*4;k<j*4+4;k++)dot+=a.q[k]*last[k];
     const angle=2*Math.acos(Math.min(1,Math.abs(dot)))*hz;
     if(i>=0&&t<=until){
       if(angle>hi){hi=angle;bad=BN[j]+'@'+t.toFixed(3)}
       acc=Math.max(acc,Math.abs(angle-prev[j]));
       if(!a.busy)peak=Math.max(peak,angle);
     }
     prev[j]=angle;
   }
   last=a.q.slice();
 }
 return [hi,acc,peak,bad,active,a.busy];
}

test('달리기에서 발차기·태클·회복으로 이어질 때의 관절 변화', t=>{
 let maxRate=0,maxJump=0;
 for(const action of ['pass','good','super','tackle','slide','hit']){
  for(const speed of [3,7,10]){
   const [hi,acc,peak,bad,active,busy]=measure(action,60,speed);
   assert.ok(active&&!busy&&Number.isFinite(hi)&&Number.isFinite(acc)&&peak>0,action);
   maxRate=Math.max(maxRate,hi);maxJump=Math.max(maxJump,acc);
  }
 }
 t.diagnostic('최대 각속도 '+maxRate.toFixed(2)+' rad/s, 한 프레임 최대 각속력 변화 '+maxJump.toFixed(2)+' rad/s');
 assert.ok(maxRate<=21.1&&maxJump<=21.1);
});
