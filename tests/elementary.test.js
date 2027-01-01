import test from 'node:test';
import assert from 'node:assert/strict';
import {gradePool} from '../elementary.js';
import {nextQuestion} from '../bank.js';
import {AGES, setAge} from '../career.js';

const ages=['low','mid','high'];
test('학년별 영어 문항 전체의 정답, 보기, 듣기와 말하기',()=>{
  const all = new Set();
  for (const age of ages) {
    const cards=gradePool(age);
    assert.ok(cards.length>=950);
    assert.ok(new Set(cards.map(q=>q[7].skill)).size>=8);
    for (const q of cards) {
      assert.ok(!all.has(q[0]),q[0]);
      all.add(q[0]);
      assert.equal(new Set(q.slice(1,5).map(x=>x.toLowerCase())).size,4);
      const {speak,ko,say,type}=q[7];
      assert.ok(q.slice(0,5).every(x=>/^[a-z]/i.test(x)),q[0]);
      assert.ok(/[가-힣]/.test(ko) && /[가-힣]/.test(q[5]));
      assert.ok(!/undefined|offside|how many|penalty/i.test(q.join(' ')));
      assert.ok(speak.split(' ').length>=2 && speak.split(' ').length<=10,speak);
      if(type==='listen')assert.ok(say && /[a-z]/i.test(say),q[0]);
    }
  }
  assert.ok(all.size>=3800);
});
test('경기 상황이 바뀌어도 학년을 유지하고 한 바퀴 동안 같은 질문을 다시 내지 않는다',()=>{
  for(const age of ages) {
    assert.equal(setAge({},age).age,age);
    const seen=new Set(), skills=[];
    for(let i=0;i<gradePool(age).length;i++){
      const kind=['shot','chain2','chain3','var','pen','keeper'][i%6];
      const q=nextQuestion({age,kind,level:'B1',progress:AGES[age].to});
      assert.equal(q[7].kind,kind);
      assert.equal(q[7].age,age);
      assert.ok(!seen.has(q[0]));
      seen.add(q[0]);
      if(i>0) assert.notEqual(skills.at(-1),q[7].skill);
      if(i<100) assert.ok(!skills.slice(-3).includes(q[7].skill));
      skills.push(q[7].skill);
    }
  }
});
test('앱 재실행 뒤에도 최근 문항을 피하고 저장소 오류에도 출제한다',async()=>{
  const storage=new Map();
  globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  const q=nextQuestion({age:'low'});
  const {gradeQuestion}=await import('../elementary.js?reload');
  for(let i=0;i<100;i++)assert.notEqual(gradeQuestion({age:'low'})[0],q[0]);
  globalThis.localStorage={getItem(){throw Error()},setItem(){throw Error()}};
  assert.equal(gradeQuestion({age:'mid'})[7].age,'mid');
  delete globalThis.localStorage;
});
