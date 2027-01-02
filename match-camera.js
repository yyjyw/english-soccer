// 중계 카메라의 투영 계산. 경기 좌표를 읽기만 하며, WebGL 없이도 각 기기 비율을 검사할 수 있다.
import {driveFrame} from './broadcast.js';
import { F, N } from './sim.js';
const { abs, cos, sin, tan, atan, PI, hypot, min, max } = Math;
const clamp = (v, lo, hi) => max(lo, min(hi, v));
const SHOTS = {
  // [거리, 내려다보는 각도, 세로 화각, 추적 감쇠 시간]
  drive: [12, 20, 42, 0.18],
  wide: [37, 36, 31, 0.38],
  auto: [27.5, 24, 27, 0.30],
  action: [22, 18, 26, 0.24],
};
export const cameraMode = mode => Object.hasOwn(SHOTS, mode) ? mode : 'auto';

// 공이 오고 있을 때는 받을 선수, 소유 중에는 전방에서 가장 가까운 패스 길을 우선한다.
function receiver(state, ball) {
  if (!state) return null;
  const b = state.ball;
  if (b.to != null) return state.P[b.to];
  const owner = state.P[b.owner];
  if (!owner || b.shot) return null;
  const sign = (owner.t ? -1 : 1) * (state.flip || 1);
  let best = Infinity, candidate = null;
  for (const p of state.P) {
    if (!p || p.t !== owner.t || !p.i || p.off || p === owner) continue;
    const x = (p.x - ball.x) * sign, z = p.z - ball.z, d = x * x + z * z;
    if (d < 9 || d > 18 * 18) continue;
    const score = d - 6 * x + (x < -1 ? 90 : 0);
    if (score < best) {
      candidate = p;
      best = score;
    }
  }
  return candidate;
}

export function createMatchFramer() {
  const out = {}, focus = [];
  return (mode, aspect, S, b, speed, zoom = 1) => {
    if(mode==='drive')return driveFrame(out,aspect,b,speed,S?.flip||1,S?.goalQuiz);
    const [distance, elev, angle, lag] = SHOTS[cameraMode(mode)],
      portrait = aspect < 1,
      wide = mode === 'wide', close = mode === 'action',
      airborne = clamp((b.y - 1) * 0.36, 0, 3),
      rush = clamp((hypot(speed.x, speed.z) - 10) / 20, 0, 1),
      // 공격 방향을 먼저 보여 주되, 빠른 공이 갑자기 멈춰도 크게 되돌아가지 않는다.
      leadX = clamp(speed.x * lag, -5.5, 5.5),
      leadZ = clamp(speed.z * lag, -3, 3),
      extra = wide ? 1 : max(0.87, zoom) + rush * 0.14 + airborne * 0.035,
      base = distance * (S?.goalQuiz ? (wide ? 1.13 : 1.28) : 1) * extra * (portrait && !wide ? 1.14 : 1),
      half = tan(angle * PI / 360) * max(1, (portrait ? 1.32 : 1.6) / aspect),
      y = 0.8 + airborne;
    let left = b.x, right = b.x, far = b.z, near = b.z;
    focus.length = 0;
    if (S) {
      for (let t = 0; t < 2; t++) {
        if (S.level[t] !== 'human') continue;
        const p = S.P[N * t + S.ctrl[t]];
        if (p && !p.off) focus.push(p);
      }
      const option = receiver(S, b);
      if (option && !focus.includes(option)) focus.push(option);
    }
    for (const p of focus) {
      left = min(left, p.x);
      right = max(right, p.x);
      far = min(far, p.z);
      near = max(near, p.z);
    }
    const shift = close ? 0.25 : wide ? 0.5 : 0.38,
      edge = max(0, F.L - base * half * aspect * 0.38),
      x = clamp(b.x + (left + right - 2 * b.x) * shift + leadX * 0.7, -edge, edge),
      z = clamp(b.z + (far + near - 2 * b.z) * shift + leadZ * 0.7, -F.W + 3, F.W - 2),
      // 가까운 터치라인에서는 높이를 올려 관중석 지붕과 앞줄을 피한다.
      pitch = (elev + clamp((z - 8) * 0.8, 0, 10) + (portrait ? 5 : 0)) * PI / 180,
      yaw = portrait ? 0 : (x / F.L) * 0.16,
      sy = sin(yaw), cy = cos(yaw), sp = sin(pitch), cp = cos(pitch);
    // 화면 좌우의 패드와 위쪽 점수판을 감안해 각 점이 들어오는 최소 거리를 역산한다.
    const d = min(base, 40, (30 - y) / sp);
    let slope = half * base / d;
    for (let i = -1; i < focus.length; i++) {
      const p = i < 0 ? b : focus[i],
        dx = p.x - x, dz = p.z - z,
        across = dx * cy + dz * sy, toward = dz * cy - dx * sy;
      let need = 0;
      for (let k = 0; k < 2; k++) {
        const h = (i < 0 ? b.y + (k ? 0.25 : -0.25) : k ? 2.9 : 0) - y,
          depth = max(0.01, d - toward * cp - h * sp),
          up = h * cp - toward * sp;
        need = max(need, abs(across) / (aspect * depth * 0.76), abs(up) / (depth * 0.7));
      }
      // 반대편 끝에 남은 선수 하나 때문에 전체 경기가 갑자기 축소되지 않게 한다.
      slope = max(slope, i < 0 ? need : min(need, half * (portrait ? 1.92 : close ? 1.46 : 1.66)));
    }
    out.x = x;
    out.y = y;
    out.z = z;
    out.px = x - d * cp * sy;
    out.py = y + d * sp;
    out.pz = z + d * cp * cy;
    out.fov = min(portrait ? 79 : 57, 360 * atan(slope) / PI);
    out.lag = lag;
    return out;
  };
}
