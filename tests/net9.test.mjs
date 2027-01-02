import assert from 'node:assert/strict';
import test from 'node:test';
import {newMatch,step,confirmGoal,foul,penalty} from '../sim.js';

function shoot(t=0, flip=1, cpu=false, charge=0) {
  const s=newMatch({goalQuiz:true,level:['human',cpu?'L1':'human']});
  const side=(1-2*t)*flip, k=11*t+9;
  Object.assign(s,{phase:'play',flip,sp:null,pass:{from:k-1,to:k},nextShot:[charge,0]});
  for(const p of s.P){p.x=0;p.z=12;p.go=null;}
  Object.assign(s.P[k],{x:29*side,z:0,hold:1,think:0});
  s.ctrl[t]=9;
  Object.assign(s.ball,{x:30*side,y:.2,z:0,owner:k,last:t});
  step(s,1/60,[{a:true},{a:true}]);
  assert.equal(s.phase,'play');
  assert.ok(s.ball.shot);
  for(let j=0;j<90&&s.phase==='play';j++)step(s,1/60);
  return s;
}
for(const flip of [1,-1])for(const t of [0,1])test('골 판정 '+flip+' / '+t,()=>{
  const s=shoot(t,flip);
  assert.equal(s.phase,'confirm');
  const T=s.T;
  for(let i=0;i<300;i++)step(s,1/60);
  assert.equal(s.T,T);
  assert.equal(s.score[t],0);
  assert.equal(s.goalLog.length,0);
  const miss=structuredClone(s);
  assert.ok(confirmGoal(miss,false));
  assert.equal(miss.phase,'kick');
  assert.equal(miss.ball.owner,11*(1-t));
  assert.equal(miss.goalLog.length,0);
  assert.equal(miss.score[t],0);
  assert.ok(!confirmGoal(miss,true));
  assert.ok(confirmGoal(s,true));
  assert.ok(!confirmGoal(s,true));
  assert.equal(s.score[t],1);
  assert.equal(s.goalLog.length,1);
  assert.equal(s.P[t*11+9].n.goal,1);
  assert.equal(s.P[t*11+8].n.assist,1);
});
test('말하기 보상도 정답 뒤에만 기록',()=>{
  const s=shoot(0,1,false,3);
  assert.equal(s.nextShot[0],0);
  assert.equal(s.phase,'confirm');
  confirmGoal(s,true);
  assert.ok(s.goalLog[0].ultra);
});

test('상대 득점은 질문 없이 반영하고 골대와 빗나간 슛은 묻지 않는다',()=>{
  for(const [t,z,result] of [[1,0,'goal'],[0,6,'kick'],[0,3.9,'play']]){
    const s=newMatch({goalQuiz:true,level:['human','L3']});
    const side=t?-1:1;
    Object.assign(s,{phase:'play',sp:null});
    Object.assign(s.ball,{x:side*35.95,y:1,z,owner:null,last:t,from:9+t*11,
      vx:side*20,vy:0,vz:0,shot:{t,k:9+t*11,kind:'good',T:.25}});
    step(s,1/60);
    assert.equal(s.phase,result);
    assert.equal(s.score[1],t);
    assert.ok(!s.pendingGoal);
    assert.equal(s.events.some(e=>e.e==='ask'),false);
  }
});

function dribble(open, moving=true){
  const s=newMatch({goalQuiz:open,hard:3,seed:15});
  s.phase='play';
  s.sp=null;
  for(const p of s.P){p.x=-24;p.z=15;p.go=null;if(p.i&&p.k!==9)p.off=999;}
  Object.assign(s.P[9],{x:0,z:0,vx:0,vz:0});
  s.ctrl[0]=9;
  Object.assign(s.ball,{x:.5,y:.2,z:0,owner:9,last:0});
  for(let i=0;i<600;i++){
    step(s,1/60,[{x:moving?1:0},{}]);
    if(s.P[9].x>=30)return (i+1)/60;
  }
  return Infinity;
}
test('중앙선에서 골문까지 직접 드리블할 시간 확보',()=>{
  const old=dribble(false),current=dribble(true);
  console.log('중앙선부터 골문 6m 앞까지',old,current);
  assert.ok(Number.isFinite(current)&&current>1.25*old);
  assert.equal(dribble(true,false),Infinity);
});

for (const how of ['pen','fk']) test(how+' 세트피스와 수비 파울은 출제하지 않는다',()=>{
  const s=newMatch({goalQuiz:true,seed:52});
  if(how==='pen')penalty(s,0,9);
  else {
    Object.assign(s.P[9],{x:16,z:1});
    foul(s,s.P[20],s.P[9]);
  }
  for(let i=0;i<400&&!s.ball.shot;i++){
    assert.ok(!['confirm','ask','var'].includes(s.phase));
    step(s,1/60,[{a:true},{}]);
  }
  assert.equal(s.ball.shot?.how,how);
  assert.equal(s.phase,'play');
  assert.deepEqual(s.score,[0,0]);
});
