import assert from 'node:assert/strict';
import test from 'node:test';
import {gradePool} from '../elementary.js';
import {speechPower} from '../speech.js';

test('학년별 듣기 9개 유형에서 실제 지시와 정답이 일치한다',()=>{
  const counts={};
  for(const age of ['low','mid','high']){
    for(const [question,answer,,,,,,{skill,say,type}] of gradePool(age)){
      let key;
      switch(skill){
        case 'findKit': {
          const target=question.split('.')[0].replace('Find the ','The ');
          key=say.split('. ').find(s=>s.startsWith(target+' is ')).split(' is ')[1].replace('.','');
          break;
        }
        case 'cue': {
          const act=question.split('?')[0].replace('When should I ','');
          key=say.split('. ').find(s=>s.replace('.','').endsWith(', '+act)).split(',')[0].replace('When you hear ','');
          break;
        }
        case 'call': {
          const act=question.split(',')[0].replace('Who should ','');
          key=say.split('. ').find(s=>s.replace('.','').endsWith('please '+act)).split(',')[0];
          break;
        }
        case 'correctPlace':
          key=say.split('Come to ')[1].split(' instead')[0];break;
        case 'offer':
        case 'missingGear': {
          const item=skill==='offer'?question.split(',')[0].split(' ').at(-1):question.slice(0,-1).split(' ').at(-1);
          key=say.split(/\.”? /).find(s=>s.includes(' '+item)).split(' ')[0];
          break;
        }
        case 'timeChange': {
          const [old]=question.split('.');
          key=say.startsWith('It starts')?say.split('at ')[1].split(' now')[0]:say.split(' to ')[1].slice(0,-1);
          assert.ok(!old.endsWith(key));
          break;
        }
        case 'route':
          key=question.includes('right after')?say.split('then to ')[1].slice(0,-1):say.split(' at ')[1].split(' first')[0];break;
        case 'backup':
          key=say.endsWith('already here.')?say.split(' ')[0]:say.split(', ')[1].split(' ')[0];break;
        default:continue;
      }
      assert.equal(type,'listen');
      assert.equal(key,answer,question+' '+say);
      counts[skill]=(counts[skill]||0)+1;
    }
  }
  assert.deepEqual(counts,{findKit:80,cue:64,call:96,correctPlace:96,offer:120,timeChange:64,route:96,missingGear:120,backup:96});
});

test('시각 듣기 문제에서 기기가 시각을 숫자로 표기해도 말하기 인정',()=>{
  const clocks=['nine','ten','eleven','twelve'].flatMap((t,i)=>[[t+' o’clock',(i+9)+':00'],['half past '+t,(i+9)+':30']]);
  for(const q of gradePool('mid').filter(q=>q[7].skill==='timeChange')){
    const time=clocks.find(([s])=>s===q[1])[1];
    assert.equal(speechPower(q[7].speak,'It starts at '+time),2);
  }
});
