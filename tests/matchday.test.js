import test from 'node:test';
import assert from 'node:assert/strict';
import { challenges, listeningCards, challengeStars, updateBest } from '../matchday.js';
import { allStages } from '../career.js';
import { fresh, loadSave } from '../progress.js';
import { newMatch, step, resolveAsk, resolveVar } from '../sim.js';

test('네 시즌의 60개 듣기 문제마다 정답이 한 개만 있다',()=>{
  const shuffle=xs=>xs.reverse();
  let n=0;
  for (const stage of allStages()) {
    const cards=listeningCards(stage.english.talk,shuffle);
    for(const card of cards){
      assert.ok(card.en && card.ko);
      assert.equal(card.choices.length,3);
      assert.equal(card.choices.filter(choice=>choice===card.ko).length,1);
      n++;
    }
  }
  assert.equal(n,60);
});
test('별을 다시 모아도 이전 최고 기록을 넘은 만큼만 보상한다',()=>{
  const s=fresh();
  s.sprints={};s.earStars={};
  for (const c of challenges){
    assert.equal(challengeStars(c,[2,2],5),0);
    assert.equal(challengeStars(c,[4,c.score[1]],2),3);
    assert.equal(updateBest(s.sprints,c.id,2),4);
    assert.equal(updateBest(s.sprints,c.id,1),0);
    assert.equal(updateBest(s.sprints,c.id,3),2);
  }
  s.earStars[2]=3;
  const save=loadSave(JSON.stringify(s));
  assert.deepEqual(save.sprints,s.sprints);
  assert.deepEqual(save.earStars,s.earStars);
  assert.equal(loadSave(JSON.stringify({...s,n:'t2'})).n,'t2');
});
for(const c of challenges)test(c.name+' 종료와 킥오프',()=>{
  const first=Number(c.id==='hold');
  const S=newMatch({level:['human','L2'],seed:200+first,hard:3,len:c.seconds,goals:c.id==='gold'?1:99});
  S.half=2;
  S.score=[...c.score];
  assert.equal(S.first,first);
  for(let i=0;i<12000&&S.phase!=='end';i++){
    if(S.phase==='ask')resolveAsk(S,'good');
    if(S.phase==='var')resolveVar(S,true);
    step(S,1/30,[{},{}]);
    S.events.length=0;
  }
  assert.equal(S.phase,'end');
  assert.equal(S.half,2);
  if(c.id==='gold')assert.ok(S.score[0]+S.score[1]<=1);
});
