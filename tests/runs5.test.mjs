import assert from 'node:assert/strict';
import {updateCall,consumeCall} from '../runs.js';
const setup=()=>{
  const g={}, S={T:5,phase:'play',ball:{owner:1},P:[0,1,2,3].map(i=>({i,k:i,t:i===3?1:0,x:9*i,z:0}))};
  const play=()=>updateCall(g,S,1,k=>k+5,()=>[140,125],800,400);
  assert.equal(play().en,'Pass to number 7!');
  assert.equal(play().point,null);
  S.T+=2;
  assert.deepEqual(play().point,[140,125]);
  S.ball.owner=null;
  S.pass={from:1,to:2};
  assert.ok(!play().ready);
  return {g,S,play};
};
for(const scenario of ['pass','late','intercept','wrong','other','fk']){
  const {g,S,play}=setup();
  S.ball.owner=scenario==='intercept'?3:2;
  if(scenario==='wrong')S.pass.from=0;
  const r=play();
  assert.equal(!!r?.won,!['intercept','wrong'].includes(scenario));
  S.T+=scenario==='late'?5:1;
  assert.equal(consumeCall(g,S,scenario==='other'?1:2,0,scenario==='fk'?'fk':'shot'),scenario==='pass');
  assert.equal(consumeCall(g,S,2,0,'shot'),false);
}
{
  const {g,S,play}=setup();
  S.phase='ask';
  S.ball.owner=2;
  play();
  assert.equal(consumeCall(g,S,2,0,'shot'),true);
}

import {newMatch,step,dir,resolveAsk} from '../sim.js';
import {setScene} from '../lessons.js';
{
  const S=newMatch({seed:22,level:['human','L2'],hard:3});
  setScene(S,{me:[33,0],mates:[[23,-6,'hold'],[20,5,'hold']]});
  S.T=4;
  const g={}, frame=()=>updateCall(g,S,dir(S,0),k=>k+1,()=>[200,150],800,400);
  const call=frame();
  assert.equal(call.start,true);
  step(S,1/60,[{b:1,targetK:call.k},{}]);
  for(let n=0;n<160&&!g.run?.ready;n++){
    step(S,1/60,[{},{}]);
    frame();
  }
  assert.equal(g.run?.ready,true);
  S.P[call.k].fix=0; // release the stationary training target
  step(S,1/60,[{a:1},{}]);
  assert.equal(S.phase,'ask');
  assert.equal(consumeCall(g,S,S.ask.k,S.ask.t,S.ask.how),true);
  resolveAsk(S,'super',{chain:1});
  assert.equal(S.ball.shot.kind,'super');
}
