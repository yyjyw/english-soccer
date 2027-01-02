import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listen,canSpeak} from '../speech.js';

test('갤럭시 말하기 첫 준비와 오류, 재시도, 중복 응답을 구분한다',async()=>{
  const w=globalThis.window=new EventTarget();
  let id, ready=0, loading=0;
  w.LocalMic={available:()=>true,start:i=>id=i,cancel(){}};
  const send=(status,text='',serial=id)=>w.dispatchEvent(Object.assign(new Event('localmic'),{detail:{id:serial,status,text}}));
  const turn=()=>listen('Jake is going to the garden.',()=>ready++,null,()=>loading++);
  try{
    assert.equal(canSpeak(),true);
    for(const status of ['denied','model','audio','timeout']){
      const failed=turn();
      send(status);
      assert.deepEqual(await failed,{status,power:0});
    }
    const old=id;
    const retry=turn();
    send('loading');
    send('ready','',old);
    send('result','wrong',old);
    assert.equal(loading,1);
    assert.equal(ready,0);
    send('ready');
    send('result','jake is going to the garden');
    send('error');
    assert.equal(ready,1);
    assert.deepEqual(await retry,{status:'match',power:2});
  }finally{delete globalThis.window;}
});
