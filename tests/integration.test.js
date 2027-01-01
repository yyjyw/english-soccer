import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSave, fresh } from '../progress.js';
import { current, migrateSave, matchSetup, finishMatch, applyStyle } from '../career.js';
import { BASE, CAP_SLOT, teamNames } from '../squad.js';
import { FORM, strength, newMatch, kickoff } from '../sim.js';
import { play } from './bots.mjs';

test('11인 미리보기 저장과 마지막 시즌을 유지한다', () => {
  const prior = { ...fresh(), v:3, lg:'19', career:{cleared:18} };
  prior.sq[0][7]='세진';
  prior.ab[7].sp=5;
  const save = migrateSave(loadSave(JSON.stringify(prior)));
  assert.equal(save.lg,'19');
  assert.equal(save.ab[7].sp,5);
  assert.equal(teamNames(null,save.sq[0],'ko')[7],'세진');
  assert.equal(current(save.career),19);
  const state = finishMatch(save.career,{n:19,my:2,their:1}).state;
  assert.equal(matchSetup(state).stage.final,true);
});

test('주장이 킥오프하고 쉬움도 후반 시즌으로 갈수록 강해진다', () => {
  const S=newMatch({level:['human','L1'],hard:3,seed:1});
  kickoff(S,0);
  assert.equal(S.P[CAP_SLOT].z,0);
  assert.ok(Math.abs(S.P[CAP_SLOT].x)<1);
  const levels=Array.from({length:20},(_,i)=>strength(matchSetup({cleared:20},i+1,FORM).lv,3));
  assert.ok(levels.every((v,i)=>!i||v>levels[i-1]));
});

test('첫 경기와 18판, 컵 결승을 마지막 휘슬까지 진행한다',()=>{
  for(const n of [1,18,20]){
    const m=matchSetup({cleared:n-1},n,FORM);
    const game=play({level:m.level,hard:3,len:60,seed:200+n,form:[Object.keys(FORM)[0],m.form],
      ab:[BASE,m.ab], look:S=>applyStyle(S,m.style)});
    assert.equal(game.done,true);
    assert.equal(game.S.P.length,22);
    assert.ok(game.ask[0]>0);
  }
});
