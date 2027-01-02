import test from 'node:test';
import assert from 'node:assert/strict';
import {listen,speechFocus,speechPower} from '../speech.js';

test('다시 들을 위치는 제시문 안에서 찾고 같은 낱말과 축약형을 구분한다',()=>{
  assert.deepEqual(speechFocus('Kick the ball.', 'kick ball'),[1]);
  assert.deepEqual(speechFocus("I'm ready now.",'i ready now'),[0]);
  assert.deepEqual(speechFocus("I'm ready now.",'I am ready now'),[]);
  assert.deepEqual(speechFocus('Go left and go right.', 'Go left and right'),[3]);
  assert.deepEqual(speechFocus('Meet me at four.', 'meet me at 4'),[]);
  assert.deepEqual(speechFocus("Don't go there.",'go there'),[0]);
  assert.equal(speechPower("Don't go there.",'go there'),0);
  assert.deepEqual(speechFocus('Get my red hat.', 'bring my blue hat'),[0,2]);
});

test('부분 일치 뒤 실패해도 인식 문장을 반환하지 않고 재도전한다',async()=>{
  const w=globalThis.window=new EventTarget();
  let id;
  w.LocalMic={available:()=>true,start:i=>id=i,cancel(){}};
  try {
    for(const [heard,power,indices] of [['kick ball',1,[1]],['other',0,[0,1,2]],['kick the ball',2,null]]){
      let focus=null;
      const turn=listen('Kick the ball.',()=>{},v=>focus=v);
      w.dispatchEvent(Object.assign(new Event('localmic'),{detail:{id,status:'result',text:heard}}));
      assert.deepEqual(await turn,{status:['miss','partial','match'][power],power});
      assert.deepEqual(focus,indices);
    }
  } finally { delete globalThis.window; }
});

import {newMatch,resolveAsk,step} from '../sim.js';
test('일반 전설 슛과 말하기 슛의 중계 이벤트와 득점 기록이 구분된다',()=>{
  for(const ultra of [false,true]){
    const s=newMatch({level:['human','L2'],seed:12});
    const p=s.P[9];
    p.x=7;p.z=3;
    Object.assign(s.ball,{owner:9,last:0,x:7.6,z:3});
    s.phase='ask';
    s.ask={t:0,k:9,how:'shot',aim:1};
    resolveAsk(s,'legend',{chain:3,ultra});
    assert.equal(s.ball.shot.ultra,ultra);
    assert.equal(s.events.find(e=>e.e==='shot')?.ultra,ultra);
    for(let i=0;i<400 && s.phase==='play';i++)step(s,1/60);
    assert.equal(s.score[0],1);
    assert.equal(s.goalLog.at(-1).ultra,ultra);
  }
});
