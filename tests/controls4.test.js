import test from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, setTactic, step, secondHalf, N } from '../sim.js';
import { setScene } from '../lessons.js';
import { tapMate, finishTap } from '../touch.js';

function scene() {
  const S=newMatch({seed:22,level:['human','L2'],hard:3});
  setScene(S,{me:[33,0],mates:[[23,-6,'hold'],[20,5,'hold']]});
  return S;
}
const project=(x,y,z)=>[400+10*x,205+10*z-20*y];
test('동료 터치 패스는 이동 방향과 달라도 선택한 동료에게 간다',()=>{
  for(const side of [-1,1]){
    const S=scene();
    const mate=S.P.find(p=>p.i&&!p.off&&!p.t&&p.z*side>0);
    const [x,y]=project(mate.x,1.3,mate.z);
    const targetK=tapMate(S,project,x,y);
    assert.equal(targetK,mate.k);
    const gesture={targetK,time:0,x,y,owner:S.ball.owner};
    assert.equal(finishTap(gesture,x+3,y+3,120,S),mate.k);
    step(S,1/60,[{x:0,z:-side,b:1,targetK},{}]);
    assert.equal(S.pass.to,mate.k);
  }
});
test('길게 누르기, 드래그, 소유권 변경, 상대 팀은 터치 패스에서 제외한다',()=>{
  const S=scene();
  const g={time:0,x:80,y:80,owner:S.ball.owner,targetK:1};
  assert.equal(finishTap(g,80,80,400,S),null);
  assert.equal(finishTap(g,105,85,110,S),null);
  S.ball.owner=N+2;
  assert.equal(finishTap(g,80,80,80,S),null);
  assert.equal(tapMate(S,project,475,180),null);
});
test('전술 변경은 경기 상태를 보존하며 후반에도 유지된다',()=>{
  const S=scene();
  const before=JSON.stringify([S.P,S.ball,S.clock,S.score]);
  assert.equal(setTactic(S,'press'),'press');
  assert.equal(setTactic(S,'counter'),'counter');
  assert.equal(before,JSON.stringify([S.P,S.ball,S.clock,S.score]));
  secondHalf(S);
  assert.equal(S.tactic,'counter');
  assert.equal(setTactic(S,'invalid'),'balanced');
});
test('압박과 역습은 다른 위치에서 수비한다',()=>{
  const front=tactic=>{
    const S=newMatch({seed:33,level:["human","human"]});
    setScene(S,{me:[34,0],foes:[[30,5],[28,-6]]},1);
    setTactic(S,tactic);
    for(let i=0;i<4;i++) step(S,1/60,[{},{}]);
    return S.plan[0].front;
  };
  assert.ok(front('press')>front('counter'));
});
