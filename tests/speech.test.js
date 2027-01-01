import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gradePool} from '../elementary.js';
import {englishAt} from '../career.js';
import {canSpeak,listen,cancelListening,speechPower} from '../speech.js';

test('60개 문장과 음성 인식기의 축약형, 어순, 빈 입력 및 부분 일치',()=>{
  for (let stage=1;stage<=20;stage++) for (const [text] of englishAt(stage).talk) {
    assert.equal(speechPower(text, text.toUpperCase().replace(/[.,?!]/g,'')),2,text);
    assert.equal(speechPower(text, ' '),0);
    assert.equal(speechPower(text, 'ball ball ball'),0);
  }
  assert.equal(speechPower("Yes, I’m ready!",'yes i am ready'),2);
  assert.equal(speechPower("It is Sara’s ball.", "It's Sarah's ball"),2);
  assert.equal(speechPower('Run!', '달리기 run'),0);
  assert.equal(speechPower("Do it one more time.",'do it 1 more time'),2);
  assert.equal(speechPower("Kick the ball.",'kick ball'),1);
  assert.equal(speechPower('Kick the ball.', 'ball the kick'),0);
  assert.equal(speechPower('Run faster!', 'run'),0);
  assert.equal(speechPower("Don't rush.", 'rush'),0);
  assert.equal(speechPower("I can't help you.", 'I can help you'),0);
  assert.equal(speechPower('', ''),0);
});

test('로컬 인식 전용, 권한 거절, 취소, 지연 응답, 화면 이탈',async()=>{
  const w=globalThis.window=new EventTarget();
  w.SpeechRecognition = class { constructor(){assert.fail('온라인 인식을 쓰면 안 됩니다')} };
  assert.equal(canSpeak(),false);
  assert.deepEqual(await listen('Kick the ball.'),{status:'unavailable',power:0});
  let id, started=0;
  const stopped=[];
  w.LocalMic = {available:()=>true, start:i=>id=i, cancel:i=>stopped.push(i)};
  function send(id,status,text) {
    w.dispatchEvent(Object.assign(new Event('localmic'),{detail:{id,status,text}}));
  }
  assert.equal(canSpeak(),true);
  const old=listen('run');
  const first=id;
  const turn=listen('Kick the ball.',()=>started++);
  assert.deepEqual(await old,{status:'cancelled',power:0});
  send(first,'result','run');
  send(id,'ready');
  assert.equal(started,1);
  send(id,'result','kick the ball');
  assert.deepEqual(await turn,{status:'match',power:2});
  assert.deepEqual(stopped,[first,id]);
  const partial=listen('Kick the ball.');
  send(id,'result','kick ball');
  assert.deepEqual(await partial,{status:'partial',power:1});
  for (const status of ['miss','timeout','denied','unavailable','error']) {
    const turn=listen('Kick the ball.');
    send(id,status,'kick the ball');
    assert.deepEqual(await turn,{status,power:0});
  }
  const cancel=listen('run');
  cancelListening();
  assert.equal((await cancel).status,'cancelled');
  const leave=listen('run');
  w.dispatchEvent(new Event('pagehide'));
  assert.equal((await leave).status,'cancelled');
  w.LocalMic.start=()=>{throw new Error('bridge closed')};
  assert.deepEqual(await listen('run'),{status:'error',power:0});
  delete globalThis.window;
});


test('전 학년 모든 말하기 문제의 기기 표기 변형과 축약 발화',()=>{
  for (const age of ['low','mid','high']) {
    const pool=gradePool(age);
    assert.ok(pool.length>0);
    for (const q of pool) {
      const prompt=q[7].speak;
      assert.ok(/^[A-Za-z][A-Za-z ’',.!?-]*[.!?]$/.test(prompt),prompt);
      assert.ok(prompt.split(' ').length<=12,prompt);
      const spoken=prompt.toLowerCase().replace(/[.,!?]/g,'').replaceAll('’',"'");
      assert.equal(speechPower(prompt,spoken),2,prompt);
      const short=spoken.replace('i will ',"i'll ").replace('do not ',"don't ")
        .replace(' is ',"'s ").replace(' would ',"'d ").replace('i have ',"i've ");
      assert.equal(speechPower(prompt,short),2,short);
      assert.equal(speechPower(prompt,'kick kick kick'),0);
    }
  }
  assert.equal(speechPower("It's three dollars.", "it is $3"),2);
  assert.equal(speechPower("It’s nine o’clock.", "it's 9:00"),2);
  assert.equal(speechPower("At half past two.", "at 2:30"),2);
  assert.equal(speechPower("It's Sam. S, A, M.", "It is Sam SAM"),2);
  assert.equal(speechPower("I’d rather have milk.", "I would rather have milk"),2);
  assert.equal(speechPower("Let’s meet at twelve then.", "let us meet at 12 then"),2);
  assert.equal(speechPower("It is Mina’s bike.", "It's Meenas bike"),2);
  assert.equal(speechPower('Sara is going to the park.', "Sarah's going to the park."),2);
  assert.equal(speechPower('Mina would like some rice.', "Meena'd like some rice."),2);
  assert.notEqual(speechPower('It is Ben’s bike.', 'It is Ben is bike.'),2);
  assert.notEqual(speechPower('Jane can sing.', 'Jake can sing.'),2);
  assert.equal(speechPower('I like milk.', "I don’t like milk."),0);
  assert.equal(speechPower('I like milk.', "I wouldn't like milk."),0);
  assert.equal(speechPower('My hat is green.', 'My hat is blue.'),1);
});
