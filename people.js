// 선수: 몸(body.js)과 움직임(anim.js)을 묶는다
import * as THREE from 'three';
import { loadBody, buildBody } from './body.js';
import { createAnimator } from './anim.js';
export { kitCanvas, IDS } from './body.js';
export { clips } from './anim.js';
export const loadPeople = loadBody;
// 동작 이름에 어울리는 표정. 따로 정하려면 api.mood('joy'|'focus'|'sad'|null, 세기)
const MOOD = { cheer: 'joy', knee: 'joy', plane: 'joy', clap: 'joy', hug: 'joy', jump: 'joy', flip: 'joy', point: 'joy', sad: 'sad', fall: 'sad' };
MOOD.shoot = MOOD.shoot2 = MOOD.tackle = MOOD.dive = MOOD.header = MOOD.over = 'focus';
export function makePlayer(id, o = {}) {
  const { gk = false } = o,
    root = new THREE.Group(),
    tilt = new THREE.Group(),
    body = new THREE.Group();
  root.add(tilt);
  tilt.add(body);
  // body.js 의 앞 22개 뼈는 anim.js 의 BN 과 차례가 같다
  const B = buildBody(body, id, o),
    { bones, J, mesh: mKit } = B,
    S = B.scale,
    H0 = J[0];
  body.scale.setScalar(S);
  const AN = createAnimator({ joints: J.slice(0, 22), root, tilt, scale: S, gk });
  let feel = null,
    over = null,
    yaw = null;
  const api = {
    root,
    tilt,
    body,
    bones,
    mKit,
    id: B.id,
    gk,
    anim: AN,
    headScale: 1,
    lift: 0,
    // 동작 하나를 시작한다: act('shoot', {speed, from, fade, out, hold, mir, mask, end}). 돌려준 값의 next=[이름,{}] 로 이어 붙인다
    act: (n, o) => AN.act(n, o),
    stop: (f) => AN.stop(f),
    over: (n) => AN.over((over = n)),
    get busy() {
      return AN.busy;
    },
    get cur() {
      return AN.cur;
    },
    get phase() {
      return AN.phase;
    },
    get look() {
      return AN.look;
    },
    set look(v) {
      AN.look = v;
    },
    get idle() {
      return AN.idle;
    },
    set idle(v) {
      AN.idle = v;
    },
    setKit: (K, no, name) => B.setKit(K, no, name),
    // 표정을 직접 정한다. null 이면 동작에 맞춰 저절로
    mood(n, v = 1) {
      feel = n ? [n, v] : null;
    },
    // 단계(0 가까이, 1 경기, 2 멀리)를 못 박는다. null 이면 저절로
    lod: (n) => B.setLod(n),
    get level() {
      return B.level;
    },
    update(dt, speed, face) {
      AN.update(dt, speed, face);
      const q = AN.q;
      for (let k = 0; k < 22; k++) bones[k].quaternion.set(q[k * 4], q[k * 4 + 1], q[k * 4 + 2], q[k * 4 + 3]);
      bones[0].position.set(H0[0] + AN.h[0], H0[1] + AN.h[1], H0[2] + AN.h[2]);
      bones[5].scale.setScalar(api.headScale);
      const f = face ?? root.rotation.y,
        dy = yaw == null ? 0 : Math.atan2(Math.sin(f - yaw), Math.cos(f - yaw)),
        fast = AN.speed > 3.5,
        m = MOOD[AN.busy ? AN.cur : over] ?? (fast ? 'focus' : null);
      yaw = f;
      if (feel) B.mood(feel[0], feel[1]);
      else B.mood(m, fast && !AN.busy ? 0.5 : 1);
      B.tick(dt, AN.speed, -dy / Math.max(dt, 0.004), AN.look);
    },
    dispose: B.dispose,
  };
  bones[0].position.fromArray(H0);
  api.update(0, 0);
  return api;
}
