import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraMode, createMatchFramer } from '../match-camera.js';
import { F, N } from '../sim.js';

const frame = createMatchFramer();
const modes = ['auto', 'wide', 'action'];
const ratios = [915 / 412, 16 / 9, 4 / 3, 9 / 16];
const zero = { x: 0, z: 0 };
const ball = { x: 0, y: 0.21, z: 0 };

// 카메라와 초점에서 화면 기준축을 복원한다. -1..1 범위를 벗어난 점은 화면에 보이지 않는다.
function project(f, p, aspect) {
  const X = f.x - f.px, Y = f.y - f.py, Z = f.z - f.pz,
    len = Math.hypot(X, Y, Z), h = Math.hypot(X, Z),
    x = p.x - f.px, y = p.y - f.py, z = p.z - f.pz,
    depth = (X * x + Y * y + Z * z) / len,
    half = Math.tan(f.fov * Math.PI / 360) * depth;
  assert.ok(depth > 0 && half > 0);
  return [(-Z * x + X * z) / h / half / aspect, (h * y - (X * x + Z * z) * Y / h) / len / half];
}

test('카메라 세 모드는 각기 다른 높이와 폭을 가지며 잘못된 저장값은 자동으로 복구한다', () => {
  assert.equal(cameraMode('constructor'), 'auto');
  assert.equal(cameraMode(null), 'auto');
  const sizes = modes.map(mode => {
    const f = frame(mode, 2, null, ball, zero);
    return project(f, { ...ball, x: 5 }, 2)[0];
  });
  assert.ok(sizes[1] < sizes[0] && sizes[0] < sizes[2]);
});

test('터치라인, 골문, 코너에서도 빠른 공은 화면 안에 있다', () => {
  for (const ratio of ratios) for (const mode of modes)
    for (const x of [-F.L, 0, F.L]) for (const z of [-F.W, 0, F.W])
      for (const y of [0.21, 2.9, 6]) for (const vx of [-24, 24]) {
        const b = { x, y, z }, f = frame(mode, ratio, null, b, { x: vx, z: -vx }, 0.83);
        const [u,v] = project(f, b, ratio);
        assert.ok(Math.abs(u) < 0.83 && Math.abs(v) < 0.8, JSON.stringify({ratio, mode, b, u, v}));
        assert.ok(f.py <= 30.01);
      }
});

test('두 조종 선수와 짧은 패스를 받을 동료가 함께 보인다', () => {
  for (const ratio of ratios) for (const mode of modes)
    for (const x of [-19,0,19]) for (const z of [-14,0,14]) for (const dir of [-1,1]) {
      const b = { ...ball, x, z, owner: 1 },
        S = { flip: dir, ctrl: [1,1], level: ['human','human'], ball:b, P:[] };
      S.P[1] = { x, z, i:1, t:0 };
      S.P[2] = { x:x+9*dir, z:z+5, i:2, t:0 };
      S.P[N+1] = { x:x-5*dir, z:z-3, i:1, t:1 };
      const f = frame(mode, ratio, S, b, zero, 0.95);
      for (const p of S.P.filter(Boolean)) for (const y of [0,2.7]) {
        const [u,v] = project(f, {...p,y}, ratio);
        assert.ok(Math.abs(u)<0.95 && Math.abs(v)<0.9,JSON.stringify({ratio,mode,x,z,dir,p,y,u,v}));
      }
    }
});
