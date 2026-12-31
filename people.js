// 선수: 실제 사람 비율의 몸, 옷감 주름이 있는 유니폼, 모션캡처 동작을 섞는 움직임
import * as THREE from 'three';
import { PL } from './players.js';
import { loadBody, buildBody } from './body.js';
import { MO, MOB } from './motion.js';
export { kitCanvas, IDS } from './body.js';
const { min, max, abs, sin, cos, PI, atan2, hypot, exp } = Math,
  cl = (v, a, b) => max(a, min(b, v));
const raw = (s) => {
    const b = atob(s),
      a = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a.buffer;
  },
  MB = raw(MOB);
// ── 동작 ─────────────────────────────
const CL = {};
for (const [k, c] of Object.entries(MO))
  CL[k] = {
    ...c,
    q: new Int16Array(MB.slice(c.o, c.o + c.n * 176)),
    h: new Int16Array(MB.slice(c.o + c.n * 176, c.o + c.n * 182)),
    dur: (c.loop ? c.n : c.n - 1) / c.fps,
  };
export const clips = CL;
const BN = PL.q.m.bones,
  BI = Object.fromEntries(BN.map((b, i) => [b, i])),
  NB = 22;
const MIR = BN.map((b) =>
  /[LR]$/.test(b) && !/^(Hips|Spine|Chest|Neck|Head)/.test(b) ? BI[b.slice(0, -1) + (b.at(-1) === 'L' ? 'R' : 'L')] : BI[b],
);
class Pose {
  constructor() {
    this.q = new Float32Array(NB * 4);
    this.h = new Float32Array(3);
  }
  // t초의 자세를 읽는다. mir이면 좌우를 바꾼다
  read(c, t, mir) {
    let f = t * c.fps,
      a,
      b;
    if (c.loop) {
      f = ((f % c.n) + c.n) % c.n;
      a = f | 0;
      b = (a + 1) % c.n;
    } else {
      f = cl(f, 0, c.n - 1);
      a = min(c.n - 1, f | 0);
      b = min(c.n - 1, a + 1);
    }
    const u = f - a,
      Q = c.q,
      q = this.q;
    for (let j = 0; j < NB; j++) {
      const o = (mir ? MIR[j] : j) * 4 + a * 88,
        p = (mir ? MIR[j] : j) * 4 + b * 88,
        d = j * 4;
      let s = 0;
      for (let k = 0; k < 4; k++) s += Q[o + k] * Q[p + k];
      const g = s < 0 ? -u : u;
      let x = Q[o] * (1 - u) + Q[p] * g,
        y = Q[o + 1] * (1 - u) + Q[p + 1] * g,
        z = Q[o + 2] * (1 - u) + Q[p + 2] * g,
        w = Q[o + 3] * (1 - u) + Q[p + 3] * g;
      if (mir) {
        y = -y;
        z = -z;
      }
      const l = 1 / hypot(x, y, z, w);
      q[d] = x * l;
      q[d + 1] = y * l;
      q[d + 2] = z * l;
      q[d + 3] = w * l;
    }
    for (let k = 0; k < 3; k++) this.h[k] = (c.h[a * 3 + k] * (1 - u) + c.h[b * 3 + k] * u) / 8000;
    if (mir) this.h[0] *= -1;
    return this;
  }
  mix(o, w, mask) {
    if (w <= 0) return this;
    const a = this.q,
      b = o.q;
    for (let j = 0; j < NB; j++) {
      const m = mask ? w * mask[j] : w;
      if (m <= 0) continue;
      const d = j * 4,
        s = a[d] * b[d] + a[d + 1] * b[d + 1] + a[d + 2] * b[d + 2] + a[d + 3] * b[d + 3],
        g = s < 0 ? -m : m;
      let l = 0;
      for (let k = 0; k < 4; k++) {
        a[d + k] = a[d + k] * (1 - m) + b[d + k] * g;
        l += a[d + k] ** 2;
      }
      l = 1 / Math.sqrt(l);
      for (let k = 0; k < 4; k++) a[d + k] *= l;
    }
    const m = mask ? w * mask[0] : w;
    for (let k = 0; k < 3; k++) this.h[k] += (o.h[k] - this.h[k]) * m;
    return this;
  }
  copy(o) {
    this.q.set(o.q);
    this.h.set(o.h);
    return this;
  }
}
const UP = BN.map((b) => (/^(Clav|Arm|Fore|Hand)/.test(b) ? 1 : /^(Chest|Spine1)/.test(b) ? 0.35 : 0)),
  ARMS = BN.map((b) => (/^(Arm|Fore|Hand)/.test(b) ? 1 : 0));
const T1 = new Pose(),
  T2 = new Pose(),
  T3 = new Pose(),
  qt = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  eu = new THREE.Euler(),
  v1 = new THREE.Vector3(),
  v2 = new THREE.Vector3();
// ── 선수 ─────────────────────────────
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
  const B = buildBody(body, id, o),
    { bones, J, mesh: mKit } = B;
  // ── 움직임 섞기
  const P = new Pose(),
    S = B.scale;
  body.scale.setScalar(S);
  let ph = Math.random(),
    idT = Math.random() * 3,
    act = null,
    old = null,
    oldW = 0,
    sp = 0,
    lean = 0,
    yaw = null,
    lx = 0,
    ly = 0,
    ov = null,
    ovL = CL.plane,
    ovW = 0,
    ovT = 0;
  let feel = null;
  const H0 = J[0],
    api = {
      root,
      tilt,
      body,
      bones,
      mKit,
      id: B.id,
      look: null,
      headScale: 1,
      idle: gk ? 'gk' : 'ready',
      lift: 0,
      // 동작 하나를 시작한다
      act(n, { speed = 1, from = 0, fade = 0.12, out = 0.22, hold = false, mir = false, mask = null, end = null } = {}) {
        if (act) {
          old = act;
          oldW = act.w;
        }
        act = { c: CL[n], n, t: from, speed, fade, out, hold, mir, mask, w: 0, end: end ?? CL[n].dur };
        if (act.c.loop && !hold) act.end = end ?? 1e9;
        return act;
      },
      stop(f = 0.25) {
        if (act && !act.dying) {
          act.dying = f;
        }
      },
      get busy() {
        return !!act && !act.dying;
      },
      get cur() {
        return act?.n;
      },
      get phase() {
        return ph;
      },
      over(n) {
        ov = n ? CL[n] : null;
        ovT = 0;
        if (ov) ovL = ov;
      },
      setKit(K, no, name) {
        B.setKit(K, no, name);
      },
      // 표정을 직접 정한다. null 이면 동작에 맞춰 저절로
      mood(n, v = 1) {
        feel = n ? [n, v] : null;
      },
      // 단계(0 가까이, 1 경기, 2 멀리)를 못 박는다. null 이면 저절로
      lod(n) {
        B.setLod(n);
      },
      get level() {
        return B.level;
      },
      update(dt, speed, face) {
        const v = speed / S;
        sp += (v - sp) * min(1, dt * 11);
        idT += dt;
        const st = sp < 3 ? 1.45 + sp * 0.29 : 2.32 + (sp - 3) * 0.34;
        ph = (ph + (sp / st) * dt) % 1;
        P.read(CL[api.idle], idT);
        const wj = cl(sp / 1.5, 0, 1),
          wr = cl((sp - 2.4) / 2.2, 0, 1);
        if (wj > 0) {
          T1.read(CL.jog, ph * CL.jog.dur);
          if (wr > 0) T1.mix(T2.read(CL.run, ph * CL.run.dur), wr);
          P.mix(T1, wj);
        }
        if (ov || ovW > 0) {
          ovW = cl(ovW + (ov ? dt : -dt) * 5, 0, 1);
          if (ov) ovT += dt;
          T1.read(ovL, ovT);
          P.mix(T1, ovW, ovL === CL.throwhold ? null : ovL === CL.plane ? ARMS : UP);
        }
        let aw = 0;
        if (old) {
          oldW -= dt / 0.14;
          if (oldW <= 0) old = null;
          else {
            old.t += dt * old.speed;
            P.mix(T3.read(old.c, old.t, old.mir), oldW, old.mask);
          }
        }
        if (act) {
          const a = act;
          a.t += dt * a.speed;
          const left = (a.end - a.t) / a.speed;
          if (a.dying) {
            a.w -= dt / a.dying;
          } else if (!a.hold && left < a.out) a.w = min(a.w, max(0, left / a.out));
          else a.w = min(1, a.w + dt / a.fade);
          aw = max(0, a.w);
          const e = aw * aw * (3 - 2 * aw);
          P.mix(T3.read(a.c, a.t, a.mir), e, a.mask);
          if ((a.dying && a.w <= 0) || (!a.hold && !a.dying && left <= 0)) {
            act = null;
          } else if (a.next && left <= a.out) {
            const n = a.next;
            a.w = 1;
            api.act(...n);
            aw = 1;
          }
        }
        // 몸 기울기: 속도를 내면 앞으로, 돌 때는 안쪽으로
        const f = face ?? root.rotation.y;
        if (yaw == null) yaw = f;
        let dy = (f - yaw) % (2 * PI);
        if (dy > PI) dy -= 2 * PI;
        if (dy < -PI) dy += 2 * PI;
        yaw = f;
        const tl = cl((-dy / max(dt, 0.004)) * sp * 0.022, -0.36, 0.36);
        lean += (tl - lean) * min(1, dt * 7);
        const q = P.q;
        for (let j = 0; j < NB; j++) bones[j].quaternion.set(q[j * 4], q[j * 4 + 1], q[j * 4 + 2], q[j * 4 + 3]);
        bones[0].position.set(H0[0] + P.h[0], H0[1] + P.h[1], H0[2] + P.h[2]);
        const free = 1 - aw;
        if (free > 0 && sp > 0.2) {
          eu.set(cl((sp - 3) * 0.035, 0, 0.12) * free, 0, lean * free);
          qt.setFromEuler(eu);
          bones[0].quaternion.premultiply(qt);
        }
        // 고개는 공을 따라간다
        let ty = 0,
          tx = 0;
        if (api.look && aw < 0.6) {
          v1.copy(api.look).sub(root.position);
          const a = atan2(v1.x, v1.z) - root.rotation.y;
          let d = ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
          ty = abs(d) > 2.3 ? 0 : cl(d, -1.15, 1.15);
          tx = cl(-(v1.y - 2.1) / max(1.2, hypot(v1.x, v1.z)), -0.5, 0.38);
        }
        lx += (ty - lx) * min(1, dt * 6);
        ly += (tx - ly) * min(1, dt * 6);
        if (abs(lx) > 0.01 || abs(ly) > 0.01) {
          for (const [b, k] of [
            [bones[3], 0.2],
            [bones[4], 0.35],
            [bones[5], 0.45],
          ]) {
            eu.set(ly * k, lx * k, 0, 'YXZ');
            qt.setFromEuler(eu);
            b.quaternion.multiply(qt);
          }
        }
        bones[5].scale.setScalar(api.headScale);
        const e = feel || [MOOD[act?.n] ?? MOOD[ov && Object.keys(CL).find((k) => CL[k] === ov)] ?? (sp > 3.5 ? 'focus' : null), sp > 3.5 && !act ? 0.5 : 1];
        B.mood(e[0], e[1]);
        B.tick(dt, sp, -dy / max(dt, 0.004));
      },
    };
  api.dispose = B.dispose;
  bones[0].position.fromArray(H0);
  api.update(0, 0);
  return api;
}
