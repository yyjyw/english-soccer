import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldCall,updateCall,consumeCall} from '../runs.js';

test('학년별로 같은 번호도 위치, 거리, 압박에 맞게 다르게 부른다',()=>{
  const all=new Set();
  for(const age of ['low','mid','high'])for(const side of [true,false])for(let i=0;i<5;i++){
    const [en,ko]=fieldCall(age,10,i,side?8:1,side?16:7,side,side?2:8);
    assert.match(en,/number 10/i);
    assert.match(ko,/10번/);
    all.add(en);
    if(!side)assert.doesNotMatch(en,/ahead|further up|out wide|forward/);
    if(side)assert.doesNotMatch(en,/room to move|short|middle/);
  }
  assert.equal(all.size,25);
});

test('양쪽 공격 방향에서 수비가 막은 통로를 피하고 열린 길로 패스해야 강슛을 얻는다',()=>{
  for(const dir of [1,-1]){
    const g={}, S={T:4,phase:'play',ball:{owner:1},P:[[0,0],[0,0],[15,0],[8,12],[8,0]].map(([x,z],k)=>({x:x*dir,z,k,i:k,t:k===4?1:0}))};
    const call=()=>updateCall(g,S,dir,k=>k+5,()=>[120,140],800,400,'mid');
    const r=call();
    assert.equal(r.k,3);
    assert.match(r.en,/out wide/);
    S.T+=2;
    S.ball.owner=3;S.pass={from:1,to:3};
    assert.ok(call().won);
    assert.ok(consumeCall(g,S,3,0,'shot'));
    assert.ok(!consumeCall(g,S,3,0,'shot'));
    S.T+=24;S.ball.owner=1;S.P[3].off=true;
    assert.equal(call(),undefined);
  }
});
