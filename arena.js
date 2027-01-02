// 국제 경기장: 3층 관중석과 관중, 지붕과 조명, 전광판, 광고판, 골대. 잔디는 grass.js
import * as THREE from 'three';
import { F } from './sim.js';
import { makePlayer } from './people.js';
import { buildGrass } from './grass.js';
import { canopy } from './sun.js';
const { sin, cos, PI, random, hypot, min, max, abs, floor, round, exp } = Math,
  C = (h) => new THREE.Color(h),
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const cvs = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  return c;
};
const tx = (c, o = {}) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.raw ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = o.an || 8;
  if (o.rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const FONT = '"Barlow Condensed","Arial Narrow","Liberation Sans Narrow",Arial,sans-serif';
// 둥근 네모 길: 관중석, 지붕, 띠 전광판이 모두 이 길을 따라 돈다. s 는 길을 따라 잰 거리(바깥 8m 기준)
const PATH = (() => {
  const a = F.L - 2,
    b = F.W - 2,
    P = [],
    add = (x, z, n) => P.push({ x, z, nx: cos(n), nz: sin(n) });
  const SX = 8,
    SZ = 5,
    K = 11;
  for (let i = 0; i < SX; i++) add(-a + (2 * a * i) / SX, -b, -PI / 2);
  for (let i = 0; i < K; i++) add(a, -b, -PI / 2 + ((PI / 2) * i) / K);
  for (let i = 0; i < SZ; i++) add(a, -b + (2 * b * i) / SZ, 0);
  for (let i = 0; i < K; i++) add(a, b, ((PI / 2) * i) / K);
  for (let i = 0; i < SX; i++) add(a - (2 * a * i) / SX, b, PI / 2);
  for (let i = 0; i < K; i++) add(-a, b, PI / 2 + ((PI / 2) * i) / K);
  for (let i = 0; i < SZ; i++) add(-a, b - (2 * b * i) / SZ, PI);
  for (let i = 0; i < K; i++) add(-a, -b, PI + ((PI / 2) * i) / K);
  P.push({ ...P[0] });
  let s = 0;
  P.forEach((p, i) => {
    if (i) {
      const [x0, z0] = at(P[i - 1], 8),
        [x1, z1] = at(p, 8);
      s += hypot(x1 - x0, z1 - z0);
    }
    p.s = s;
  });
  return P;
})();
function at(p, o) {
  return [p.x + p.nx * (2 + o), p.z + p.nz * (2 + o)];
}
const LEN = PATH[PATH.length - 1].s,
  AISLE = LEN / round(LEN / 9.2);
// 길 위의 거리 s, 바깥 거리 o 인 곳
const spot = (s, o) => {
  s = ((s % LEN) + LEN) % LEN;
  let i = 0;
  while (i < PATH.length - 2 && PATH[i + 1].s < s) i++;
  const A = PATH[i],
    B = PATH[i + 1],
    f = (s - A.s) / (B.s - A.s),
    [ax, az] = at(A, o),
    [bx, bz] = at(B, o);
  return [ax + (bx - ax) * f, az + (bz - az) * f];
};
// prof: [[바깥 거리, 높이], ...] 를 길 따라 훑는다. col(k): 구간 색, vv(k): 구간의 v 좌표 [아래, 위]
function sweep(prof, col, vv) {
  const v = [],
    u = [],
    c = [],
    q = new THREE.Color();
  for (let i = 0; i < PATH.length - 1; i++) {
    const A = PATH[i],
      B = PATH[i + 1];
    let t = 0;
    for (let k = 0; k < prof.length - 1; k++) {
      const [o0, y0] = prof[k],
        [o1, y1] = prof[k + 1],
        h = hypot(o1 - o0, y1 - y0),
        a0 = at(A, o0),
        a1 = at(A, o1),
        b0 = at(B, o0),
        b1 = at(B, o1),
        [t0, t1] = vv ? vv(k) : [t, t + h];
      v.push(a0[0], y0, a0[1], b0[0], y0, b0[1], b1[0], y1, b1[1], a0[0], y0, a0[1], b1[0], y1, b1[1], a1[0], y1, a1[1]);
      u.push(A.s, t0, B.s, t0, B.s, t1, A.s, t0, B.s, t1, A.s, t1);
      q.set(typeof col === 'function' ? col(k) : col);
      for (let n = 0; n < 6; n++) c.push(q.r, q.g, q.b);
      t += h;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}
// 작은 부품을 색과 함께 한 덩어리로 합친다(그리기 한 번)
function pack() {
  const p = [],
    n = [],
    c = [],
    m4 = new THREE.Matrix4(),
    o = new THREE.Object3D(),
    api = {
      add(g, col, m) {
        g = g.index ? g.toNonIndexed() : g;
        if (m) g.applyMatrix4(m);
        p.push(...g.attributes.position.array);
        n.push(...g.attributes.normal.array);
        const q = C(col);
        for (let i = 0; i < g.attributes.position.count; i++) c.push(q.r, q.g, q.b);
        return api;
      },
      box(x, y, z, w, h, d, col, ry = 0, rx = 0) {
        o.position.set(x, y, z);
        o.rotation.set(rx, ry, 0, 'YXZ');
        o.updateMatrix();
        return api.add(new THREE.BoxGeometry(w, h, d), col, m4.copy(o.matrix));
      },
      // 두 점을 잇는 막대. n 이 4면 각재
      bar(a, b, r, col, n = 4) {
        const L = a.distanceTo(b);
        o.position.copy(a).lerp(b, 0.5);
        o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
        o.updateMatrix();
        return api.add(new THREE.CylinderGeometry(r, r, L, n, 1), col, m4.copy(o.matrix));
      },
      geo() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
        return g;
      },
    };
  return api;
}
// 세 층. o: 첫 줄 바깥 거리, y: 첫 줄 높이, n: 줄 수, d: 줄 깊이, r: 줄 높이
const T1 = { o: 6.1, y: 1.35, n: 14, d: 0.9, r: 0.47 },
  T2 = { o: 16.6, y: 11.4, n: 12, d: 0.9, r: 0.64 },
  T3 = { o: 25.4, y: 21.6, n: 11, d: 0.9, r: 0.76 },
  end = (t) => [t.o + t.n * t.d, t.y + t.n * t.r],
  ROOF = { i: 13, o: 38, y: 34.5 };
const isAisle = (s) => abs(((((s / AISLE) % 1) + 1) % 1) - 0.5) * AISLE < 0.62;
// 드나드는 문: 통로 두 개마다 하나
const GATES = Array.from({ length: floor(LEN / AISLE / 2) }, (_, i) => (i * 2 + 0.5) * AISLE);
const nearGate = (s) => GATES.some((g) => abs(((s - g + LEN * 1.5) % LEN) - LEN / 2) < 1.5);

export function buildArena(scene, U, { low = false } = {}) {
  const A = {},
    grass = buildGrass(scene, U, { low }),
    GR = grass.uniforms;
  A.grass = grass;
  A.shell = grass.blades;
  A.ready = grass.ready;
  const con = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, envMapIntensity: 0.4 }),
    steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35, envMapIntensity: 0.8 });
  const add = (g, m = con) => {
    const o = new THREE.Mesh(g, m);
    scene.add(o);
    return o;
  };
  // ── 관중석 ── 층계는 형태로, 의자와 통로는 계산으로 그린다
  const seat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, envMapIntensity: 0.35 });
  seat.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec2 vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=uv;');
    s.fragmentShader =
      'varying vec2 vS;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `{float f=fract(vS.y),ri=step(.5,f),h=fract(f*2.),fw=fwidth(vS.x);
   float a=abs(fract(vS.x/${AISLE.toFixed(4)})-.5)*${AISLE.toFixed(4)},ai=1.-clamp((a-.6)/max(fw,.01)+.5,0.,1.);
   float q=abs(fract(vS.x/.52)-.5)*2.,sh=smoothstep(.86,.78,q)*smoothstep(.04,.10,h)*smoothstep(.98,.90,h);sh=mix(sh,.72,smoothstep(.12,.4,fw));
   float sec=step(.5,fract(floor(vS.x/${AISLE.toFixed(4)}+.5)*.5));
   vec3 st=mix(vec3(.030,.052,.120),vec3(.040,.078,.165),sec),cc=vec3(.075,.084,.105);
   vec3 c=mix(cc*.8,mix(vec3(.018,.02,.028),st*(.75+.5*h),sh),ri);c=mix(c,vec3(.105,.115,.135)*(ri>.5?.7:1.),ai);
   diffuseColor.rgb*=c;}`,
      );
  };
  const stairs = (t, dark) => {
    const p = [[t.o, t.y]];
    for (let i = 0; i < t.n; i++) p.push([t.o + (i + 1) * t.d, t.y + i * t.r], [t.o + (i + 1) * t.d, t.y + (i + 1) * t.r]);
    // 위층 밑으로 들어간 줄은 어둡다
    const g = sweep(
      p,
      (k) => {
        const r = floor(k / 2) / t.n,
          l = 1.25 - max(0, r - 0.62) * dark;
        return new THREE.Color(l, l, l * 1.04);
      },
      (k) => (k % 2 ? [floor(k / 2) + 0.52, floor(k / 2) + 0.98] : [floor(k / 2) + 0.02, floor(k / 2) + 0.48]),
    );
    add(g, seat);
  };
  stairs(T1, 1.7);
  stairs(T2, 1.6);
  stairs(T3, 0.8);
  const [o1, y1] = end(T1),
    [o2, y2] = end(T2),
    [o3, y3] = end(T3);
  // 앞벽, 난간, 층과 층 사이 벽
  add(
    sweep(
      [
        [T1.o, -0.05],
        [T1.o, T1.y + 0.12],
        [T1.o + 0.16, T1.y + 0.12],
        [T1.o + 0.16, T1.y - 0.1],
      ],
      (k) => ['#0e1420', '#8d98a8', '#0e1420'][k],
    ),
  );
  for (const [t, b] of [
    [T2, y1 + 2.9],
    [T3, y2 + 2.0],
  ])
    add(
      sweep(
        [
          [t.o + 4, b - 0.5],
          [t.o, b],
          [t.o, t.y + 0.35],
          [t.o + 0.2, t.y + 0.35],
          [t.o + 0.2, t.y - 0.1],
        ],
        (k) => ['#0a0d14', '#141b28', '#7f8a9a', '#141b28'][k],
      ),
    );
  add(
    sweep(
      [
        [o3, y3],
        [o3, y3 + 1.1],
        [o3 + 0.3, y3 + 1.1],
        [o3 + 0.3, ROOF.y + 1],
      ],
      (k) => ['#1b2331', '#6b7585', '#0a0e16'][k],
    ),
  );
  // 불 켜진 관람실 유리창
  const winT = tx(
    cvs(2048, 128, (g, w, h) => {
      g.fillStyle = '#05070b';
      g.fillRect(0, 0, w, h);
      let r = 5;
      const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 16; i++) {
        const x = i * 128,
          q = g.createLinearGradient(0, 8, 0, 120),
          k = 0.55 + R() * 0.45,
          warm = R() < 0.75;
        q.addColorStop(0, warm ? `rgba(255,226,176,${k})` : `rgba(190,215,255,${k})`);
        q.addColorStop(0.5, warm ? `rgba(190,130,74,${k})` : `rgba(84,112,160,${k})`);
        q.addColorStop(1, 'rgba(30,22,20,1)');
        g.fillStyle = q;
        g.fillRect(x + 3, 8, 122, 112);
        g.fillStyle = 'rgba(255,250,235,.95)';
        for (let j = 0; j < 4; j++) g.fillRect(x + 14 + j * 28, 13, 14, 3);
        g.fillStyle = 'rgba(14,12,18,.9)';
        for (let j = 0; j < 5; j++) {
          const px = x + 12 + R() * 104,
            ph = 40 + R() * 12;
          g.beginPath();
          g.arc(px, 120 - ph, 6, 0, 7);
          g.fill();
          g.beginPath();
          g.roundRect(px - 10, 126 - ph, 20, ph, 8);
          g.fill();
        }
        g.fillStyle = '#10151e';
        g.fillRect(x + 62, 8, 3, 112);
      }
    }),
    { rep: 1 },
  );
  const winM = new THREE.MeshStandardMaterial({
    color: '#05070a',
    roughness: 0.12,
    emissive: '#fff',
    emissiveMap: winT,
    emissiveIntensity: 0.85,
    envMapIntensity: 0.7,
  });
  const glass = (o, a, b, n) => {
    const g = sweep(
        [
          [o, a],
          [o, b],
        ],
        '#fff',
        () => [0, 1],
      ),
      u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setX(i, (u.getX(i) / LEN) * n);
    add(g, winM);
  };
  glass(o1 - 0.05, y1 + 0.05, y1 + 3.1, 6);
  glass(o2 - 0.05, y2 + 0.05, y2 + 2.4, 7);
  // 출입문
  {
    const p = pack(),
      lit = pack();
    for (const [T, r] of [
      [T1, 6],
      [T2, 5],
    ])
      for (const s of GATES) {
        const o = T.o + r * T.d,
          [x, z] = spot(s, o),
          [x2, z2] = spot(s, o + 1),
          a = Math.atan2(x - x2, z - z2),
          y = T.y + r * T.r;
        const c = cos(a),
          n = sin(a);
        p.box(x - n * 0.95, y + 0.75, z - c * 0.95, 2.6, 2.3, 1.7, '#1a2231', a);
        p.box(x - n * 0.02, y + 1.95, z - c * 0.02, 2.75, 0.14, 0.3, '#7b8798', a);
        lit.box(x - n * 0.09, y + 0.72, z - c * 0.09, 1.5, 1.75, 0.04, '#1c2333', a);
        lit.box(x - n * 0.06, y + 1.5, z - c * 0.06, 1.3, 0.07, 0.04, '#ffe2b0', a);
        lit.box(x - n * 0.05, y + 1.8, z - c * 0.05, 0.9, 0.16, 0.04, '#1f9d63', a);
      }
    add(p.geo());
    add(lit.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }));
  }
  // ── 지붕: 흰 막과 철골 ──
  add(
    sweep(
      [
        [ROOF.o, ROOF.y + 1.2],
        [ROOF.i + 7, ROOF.y + 0.4],
        [ROOF.i, ROOF.y],
        [ROOF.i, ROOF.y + 1.5],
        [ROOF.o, ROOF.y + 4],
      ],
      (k) => ['#6a5878', '#93799f', '#dfe6ee', '#1b222d'][k],
    ),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.9, emissive: '#0e1522' }),
  );
  {
    const p = pack(),
      n = round(LEN / (low ? 13 : 8.5));
    for (let i = 0; i < n; i++) {
      const s = (i / n) * LEN,
        P = (o, y) => {
          const [x, z] = spot(s, o);
          return V(x, y, z);
        },
        K = 6,
        lo = (k) => P(ROOF.i + 0.4 + ((ROOF.o - ROOF.i - 1) * k) / K, ROOF.y - 0.6 - sin((k / K) * PI * 0.75) * 1.7),
        hi = (k) => P(ROOF.i + 0.4 + ((ROOF.o - ROOF.i - 1) * (k + 0.5)) / K, ROOF.y + 0.05 + (k / K) * 0.7);
      for (let k = 0; k < K; k++) {
        p.bar(lo(k), lo(k + 1), 0.13, '#8896a8');
        p.bar(lo(k), hi(k), 0.07, '#6d7a8c');
        p.bar(hi(k), lo(k + 1), 0.07, '#6d7a8c');
      }
      p.bar(P(o3 + 0.1, y3), P(o3 + 0.1, ROOF.y), 0.2, '#77859a');
    }
    // 지붕 끝을 도는 점검로와 조명 틀
    for (let i = 0; i < PATH.length - 1; i++)
      for (const [o, y] of [
        [ROOF.i + 0.4, ROOF.y - 0.6],
        [ROOF.i + 1.4, ROOF.y - 1.1],
        [ROOF.i + 12, ROOF.y - 2.2],
      ]) {
        const a = at(PATH[i], o),
          b = at(PATH[i + 1], o);
        p.bar(V(a[0], y, a[1]), V(b[0], y, b[1]), 0.1, '#7c8a9e');
      }
    add(p.geo(), steel);
  }
  // ── 조명 ── 지붕 끝 투광등 묶음과 번짐
  {
    const n = round(LEN / 6.4),
      P = [],
      G = [],
      o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n) * LEN,
        [x, z] = spot(s, ROOF.i - 0.1);
      G.push(x, ROOF.y - 0.5, z);
      for (const e of [-1.35, -0.45, 0.45, 1.35])
        for (const h of [0, 1]) {
          const [a, b] = spot(s + e, ROOF.i - 0.15);
          P.push([a, ROOF.y - 0.15 - h * 0.72, b]);
        }
    }
    const m = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.31, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(7.2, 7.6, 8.2), fog: false }),
      P.length,
    );
    P.forEach(([x, y, z], i) => {
      o.position.set(x, y, z);
      o.lookAt(x * 0.15, 0, z * 0.15);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.frustumCulled = false;
    scene.add(m);
    const gg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(G, 3));
    const gl = new THREE.Points(
      gg,
      new THREE.PointsMaterial({
        size: 13,
        map: tx(
          cvs(256, 256, (g) => {
            const q = g.createRadialGradient(128, 128, 0, 128, 128, 128);
            q.addColorStop(0, 'rgba(235,243,255,.80)');
            q.addColorStop(0.07, 'rgba(205,224,255,.34)');
            q.addColorStop(0.22, 'rgba(160,192,255,.10)');
            q.addColorStop(0.55, 'rgba(130,165,240,.03)');
            q.addColorStop(1, 'rgba(120,160,255,0)');
            g.fillStyle = q;
            g.fillRect(0, 0, 256, 256);
            // 옆으로 퍼지는 가는 빛줄기
            g.globalCompositeOperation = 'lighter';
            const l = g.createLinearGradient(0, 0, 256, 0);
            l.addColorStop(0, 'rgba(150,190,255,0)');
            l.addColorStop(0.5, 'rgba(200,222,255,.28)');
            l.addColorStop(1, 'rgba(150,190,255,0)');
            g.fillStyle = l;
            g.fillRect(0, 126, 256, 4);
          }),
        ),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    gl.frustumCulled = false;
    gl.renderOrder = 8;
    scene.add(gl);
    // 옅은 안개 속 빛기둥
    if (!low) {
      const v = [],
        u = [];
      for (let i = 0; i < 10; i++) {
        const s = ((i + 0.5) / 10) * LEN,
          [x, z] = spot(s, ROOF.i),
          tx_ = x * 0.25,
          tz = z * 0.2,
          a = V(x, ROOF.y - 0.6, z),
          b = V(tx_, 2, tz),
          sd = b.clone().sub(a).cross(V(0, 1, 0)).normalize();
        const q = (p, k, uu, vv) => (v.push(p.x + sd.x * k, p.y, p.z + sd.z * k), u.push(uu, vv));
        q(a, -1.6, 0, 1), q(a, 1.6, 1, 1), q(b, 11, 1, 0), q(a, -1.6, 0, 1), q(b, 11, 1, 0), q(b, -11, 0, 0);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: { time: U.time },
          vertexShader:
            'varying vec2 u;varying float d;void main(){u=uv;vec4 m=modelViewMatrix*vec4(position,1.);d=-m.z;gl_Position=projectionMatrix*m;}',
          fragmentShader:
            'varying vec2 u;varying float d;void main(){float x=abs(u.x-.5)*2.;float a=pow(1.-x,2.2)*smoothstep(0.,.55,u.y)*(.35+.65*u.y);gl_FragColor=vec4(vec3(.55,.70,1.)*a*.040*smoothstep(4.,26.,d),1.);}',
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 7;
      scene.add(m);
    }
  }
  // ── 하늘 ──
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(300, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { day: U.day },
        vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          `uniform float day;varying vec3 p;float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5);}float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){vec3 d=normalize(p);float y=max(d.y,0.);vec3 c=mix(vec3(.050,.075,.150),vec3(.008,.015,.045),smoothstep(0.,.75,y));vec2 q=d.xz/(d.y+.35);
    float cl=n(q*2.3)*.55+n(q*5.1+3.)*.3+n(q*11.)*.15;c+=vec3(.050,.062,.105)*smoothstep(.48,.85,cl)*(1.-.5*y);
    vec2 g=q*70.,i=floor(g);float s=step(.988,h(i)),r=length(fract(g)-.5);c+=s*vec3(.8,.9,1.)*smoothstep(.24,.0,r)*h(i+3.)*smoothstep(.15,.5,y)*(1.-smoothstep(.5,.75,cl));
    float m=dot(d,normalize(vec3(-.42,.72,-.55)));c+=vec3(.95,.93,.82)*smoothstep(.99955,.99968,m)*.9+vec3(.10,.12,.17)*pow(max(m,0.),260.);
    vec3 sky=mix(vec3(.74,.89,1.),vec3(.13,.36,.74),smoothstep(.08,.85,y));
    sky=mix(sky,vec3(1.35,1.37,1.40),smoothstep(.46,.75,cl));
    c=mix(c,sky,day);gl_FragColor=vec4(c,1.);` +
          TAIL +
          '}',
      }),
    ),
  );
  // ── 광고 전광판 ── 여덟 장면을 한 장에 그려 두고 셰이더가 넘긴다. 상표는 모두 지어낸 것
  const ADS = [
      { t: 'READ IT. SHOOT IT.', b: ['#0a1430', '#123a8c'], f: '#ffffff', a: '#4fd1ff' },
      { t: 'Wordberry', s: 'fresh words daily', b: ['#3a0f3e', '#7a1f63'], f: '#ffe9f6', a: '#ff8fc7', m: 'berry' },
      { t: 'EVERY WORD COUNTS', b: ['#06281f', '#0b5b43'], f: '#eafff5', a: '#59f0b2' },
      { t: 'KOMETO', s: 'boots that fly', b: ['#101114', '#23262d'], f: '#ffffff', a: '#ffb02e', m: 'comet' },
      { t: 'ONE TEAM, ONE GOAL', b: ['#2a0a12', '#a3172f'], f: '#ffffff', a: '#ffc2a8' },
      { t: 'Pipola', s: 'sunny juice', b: ['#d98200', '#f2ae1c'], f: '#3a2200', a: '#ffffff', m: 'sun' },
      { t: 'NEVER GIVE UP', b: ['#140d38', '#4326a8'], f: '#ffffff', a: '#b69bff' },
      { t: 'FAIR PLAY', s: 'win together', b: ['#04343a', '#0a7d7a'], f: '#ffffff', a: '#a8ffdf', m: 'leaf' },
    ],
    AW = low ? 1024 : 2048,
    AH = AW / 2;
  const adT = tx(
    cvs(AW, AH, (g, w, h) => {
      const H = h / 8;
      ADS.forEach((a, i) => {
        const y = i * H;
        g.save();
        g.beginPath();
        g.rect(0, y, w, H);
        g.clip();
        const q = g.createLinearGradient(0, 0, w, 0);
        q.addColorStop(0, a.b[0]);
        q.addColorStop(0.5, a.b[1]);
        q.addColorStop(1, a.b[0]);
        g.fillStyle = q;
        g.fillRect(0, y, w, H);
        // 같은 장면이 8m 마다 두 번
        for (const cx of [w * 0.25, w * 0.75]) {
          const big = a.s ? 0.6 : 0.46;
          g.font = `${a.s ? 700 : 600} ${H * big}px ${FONT}`;
          if ('letterSpacing' in g) g.letterSpacing = (a.s ? 0.01 : 0.14) * H + 'px';
          g.textBaseline = 'middle';
          g.textAlign = 'left';
          const tw = min(g.measureText(a.t).width, w * 0.4);
          let sw = 0;
          const sf = `500 ${H * 0.25}px ${FONT}`;
          if (a.s) {
            const k = g.font;
            g.font = sf;
            if ('letterSpacing' in g) g.letterSpacing = 0.03 * H + 'px';
            sw = g.measureText(a.s).width + H * 0.5;
            g.font = k;
            if ('letterSpacing' in g) g.letterSpacing = 0.01 * H + 'px';
          }
          const mw = a.m ? H * 0.85 : 0;
          let x = cx - (tw + sw + mw) / 2;
          const my = y + H / 2;
          if (a.m) {
            g.save();
            g.translate(x + H * 0.32, my);
            g.fillStyle = g.strokeStyle = a.a;
            const r = H * 0.27;
            g.beginPath();
            if (a.m === 'berry') for (const [p, q2] of [[-0.45, -0.3], [0.45, -0.3], [0, 0.45]]) (g.moveTo(p * r + r * 0.5, q2 * r), g.arc(p * r, q2 * r, r * 0.5, 0, 7));
            else if (a.m === 'comet') {
              g.arc(r * 0.4, -r * 0.3, r * 0.5, 0, 7);
              g.moveTo(r * 0.1, -r * 0.75);
              g.lineTo(-r * 1.2, r * 0.95);
              g.lineTo(r * 0.75, r * 0.1);
            } else if (a.m === 'sun') {
              g.arc(0, 0, r * 0.55, 0, 7);
              for (let k = 0; k < 8; k++) {
                const e = (k * PI) / 4;
                g.moveTo(cos(e - 0.14) * r * 0.75, sin(e - 0.14) * r * 0.75);
                g.lineTo(cos(e) * r * 1.15, sin(e) * r * 1.15);
                g.lineTo(cos(e + 0.14) * r * 0.75, sin(e + 0.14) * r * 0.75);
              }
            } else {
              g.moveTo(-r, r * 0.8);
              g.quadraticCurveTo(-r, -r, r, -r);
              g.quadraticCurveTo(r, r * 0.9, -r, r * 0.8);
            }
            g.fill();
            g.restore();
            x += mw;
          }
          g.fillStyle = a.f;
          g.fillText(a.t, x, my + H * 0.03, w * 0.4);
          if (a.s) {
            g.font = sf;
            if ('letterSpacing' in g) g.letterSpacing = 0.03 * H + 'px';
            g.globalAlpha = 0.85;
            g.fillStyle = a.a;
            g.fillRect(x + tw + H * 0.24, my - H * 0.2, H * 0.02, H * 0.4);
            g.fillText(a.s, x + tw + H * 0.42, my + H * 0.03);
            g.globalAlpha = 1;
          } else {
            // 문구 양옆의 가는 겹화살
            g.strokeStyle = a.a;
            g.lineWidth = H * 0.045;
            for (const e of [-1, 1])
              for (let k = 0; k < 3; k++) {
                g.globalAlpha = 0.9 - k * 0.3;
                const X = cx + e * (tw / 2 + H * (0.55 + k * 0.26));
                g.beginPath();
                g.moveTo(X - e * H * 0.1, my - H * 0.17);
                g.lineTo(X + e * H * 0.06, my);
                g.lineTo(X - e * H * 0.1, my + H * 0.17);
                g.stroke();
              }
            g.globalAlpha = 1;
          }
        }
        g.restore();
      });
    }),
    { rep: 1, an: 16 },
  );
  const LEDS = ADS.map((a) => C(a.b[1])),
    AD = { t: { value: adT }, ra: { value: 0 }, rb: { value: 0 }, mx: { value: 0 }, time: U.time, joy: U.joy };
  const adM = new THREE.ShaderMaterial({
    uniforms: AD,
    side: THREE.DoubleSide,
    vertexShader:
      'varying vec2 u;varying float d;void main(){u=uv;vec4 m=modelViewMatrix*vec4(position,1.);d=-m.z;gl_Position=projectionMatrix*m;}',
    // u.x 는 미터. 16m 에 한 장
    fragmentShader:
      `uniform sampler2D t;uniform float ra,rb,mx,time,joy;varying vec2 u;varying float d;
  vec3 row(float r,vec2 p,vec2 gx,vec2 gy){return textureGrad(t,vec2(p.x,1.-(r+1.-clamp(p.y,.03,.97))/8.),gx,gy).rgb;}
  void main(){vec2 p=vec2(u.x/16.+time*.012,u.y),gx=dFdx(p)*vec2(1.,.125),gy=dFdy(p)*vec2(1.,.125);
  float e=fract(u.x/8.)*.35+u.y*.12,w=smoothstep(e,e+.10,mx*1.6);vec3 c=mix(row(ra,p,gx,gy),row(rb,p,gx,gy),w);
  c+=c*.9*exp(-pow((mx*1.6-e-.05)*16.,2.))*step(.001,mx)*step(mx,.999)+.0;
  float sw=fract(u.x/22.-time*.16+u.y*.05);c*=1.+.32*smoothstep(.10,.0,abs(sw-.5));
  vec2 g=fract(vec2(u.x,u.y)*vec2(48.,48.))-.5;float k=1.-smoothstep(3.,9.,d);c*=mix(1.,.45+1.05*smoothstep(.46,.18,length(g)),k);
  gl_FragColor=vec4(gl_FrontFacing?c*1.12:vec3(.02,.025,.035),1.);` +
      TAIL +
      '}',
  });
  const BH = 0.95,
    adG = { v: [], u: [] },
    cas = pack(),
    strip = (x0, z0, x1, z1, u0) => {
      const L = hypot(x1 - x0, z1 - z0),
        y = 0.1;
      // 위로 갈수록 살짝 뒤로 눕는다
      const nx = (z1 - z0) / L,
        nz = -(x1 - x0) / L,
        k = 0.1;
      const A0 = [x0, y, z0],
        B0 = [x1, y, z1],
        B1 = [x1 + nx * k, y + BH, z1 + nz * k],
        A1 = [x0 + nx * k, y + BH, z0 + nz * k];
      adG.v.push(...A0, ...B0, ...B1, ...A0, ...B1, ...A1);
      adG.u.push(u0, 0, u0 + L, 0, u0 + L, 1, u0, 0, u0 + L, 1, u0, 1);
      const a = Math.atan2(-(z1 - z0), x1 - x0),
        cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2;
      cas.box(cx + nx * 0.17, 0.52, cz + nz * 0.17, L + 0.12, 1.12, 0.16, '#0b0e14', a, 0.0);
      cas.box(cx + nx * 0.02, 0.05, cz + nz * 0.02, L + 0.12, 0.1, 0.2, '#161b24', a);
      for (let i = 0; i <= L / 2; i++) {
        const f = (i * 2) / L;
        cas.box(x0 + (x1 - x0) * f + nx * 0.42, 0.3, z0 + (z1 - z0) * f + nz * 0.42, 0.06, 0.6, 0.5, '#222a36', a);
      }
    };
  const bz = F.W + 1.5,
    bx = F.L + 3.0;
  strip(-F.L - 1.6, -bz, F.L + 1.6, -bz, 0);
  strip(F.L + 1.6, bz, -F.L - 1.6, bz, 5);
  strip(-bx, bz - 0.8, -bx, -bz + 0.8, 3);
  strip(bx, -bz + 0.8, bx, bz - 0.8, 9);
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(adG.v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(adG.u, 2));
    add(g, adM);
    const m = add(cas.geo(), steel);
    m.castShadow = true;
  }
  // 층 앞 띠 전광판
  for (const [t, a, b] of [
    [T2, y1 + 2.98, T2.y + 0.1],
    [T3, y2 + 2.12, T3.y + 0.05],
  ]) {
    const g = sweep(
        [
          [t.o - 0.04, a],
          [t.o - 0.04, b],
        ],
        '#fff',
        () => [0, 1],
      ),
      u = g.attributes.uv,
      n = round(LEN / 20);
    for (let i = 0; i < u.count; i++) u.setX(i, (u.getX(i) / LEN) * n * 16);
    add(g, adM);
  }
  // 지붕 끝과 난간의 팀 색 빛 띠
  const RG = { c0: { value: C('#e0202f') }, c1: { value: C('#1f6bff') }, time: U.time, joy: U.joy },
    ringM = new THREE.ShaderMaterial({
      uniforms: RG,
      side: THREE.DoubleSide,
      vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        `uniform vec3 c0,c1;uniform float time,joy;varying vec2 u;varying vec3 w;void main(){vec3 c=mix(c0,c1,smoothstep(-6.,6.,w.x));float a=u.x/${LEN.toFixed(3)};float r=.55+.45*sin(a*150.8-time*(1.2+joy*3.));c=mix(c,vec3(1.),.12+.25*pow(r,8.));gl_FragColor=vec4(c*(.7+1.1*r*(.4+joy)),1.);` +
        TAIL +
        '}',
    });
  add(
    sweep(
      [
        [ROOF.i - 0.05, ROOF.y + 0.35],
        [ROOF.i - 0.05, ROOF.y + 1.0],
      ],
      '#fff',
    ),
    ringM,
  );
  add(
    sweep(
      [
        [T1.o - 0.02, T1.y - 0.02],
        [T1.o - 0.02, T1.y + 0.06],
      ],
      '#fff',
    ),
    ringM,
  );
  // ── 대형 전광판 두 개 ── 지붕에 매단다
  const bs = cvs(1024, 512, () => {}),
    bt = tx(bs);
  A.big = (o) => {
    const g = bs.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    g.fillStyle = '#070b14';
    g.fillRect(0, 0, 1024, 512);
    const side = (x0, x1, x2, x3, c) => {
      const q = g.createLinearGradient(x0, 0, x2, 0);
      q.addColorStop(0, c);
      q.addColorStop(1, c + '30');
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(x0, 0);
      g.lineTo(x1, 0);
      g.lineTo(x2, 512);
      g.lineTo(x3, 512);
      g.fill();
    };
    RG.c0.value.set(o.c0 || '#c8132c');
    RG.c1.value.set(o.c1 || '#1f6bff');
    side(0, 420, 300, 0, '#' + RG.c0.value.getHexString());
    side(1024, 724, 604, 1024, '#' + RG.c1.value.getHexString());
    g.fillStyle = 'rgba(255,255,255,.045)';
    for (let i = 0; i < 512; i += 6) g.fillRect(0, i, 1024, 2);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,.45)';
    g.shadowBlur = 18;
    if (o.t) {
      g.font = `italic 700 230px ${FONT}`;
      g.fillText(o.t, 512, 262, 940);
    } else {
      g.font = `600 78px ${FONT}`;
      if ('letterSpacing' in g) g.letterSpacing = '6px';
      g.fillText(o.a, 210, 96, 360);
      g.fillText(o.b, 814, 96, 360);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
      g.font = `700 270px ${FONT}`;
      g.fillText(o.s, 512, 300, 860);
      g.font = `500 34px ${FONT}`;
      if ('letterSpacing' in g) g.letterSpacing = '8px';
      g.globalAlpha = 0.75;
      g.fillText('READ & SHOOT STADIUM', 512, 468, 700);
      g.globalAlpha = 1;
    }
    g.shadowBlur = 0;
    bt.needsUpdate = true;
  };
  A.big({ a: 'HOME', b: 'AWAY', s: '0 - 0' });
  {
    const p = pack(),
      m = new THREE.MeshBasicMaterial({ map: bt, color: new THREE.Color(1.3, 1.3, 1.3), fog: false });
    for (const s of [-1, 1]) {
      const k = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), m);
      k.position.set(s * (F.L + 11), 26.2, -(F.W + 9.5));
      k.lookAt(0, 4, 6);
      scene.add(k);
      k.updateMatrix();
      p.add(new THREE.BoxGeometry(18.8, 9.8, 0.9).translate(0, 0, -0.55), '#10151e', k.matrix);
      p.add(new THREE.BoxGeometry(19, 0.18, 0.3).translate(0, -4.95, 0.05), '#aeb9c8', k.matrix);
      p.add(new THREE.BoxGeometry(19, 0.18, 0.3).translate(0, 4.95, 0.05), '#aeb9c8', k.matrix);
      for (const e of [-7, 7]) {
        const a = V(e, 4.9, -0.6).applyMatrix4(k.matrix);
        p.bar(a, V(a.x * 1.03, ROOF.y, a.z * 1.03), 0.16, '#77859a');
      }
    }
    add(p.geo(), steel);
  }
  // ── 벤치와 선수 통로 ──
  {
    const p = pack(),
      gls = pack(),
      ZB = -(F.W + 4.2);
    for (const s of [-1, 1]) {
      const X = s * 12.5;
      // 뒤에서 앞으로 굽은 투명 지붕
      const dome = (k, e) => {
        const a = PI * (1.02 - k * 0.05);
        return [X + e * 4.3, 0.62 + sin(a) * 1.55, ZB + 0.2 + cos(a) * 1.55];
      };
      const dv = [];
      for (let k = 0; k < 12; k++) dv.push(...dome(k, -1), ...dome(k, 1), ...dome(k + 1, 1), ...dome(k, -1), ...dome(k + 1, 1), ...dome(k + 1, -1));
      const dg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dv, 3));
      dg.computeVertexNormals();
      gls.add(dg, '#9cc4ea');
      for (let i = 0; i < 6; i++) {
        const x = X - 4.3 + i * 1.72;
        for (let k = 0; k < 6; k++) {
          const a0 = PI * (1.02 - k * 0.1),
            a1 = PI * (0.92 - k * 0.1);
          p.bar(V(x, 0.62 + sin(a0) * 1.57, ZB + 0.2 + cos(a0) * 1.57), V(x, 0.62 + sin(a1) * 1.57, ZB + 0.2 + cos(a1) * 1.57), 0.035, '#d5dde6', 8);
        }
        p.bar(V(x, 0, ZB - 1.37), V(x, 0.65, ZB - 1.37), 0.035, '#d5dde6');
      }
      p.box(X, 0.05, ZB, 8.8, 0.1, 2.6, '#1d2531');
      for (let i = 0; i < 9; i++) {
        const x = X - 3.6 + i * 0.9,
          col = s < 0 ? '#a3142a' : '#173d8d';
        p.box(x, 0.5, ZB - 0.55, 0.62, 0.14, 0.6, col);
        p.box(x, 0.98, ZB - 0.9, 0.62, 0.95, 0.13, col, 0, -0.16);
        p.box(x, 1.5, ZB - 0.99, 0.4, 0.24, 0.12, '#e8edf3', 0, -0.16);
        p.box(x, 0.24, ZB - 0.6, 0.12, 0.42, 0.12, '#3a4452');
      }
    }
    // 골대 양옆과 터치라인의 방송 카메라. 기존 벤치와 한 번에 그린다.
    for (const side of [-1, 1]) {
      for (const end of [-1, 0, 1]) {
        const x = end ? end * (F.L + 3.95) : side * 25,
          z = end ? side * 7.1 : -(F.W + 2.8),
          yaw = Math.atan2(-x, -z), lens = '#162743';
        for (let leg = 0; leg < 3; leg++) {
          const a = leg * PI * 2 / 3;
          p.bar(V(x + sin(a) * .56, .02, z + cos(a) * .56), V(x, 1.48, z), .038, '#3e454e');
        }
        p.box(x, 1.68, z, .48, .44, .78, '#343942', yaw);
        p.box(x + sin(yaw)*.45, 1.68, z + cos(yaw)*.45, .38, .35, .17, '#121a24', yaw);
        p.box(x + sin(yaw)*.55, 1.68, z + cos(yaw)*.55, .28, .26, .04, lens, yaw);
        p.box(x, 1.94, z, .16, .09, .13, '#ef3c2a', yaw);
      }
    }
    // 통로: 벽에 난 큰 문과 앞으로 뻗은 아치
    const Z0 = -(F.W + T1.o);
    p.box(0, 1.75, Z0 - 1.4, 7.2, 3.6, 3.0, '#141b28');
    p.box(0, 3.62, Z0 + 0.12, 7.4, 0.22, 0.2, '#c9d3df');
    for (let i = 0; i < 3; i++) {
      const z = Z0 + 0.3 + i * 1.4;
      let q = null;
      for (let k = 0; k <= 10; k++) {
        const a = PI * (k / 10),
          v = V(cos(a) * 2.1, 0.95 + sin(a) * 1.65, z);
        if (q) p.bar(q, v, 0.05, '#dfe6ee', 8);
        else p.bar(V(v.x, 0, z), v, 0.05, '#dfe6ee', 8);
        q = v;
      }
      p.bar(q, V(q.x, 0, z), 0.05, '#dfe6ee', 8);
    }
    gls.add(
      new THREE.CylinderGeometry(1, 1, 3, 20, 1, true, PI / 2, PI).rotateX(PI / 2).scale(2.12, 1.66, 1),
      '#cfe4ff',
      new THREE.Matrix4().makeTranslation(0, 0.95, Z0 + 1.7),
    );
    const o = add(p.geo(), steel);
    o.castShadow = true;
    add(
      gls.geo(),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.26,
        roughness: 0.06,
        envMapIntensity: 1.6,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const port = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 3.0),
      new THREE.MeshBasicMaterial({
        map: tx(
          cvs(1024, 512, (g) => {
            g.fillStyle = '#0a101b';
            g.fillRect(0, 0, 1024, 512);
            // 안으로 이어지는 복도: 네모를 겹쳐 깊이를 낸다
            const cx = 512,
              cy = 300;
            for (let i = 0; i < 26; i++) {
              const k = Math.pow(0.88, i),
                w = 270 * k,
                h = 300 * k,
                l = 0.25 + 0.75 * (1 - k),
                lit = i % 3 === 0;
              g.fillStyle = `rgb(${(26 + 60 * l) | 0},${(40 + 72 * l) | 0},${(70 + 92 * l) | 0})`;
              g.fillRect(cx - w, cy - h * 0.86, w * 2, h * 1.6);
              if (lit) {
                g.strokeStyle = `rgba(190,226,255,${0.35 + 0.6 * l})`;
                g.lineWidth = 7 * k + 1;
                g.strokeRect(cx - w + 8 * k, cy - h * 0.86 + 8 * k, w * 2 - 16 * k, h * 1.8);
              }
              g.fillStyle = `rgba(20,96,72,${0.5 + 0.4 * l})`;
              g.fillRect(cx - w * 0.92, cy + h * 0.6, w * 1.84, h * 0.2);
            }
            const r = g.createRadialGradient(cx, cy, 4, cx, cy, 190);
            r.addColorStop(0, 'rgba(255,246,226,.95)');
            r.addColorStop(0.25, 'rgba(255,232,196,.35)');
            r.addColorStop(1, 'rgba(255,226,180,0)');
            g.fillStyle = r;
            g.fillRect(242, 40, 540, 472);
            g.fillStyle = '#dfe9f7';
            g.font = `600 46px ${FONT}`;
            g.textAlign = 'center';
            for (const [x, a, b] of [
              [121, 'PLAY', 'FAIR'],
              [903, 'HAVE', 'FUN'],
            ]) {
              g.fillText(a, x, 270);
              g.fillText(b, x, 322);
              g.fillRect(x - 24, 346, 48, 4);
            }
          }),
        ),
      }),
    );
    port.position.set(0, 1.6, Z0 + 0.12);
    scene.add(port);
  }
  // ── 골대 ──
  const NC = 0.115;
  const netM = new THREE.MeshStandardMaterial({
    color: '#f4f7fb',
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    roughness: 0.9,
    emissive: '#8b9db3',
    emissiveIntensity: 0.3,
  });
  // 그물코: 칸을 세지 않고 줄이 덮는 넓이를 계산해 멀어도 어른거리지 않는다
  netM.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 vN;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvN=uv;');
    s.fragmentShader =
      'varying vec2 vN;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `{vec2 q=vN/${NC.toFixed(4)},w=max(vec2(length(vec2(dFdx(q.x),dFdy(q.x))),length(vec2(dFdx(q.y),dFdy(q.y)))),1e-4);const float h=.052;
   vec2 e=q-.5*w,g=q+.5*w;vec2 I0=floor(e+h)*2.*h+clamp(mod(e+h,1.),0.,2.*h),I1=floor(g+h)*2.*h+clamp(mod(g+h,1.),0.,2.*h);vec2 c=clamp((I1-I0)/w,0.,1.);
   float a=1.-(1.-c.x)*(1.-c.y);if(a<.004)discard;diffuseColor.a*=a;}`,
      );
  };
  const D = 2.15,
    a_ = 7,
    b_ = 26,
    J_ = 10,
    I_ = a_ * 2 + b_;
  A.goals = [-1, 1].map((s) => {
    const g = new THREE.Group(),
      r = 0.075,
      post = pack(),
      st = pack(),
      W = F.GW,
      H = F.GH;
    for (const e of [-1, 1]) {
      post.bar(V(0, 0, e * (W + r)), V(0, H + r * 2, e * (W + r)), r, '#ffffff', 20);
      post.add(new THREE.SphereGeometry(r, 16, 10), '#ffffff', new THREE.Matrix4().makeTranslation(0, H + r * 2, e * (W + r)));
      // 뒤 기둥과 당김줄
      st.bar(V(D + 0.55, 0, e * (W + 0.35)), V(D + 0.55, H + 0.35, e * (W + 0.35)), 0.045, '#c3ccd6', 10);
      st.bar(V(D + 0.55, H + 0.3, e * (W + 0.35)), V(D, H + 0.02, e * W), 0.009, '#e8edf2', 4);
      st.bar(V(0, 0.03, e * W), V(D, 0.03, e * W), 0.03, '#d7dee6', 8);
    }
    st.bar(V(D, 0.03, -W), V(D, 0.03, W), 0.03, '#d7dee6', 8);
    post.bar(V(0, H + r, -W - r), V(0, H + r, W + r), r, '#ffffff', 20);
    const pm = new THREE.Mesh(
        post.geo(),
        new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 0.9 }),
      ),
      sm = new THREE.Mesh(st.geo(), steel);
    pm.castShadow = sm.castShadow = true;
    g.add(pm, sm);
    // 그물: 옆·뒤를 두르는 한 장(i 바깥 둘레, j 높이)과 지붕. 가장자리는 같은 매듭을 나눠 쓴다
    const P = [],
      pin = [],
      id = [],
      top = [];
    const wall = (i) => (i <= a_ ? [(i / a_) * D, -W] : i <= a_ + b_ ? [D, -W + ((i - a_) / b_) * 2 * W] : [(1 - (i - a_ - b_) / a_) * D, W]);
    const put = (x, y, z, k) => (P.push(x, y, z), pin.push(k ? 1 : 0), pin.length - 1);
    for (let i = 0; i <= I_; i++) {
      const [x, z] = wall(i);
      id[i] = [];
      for (let j = 0; j <= J_; j++) id[i][j] = put(x, (j / J_) * H, z, !i || i === I_ || !j || (j === J_ && (i === a_ || i === a_ + b_)));
    }
    for (let k = 0; k <= a_; k++) {
      top[k] = [];
      for (let m = 0; m <= b_; m++)
        top[k][m] =
          m === 0 ? id[k][J_] : m === b_ ? id[I_ - k][J_] : k === a_ ? id[a_ + m][J_] : put((k / a_) * D, H, -W + (m / b_) * 2 * W, !k);
    }
    const E = [],
      link = (p, q, k = 1.012) => {
        const d = hypot(P[p * 3] - P[q * 3], P[p * 3 + 1] - P[q * 3 + 1], P[p * 3 + 2] - P[q * 3 + 2]);
        if (!(pin[p] && pin[q])) E.push(p, q, d * k);
      };
    for (let i = 0; i <= I_; i++)
      for (let j = 0; j <= J_; j++) {
        if (i < I_) link(id[i][j], id[i + 1][j]);
        if (j < J_) link(id[i][j], id[i][j + 1], 1.025);
      }
    for (let k = 0; k <= a_; k++)
      for (let m = 0; m <= b_; m++) {
        if (k < a_ && m && m < b_) link(top[k][m], top[k + 1][m], 1.02);
        if (m < b_ && k && k < a_) link(top[k][m], top[k][m + 1], 1.02);
      }
    // 그릴 꼭짓점 → 매듭
    const map = [],
      uv = [],
      ix = [],
      grid = (A2, n, m, f) => {
        const o = map.length;
        for (let i = 0; i <= n; i++)
          for (let j = 0; j <= m; j++) {
            map.push(A2[i][j]);
            uv.push(...f(i, j));
          }
        for (let i = 0; i < n; i++)
          for (let j = 0; j < m; j++) {
            const q = o + i * (m + 1) + j;
            ix.push(q, q + m + 1, q + m + 2, q, q + m + 2, q + 1);
          }
      },
      ln = (i) => (i <= a_ ? (i / a_) * D : i <= a_ + b_ ? D + ((i - a_) / b_) * 2 * W : D + 2 * W + ((i - a_ - b_) / a_) * D);
    grid(id, I_, J_, (i, j) => [ln(i), (j / J_) * H]);
    grid(top, a_, b_, (k, m) => [D + (m / b_) * 2 * W, (k / a_) * D]);
    const geo = new THREE.BufferGeometry(),
      pa = new THREE.BufferAttribute(new Float32Array(map.length * 3), 3);
    pa.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pa);
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(ix);
    const net = new THREE.Mesh(geo, netM);
    net.renderOrder = 2;
    net.frustumCulled = false;
    g.add(net);
    g.position.x = s * F.L;
    if (s < 0) g.rotation.y = PI;
    scene.add(g);
    const N = pin.length,
      p = Float32Array.from(P),
      o = Float32Array.from(P),
      inv = Float32Array.from(pin, (x) => (x ? 0 : 1));
    // ball: 골대 안 좌표의 공 {x,y,z,r}. 매듭을 밖으로 민다
    const tick = (h, ball, wind = 0) => {
      const dp = Math.pow(0.12, h);
      for (let i = 0; i < N; i++) {
        if (!inv[i]) continue;
        const k = i * 3;
        for (let q = 0; q < 3; q++) {
          const v = (p[k + q] - o[k + q]) * dp;
          o[k + q] = p[k + q];
          p[k + q] += v;
        }
        p[k + 1] -= 5.5 * h * h;
        p[k] += wind * h * h * sin(P[k + 2] * 1.7 + P[k + 1]);
      }
      for (let n = 0; n < 7; n++) {
        for (let e = 0; e < E.length; e += 3) {
          const i = E[e] * 3,
            j = E[e + 1] * 3,
            wi = inv[E[e]],
            wj = inv[E[e + 1]],
            x = p[j] - p[i],
            y = p[j + 1] - p[i + 1],
            z = p[j + 2] - p[i + 2],
            d = Math.sqrt(x * x + y * y + z * z) || 1e-6;
          if (d <= E[e + 2]) continue; // 줄은 늘어날 때만 당긴다
          const f = (d - E[e + 2]) / d / (wi + wj);
          p[i] += x * f * wi;
          p[i + 1] += y * f * wi;
          p[i + 2] += z * f * wi;
          p[j] -= x * f * wj;
          p[j + 1] -= y * f * wj;
          p[j + 2] -= z * f * wj;
        }
        if (ball) {
          for (let i = 0; i < N; i++) {
            if (!inv[i]) continue;
            const k = i * 3;
            // 매듭이 원래 있던 면의 바깥쪽
            const back = P[k] > D - 0.01,
              roof = P[k + 1] > H - 0.01,
              sd = P[k + 2];
            const dx = p[k] - ball.x,
              dy = p[k + 1] - ball.y,
              dz = p[k + 2] - ball.z,
              R = ball.r;
            if (back) {
              const l = dy * dy + dz * dz;
              if (l < R * R) p[k] = max(p[k], ball.x + Math.sqrt(R * R - l));
            } else if (roof) {
              const l = dx * dx + dz * dz;
              if (l < R * R) p[k + 1] = max(p[k + 1], ball.y + Math.sqrt(R * R - l));
            } else {
              const l = dx * dx + dy * dy,
                e = sd > 0 ? 1 : -1;
              if (l < R * R) p[k + 2] = e * max(e * p[k + 2], e * ball.z + Math.sqrt(R * R - l));
            }
          }
        }
      }
      for (let i = 0; i < N; i++) if (p[i * 3 + 1] < 0.01) p[i * 3 + 1] = 0.01;
    };
    const show = () => {
      const q = pa.array;
      for (let i = 0; i < map.length; i++) {
        const k = map[i] * 3;
        q[i * 3] = p[k];
        q[i * 3 + 1] = p[k + 1];
        q[i * 3 + 2] = p[k + 2];
      }
      pa.needsUpdate = true;
      geo.computeVertexNormals();
    };
    for (let i = 0; i < 90; i++) tick(1 / 60);
    show();
    // stage.js 가 hit, hy, hz 를 적으면 공이 와 부딪친 것으로 본다
    g.userData = { nets: [net], back: net, hit: 0, hz: 0, hy: 1, s, tick, show, live: 0, seen: 0, vt: 9, acc: 0 };
    return g;
  });
  A.ball = null; // stage 가 공 Object3D 를 넣어 주면 실제 공에 반응한다
  A.stepNet = (dt) => {
    for (const g of A.goals) {
      const u = g.userData;
      if (u.hit > 0.99) {
        u.live = 3.2;
        u.vt = 0;
      }
      if (u.hit > 0.001) u.hit = min(u.hit, 0.989) * exp(-dt * 2.2);
      let b = null;
      if (A.ball) {
        const q = A.ball.position,
          x = u.s * q.x - F.L;
        if (x > 0 && x < D + 0.8 && abs(q.z) < F.GW + 0.4 && q.y < F.GH + 0.5) {
          b = { x, y: q.y, z: u.s * q.z, r: 0.34 };
          if (hypot(x - (u.bx || 0), b.z - (u.bz || 0), b.y - (u.by || 0)) > 0.003) u.live = max(u.live, 1.6);
          u.bx = x;
          u.by = b.y;
          u.bz = b.z;
        }
      }
      if (u.live <= 0) continue;
      u.live -= dt;
      u.acc = min(u.acc + dt, 0.05);
      while (u.acc >= 1 / 60) {
        u.acc -= 1 / 60;
        u.vt += 1 / 60;
        // 맞은 순간: 공이 그물을 밀고 나갔다가 힘이 빠진다
        const k = u.vt < 0.36 ? D - 0.5 + 0.86 * sin(min(1, u.vt / 0.2) * PI * 0.5) - max(0, u.vt - 0.2) * 2.4 : 0,
          v = u.vt < 0.36 && { x: k, y: max(0.25, min(F.GH - 0.3, u.hy)), z: max(-F.GW + 0.4, min(F.GW - 0.4, u.hz * u.s)), r: 0.5 };
        u.tick(1 / 60, v || b);
      }
      u.show();
    }
  };
  // ── 코너 깃발 ──
  {
    const fm = new THREE.MeshStandardMaterial({ color: '#ffce1f', side: THREE.DoubleSide, roughness: 0.7 });
    fm.onBeforeCompile = (s) => {
      s.uniforms.time = U.time;
      s.vertexShader =
        'uniform float time;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `vec3 transformed=position;{float k=transformed.x/.55,w=time*6.5+instanceMatrix[3][0];transformed.z+=(sin(k*5.-w)*.07+sin(k*9.-w*1.7)*.025)*k;transformed.y-=k*k*.07*(1.+.3*sin(w*.4));transformed.x*=.95;}`,
        );
    };
    const f = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.55, 0.38, 12, 3).translate(0.275, 0, 0), fm, 4),
      p = pack(),
      m = new THREE.Matrix4();
    let i = 0;
    for (const s of [-1, 1])
      for (const e of [-1, 1]) {
        p.bar(V(s * F.L, 0, e * F.W), V(s * F.L, 1.62, e * F.W), 0.024, '#f7f7f2', 10);
        p.add(new THREE.SphereGeometry(0.035, 10, 8), '#ffce1f', new THREE.Matrix4().makeTranslation(s * F.L, 1.64, e * F.W));
        f.setMatrixAt(i++, m.makeTranslation(s * F.L + 0.02, 1.4, e * F.W));
      }
    f.castShadow = true;
    f.frustumCulled = false;
    scene.add(f);
    add(p.geo()).castShadow = true;
  }
  let adI = -1;
  A.step = (dt) => {
    const t = U.time.value,
      per = 8,
      k = floor(t / per);
    if (k !== adI) {
      adI = k;
      AD.ra.value = (k + 7) % 8;
      AD.rb.value = k % 8;
    }
    AD.mx.value = min(1, (t % per) / 1.5);
    GR.uLed.value.copy(LEDS[AD.ra.value]).lerp(LEDS[AD.rb.value], AD.mx.value);
    A.stepNet(dt);
  };
  A.ice = (v) => {
    GR.uIce.value = v;
  };
  return A;
}

// 카드섹션 글자(5x7 점)
const PX = {
  A: '01110100011000111111100011000110001',
  C: '01110100011000010000100001000101110',
  E: '11111100001000011110100001000011111',
  F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111',
  I: '11111001000010000100001000010011111',
  L: '10000100001000010000100001000011111',
  M: '10001110111010110001100011000110001',
  N: '10001110011010110011100011000110001',
  O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000',
  R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110',
  T: '11111001000010000100001000010000100',
  W: '10001100011000110001101011101110001',
  Y: '10001100010101000100001000010000100',
  '!': '00100001000010000100001000000000100',
  "'": '00100001000000000000000000000000000',
  ' ': '0'.repeat(35),
};

// ── 관중 ── 우리 선수 모델을 미리 찍어 만든 그림을 만 명 넘게 세운다
export function buildCrowd(R, scene, U, { low = false } = {}) {
  const ids = ['bruno', 'arthur', 'robin', 'luna', 'leo', 'rocky', 'oscar', 'jay', 'mia', 'victor'],
    POSE = [
      ['stand', 0.4],
      ['stand', 1.9],
      ['clap', 0.03],
      ['clap', 0.17],
      ['cheer', 0.02],
      ['cheer', 0.2],
      ['point', 1.2],
      ['sad', 1.1],
    ],
    Q = low ? 1 : 2,
    CW = 96 * Q,
    CH = 128 * Q,
    W = 1024 * Q,
    H = 1024 * Q;
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight('#e8f0ff', '#4a5160', 1.9));
  const d = new THREE.DirectionalLight('#fff', 2.9);
  d.position.set(1.8, 4, 3.4);
  s.add(d);
  const cam = new THREE.OrthographicCamera(-0.92, 0.92, 3.46, 1.0, 0.1, 20);
  cam.position.set(0, 0.6, 8);
  cam.lookAt(0, 0, 0);
  const rt = () =>
      new THREE.WebGLRenderTarget(W, H, {
        samples: 4,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        anisotropy: 4,
        colorSpace: THREE.NoColorSpace,
      }),
    A = rt(),
    B = rt();
  const wh = new THREE.MeshBasicMaterial({ color: '#fff' }),
    bk = new THREE.MeshBasicMaterial({ color: '#000' }),
    tm = R.toneMapping,
    ac = R.autoClear,
    cc = new THREE.Color();
  R.getClearColor(cc);
  const ca = R.getClearAlpha();
  R.setClearColor(0, 0);
  R.toneMapping = THREE.NoToneMapping;
  for (const t of [A, B]) {
    R.setRenderTarget(t);
    R.clear();
  }
  R.autoClear = false;
  // 선수의 피부, 머리, 셔츠가 같은 메시다. 조각 번호로 셔츠만 마스크에 찍어
  // 얼굴과 팔에는 팀 색이 칠해지지 않게 한다. 녹색 채널은 노출된 피부다.
  const fabric = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  fabric.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec4 aux; varying vec2 shirtSkin;\n' +
      s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float part=floor(aux.x*15.9375+.5);
        shirtSkin=vec2(1.-step(.5,abs(part-3.)),1.-step(.5,part));`);
    s.fragmentShader = 'varying vec2 shirtSkin;\n' +
      s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb=vec3(shirtSkin,0.);');
  };
  wh.color.setRGB(1, 0, 0);
  const K = {
    a: '#f4f4f4',
    b: '#dcdcdc',
    t: '#ffffff',
    s: '#2b3444',
    k: '#2b3444',
    num: '#f4f4f400',
    pat: '',
    sp: '',
    bt: '#ddd',
  };
  const shoot = (i, j, m) => {
    const t = m ? B : A;
    // 80장을 채울 때마다 전체 밉맵을 만들지 않고 마지막 장에서 한 번만 만든다.
    t.texture.generateMipmaps = i === ids.length - 1 && j === POSE.length - 1;
    t.viewport.set(i * CW, j * CH, CW, CH);
    t.scissor.set(i * CW, j * CH, CW, CH);
    t.scissorTest = true;
    R.setRenderTarget(t);
    R.render(s, cam);
  };
  // 선수 모델을 쓸 수 없을 때의 단순한 사람
  const plain = (i) => {
    const g = new THREE.Group(),
      M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }),
      kit = M('#f4f4f4'),
      skin = M(['#f0c8a0', '#c98d5e', '#8a5a3a', '#e8b48c'][i % 4]),
      put = (geo, m, x, y, z) => {
        const o = new THREE.Mesh(geo, m);
        o.position.set(x, y, z);
        g.add(o);
        return o;
      };
    put(new THREE.CapsuleGeometry(0.24, 0.6, 6, 14), kit, 0, 1.3, 0);
    put(new THREE.SphereGeometry(0.17, 16, 12), skin, 0, 1.98, 0);
    put(new THREE.SphereGeometry(0.19, 16, 12), M(['#2a1a10', '#111', '#6a4422', '#c89a4a'][(i * 3) % 4]), 0, 2.04, -0.05);
    put(new THREE.CapsuleGeometry(0.2, 0.7, 4, 10), M('#2b3444'), 0, 0.5, 0);
    const arm = [-1, 1].map((e) => {
      const o = new THREE.Group();
      o.position.set(e * 0.28, 1.58, 0);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.5, 4, 8), kit);
      m.position.y = -0.28;
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), skin);
      h.position.y = -0.62;
      o.add(m, h);
      g.add(o);
      return o;
    });
    return { g, kit, pose: (j) => arm.forEach((o, e) => (o.rotation.z = (e ? 1 : -1) * [0.15, 0.25, 1.2, 0.8, 2.8, 2.4, e ? 2.2 : 0.2, 2.6][j])) };
  };
  ids.forEach((id, i) => {
    let p = null;
    try {
      p = makePlayer(id, { kit: K, no: '', low: true });
      const list = POSE.map(([c, t]) => [c, t]);
      s.add(p.root);
      p.root.rotation.y = ((i % 5) - 2) * 0.24;
      const ms = [];
      p.body.traverse((o) => {
        if (o.isMesh) ms.push([o, o.material]);
      });
      list.forEach(([c, t], j) => {
        const a = p.act(c, { hold: true, fade: 0.0001 });
        if (a) {
          a.t = t;
          a.speed = 0;
        }
        p.update(0.05, 0);
        p.update(0.05, 0);
        for (const m of [0, 1]) {
          for (const [o, mt] of ms) o.material = m ? (o === p.mKit ? fabric : bk) : mt;
          shoot(i, j, m);
        }
        for (const [o, mt] of ms) o.material = mt;
      });
      s.remove(p.root);
      p.dispose?.();
    } catch (e) {
      console.warn('관중 그림: 단순한 사람으로 대신함', e);
      if (p?.root) s.remove(p.root);
      const q = plain(i);
      s.add(q.g);
      POSE.forEach((_, j) => {
        q.pose(j);
        shoot(i, j, 0);
        const keep = [];
        q.g.traverse((o) => o.isMesh && (keep.push([o, o.material]), (o.material = o.material === q.kit ? wh : bk)));
        shoot(i, j, 1);
        keep.forEach(([o, m]) => (o.material = m));
      });
      s.remove(q.g);
    }
  });
  for (const t of [A, B]) {
    t.viewport.set(0, 0, W, H);
    t.scissorTest = false;
  }
  R.setRenderTarget(null);
  fabric.dispose();
  wh.dispose();
  bk.dispose();
  R.setClearColor(cc, ca);
  R.toneMapping = tm;
  R.autoClear = ac;
  // ── 자리 배치 ──
  const pos = [],
    inf = [],
    kind = [];
  const put = (x, y, z, dim, kd) => {
    pos.push(x, y, z);
    inf.push(((random() * 10) | 0) + kd * 10, random(), dim * (0.8 + random() * 0.3), 0.89 + random() * 0.20);
    kind.push(kd);
  };
  const GAP = low ? 0.98 : 0.68;
  const place = (t, dim, fill, dark, gate) => {
    for (let r = 0; r < t.n; r++) {
      const o = t.o + r * t.d + 0.5,
        y = t.y + r * t.r,
        n = LEN * (1 + (o - 8) / 60);
      for (let i = 0; i < n / GAP; i++) {
        const s0 = ((i + 0.5 + (random() - 0.5) * 0.35) * GAP * LEN) / n;
        if (random() > fill || isAisle(s0) || (r >= gate - 1 && r <= gate + 2 && nearGate(s0))) continue;
        const [x, z] = spot(s0, o);
        if (t === T1 && r < 6 && z < 0 && abs(x) < 3.9) continue; // 선수 통로 위
        const f = r / t.n,
          l = dim * (1.08 - 0.12 * f - max(0, f - 0.62) * dark);
        put(x, y, z, l, random() < 0.72 ? (x + (random() - 0.5) * 14 < 0 ? 0 : 1) : 2);
      }
    }
  };
  place(T1, 0.62, 0.965, 1.1, 6);
  place(T2, 0.5, 0.94, 1.0, 5);
  place(T3, 0.4, 0.92, 0.5, -9);
  // 경기장 안전요원: 형광 조끼
  for (let i = 0; i < 26; i++) {
    const [x, z] = spot(((i + 0.3) / 26) * LEN, T1.o - 0.7);
    if (z > 0 || abs(x) > 19) put(x, 0, z, 0.62, 3);
  }
  // 벤치에 앉은 교체 선수. 광고판 뒤에는 상체만 보여 기존 관중 그림을 그대로 쓴다.
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) if (i !== 3 && i !== 7)
      put(side * 12.5 - 3.6 + i * .9, .43, -(F.W + 4.32), .77, side < 0 ? 4 : 5);
  const n = kind.length,
    tint = new Float32Array(n * 3).fill(1),
    g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('inf', new THREE.InstancedBufferAttribute(new Float32Array(inf), 4));
  const ta = new THREE.InstancedBufferAttribute(tint, 3);
  g.setAttribute('tint', ta);
  g.instanceCount = n;
  const M = {
      a: { value: A.texture },
      b: { value: B.texture },
      time: U.time,
      joy: U.joy,
      win: U.win,
      daySun: U.day,
      phone: { value: 0.12 },
      wave: { value: 0 },
    },
    HZ = 'vec3 haze(vec3 c,float d){return mix(c,vec3(.030,.048,.100),1.-exp(-max(d-30.,0.)*.0042));}';
  const m = new THREE.ShaderMaterial({
    uniforms: M,
    alphaToCoverage: !low,
    vertexShader: `${canopy}
    attribute vec3 ip,tint;attribute vec4 inf;uniform float time,joy,win,phone,wave;varying vec2 u;varying vec3 t;varying float s,fl,ph_,dd;float h(float x){return fract(sin(x*91.7)*4375.5);}
  void main(){float ph=inf.y,kd=floor(inf.x/10.+.01),lose=win<0.||kd>1.5||abs(kd-win)<.5?0.:1.,on=step(ph,joy*1.15-.12)*(1.-lose);if(kd>1.5&&win>=0.)on*=step(ph,.6);
  float wv=0.;if(wave>.01){float a=atan(ip.z,ip.x)-time*1.15;wv=smoothstep(.90,1.,cos(a))*wave;on=max(on,step(.25,wv));}if(kd>2.5){on=0.;wv=0.;}
  float sp=.55+ph*.5;float k=floor(time*(1.6+ph*1.2)+ph*17.);float fr;if(on>.5)fr=4.+step(.5,fract(time*sp*2.2+ph*7.));else{float q=h(ph+floor(time*.22+ph*5.));fr=lose>.5&&h(ph*13.)<.5?7.:q<.55?step(.5,h(ph*3.)):q<.9&&lose<.5?2.+mod(k,2.):(q<.95?6.:1.);if(kd>2.5)fr=step(.5,ph);}
  vec3 p=ip;vec3 f=vec3(cameraPosition.x-p.x,0.,cameraPosition.z-p.z);float cd=length(f);f/=max(cd,.001);vec3 r=vec3(f.z,0.,-f.x);float hop=on*abs(sin(time*sp*6.9+ph*22.))*.30+wv*.18;float z=cd<4.5?0.:1.;
  float side=step(.5,fract(ph*143.))*2.-1.,width=.91+.20*fract(ph*67.);
  float sway=sin(time*(.8+ph)+ph*40.)*(.035+.085*on);
  p+=r*(position.x*1.74*inf.w*width*z + (sway+side*.047)*position.y);
  float seated=kd<2.5 ? step(ph,.28)*(1.-on) : 0.;
  p.y+=position.y*2.32*inf.w*z+hop-(kd>2.5&&kd<3.5?-.02:.34)-seated*.28;dd=cd;
  u=(vec2(inf.x-kd*10.,fr)+vec2(position.x*side+.5,position.y))*vec2(${CW / W},${CH / H});t=tint;
  // 관중석은 경기장과 같은 지붕 그림자를 받는다. 맨 앞줄에는 잔디에서 반사된 빛이 닿는다.
  float sun=roofLight(ip+vec3(0.,1.65,0.));
  float front=1.-smoothstep(1.,9.,ip.y);
  vec3 skyBounce=vec3(.69,.78,.93)+vec3(.05,.1,.025)*front;
  vec3 sunBeam=vec3(1.15,1.04,.91);
  t*=mix(vec3(1.),mix(skyBounce,sunBeam,sun),daySun);
  s=inf.z*mix(.81+.12*front,.55+.63*sun+.08*front,daySun);
  s*=1.-.31*smoothstep(12.,74.,dd);
  fl=step(.9994,h(ph*7.+floor(time*9.)*.137))*step(.55,ph)*step(.98-joy*.1,h(ph*31.))*step(kd,2.5);ph_=step(h(ph*57.),phone*.55)*(1.-on)*step(kd,2.5)*(.6+.4*sin(time*1.7+ph*30.));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform sampler2D a,b;varying vec2 u;varying vec3 t;varying float s,fl,ph_,dd;${HZ}
  void main(){vec4 c=texture2D(a,u);float al=clamp((c.a-.5)/max(fwidth(c.a),.0001)+.5,0.,1.);if(al<.3)discard;c.rgb/=max(c.a,.05);vec2 mask=clamp(texture2D(b,u).rg/max(c.a,.05),0.,1.);
  c.rgb*=mix(vec3(1.),t,mask.x)*(1.+mask.y*.32);vec2 l=fract(u*vec2(${W / CW},${H / CH}));
  // 먼 관중부터 점차 채도를 낮춰 선수 실루엣과 분리한다.
  c.rgb=mix(c.rgb,vec3(dot(c.rgb,vec3(.2126,.7152,.0722))),.19*smoothstep(12.,72.,dd));
  c.rgb*=s*mix(.34,1.08,smoothstep(.12,.62,l.y));c.rgb=haze(c.rgb,dd);c.rgb+=fl*vec3(3.5)*smoothstep(.2,.0,length(l-vec2(.5,.62)));vec2 q=(l-vec2(.60,.60))*vec2(1.,1.33);c.rgb+=ph_*vec3(1.9,2.1,2.5)*smoothstep(.055,.02,length(q)/(1.+dd*.018));gl_FragColor=vec4(c.rgb,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  scene.add(mesh);
  // ── 카드섹션 ── 맞은편 1층. 한 사람이 한 장, 물결치듯 든다
  const CR0 = 1,
    CR1 = 13,
    CS = 0.56,
    CN = floor((F.L * 2 - 8) / CS),
    cp = [],
    ci = [];
  for (let r = CR0; r < CR1; r++)
    for (let i = 0; i < CN; i++) {
      const x = (i - (CN - 1) / 2) * CS;
      if (r < 6 && abs(x) < 3.9) continue;
      cp.push(x, T1.y + r * T1.r + 1.18, -(F.W + T1.o + r * T1.d + 0.18));
      ci.push(i, CR1 - 1 - r);
    }
  const cn = ci.length / 2,
    cg = new THREE.InstancedBufferGeometry(),
    cc3 = new THREE.InstancedBufferAttribute(new Float32Array(cn * 3), 3);
  cg.setAttribute('position', g.attributes.position);
  cg.setIndex(g.index);
  cg.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(cp), 3));
  cg.setAttribute('col', cc3);
  cg.instanceCount = cn;
  const CD = { up: { value: 0 }, time: U.time },
    cardM = new THREE.Mesh(
      cg,
      new THREE.ShaderMaterial({
        uniforms: CD,
        side: THREE.DoubleSide,
        vertexShader: `attribute vec3 ip,col;uniform float up,time;varying vec3 c;varying float d;varying vec2 u;float h(vec2 v){return fract(sin(dot(v,vec2(12.9,78.2)))*43758.5);}
  void main(){float r=h(ip.xy),k=smoothstep(0.,1.,(up*1.9-(ip.x/${(F.L * 2).toFixed(1)}+.5)*.75-r*.15)*4.);float a=(1.-k)*1.5+.32+sin(time*2.3+r*30.)*.07;vec2 q=vec2(position.x*.525,(position.y-.5)*.50*step(.02,k));vec3 p=ip+vec3(q.x+(r-.5)*.03,q.y*cos(a)-(1.-k)*.9+sin(time*3.+r*20.)*.02,-q.y*sin(a));c=col*(.86+.2*r);u=position.xy;vec4 m=viewMatrix*vec4(p,1.);d=-m.z;gl_Position=projectionMatrix*m;}`,
        fragmentShader: `varying vec3 c;varying float d;varying vec2 u;${HZ}void main(){gl_FragColor=vec4(haze(c*.62*(.86+.2*u.y),d),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
      }),
    );
  cardM.frustumCulled = false;
  cardM.visible = false;
  scene.add(cardM);
  const card = { t: 0, dur: 0, v: 0 };
  // ── 큰 응원 깃발 ──
  const FN = low ? 36 : 84,
    HIDE = `if(ip.z<${(-F.W).toFixed(1)}&&abs(ip.x)<${(F.L - 2).toFixed(1)}&&ip.y<${(T1.y + T1.n * T1.r + 1.8).toFixed(1)})q*=1.-smoothstep(.0,.3,up);`,
    fp = [],
    fi = [],
    fk = [];
  for (let i = 0; i < FN; i++) {
    const T = random() < 0.62 ? T1 : T2,
      r = 1 + floor(random() * (T.n - 5)),
      s0 = random() * LEN,
      [x, z] = spot(s0, T.o + r * T.d + 0.3);
    if (z > F.W && abs(x) < F.L - 4) continue; // 중계 카메라 앞은 비운다
    fp.push(x, T.y + r * T.r + 1.75, z);
    const k = 0.75 + random() * 0.75;
    fi.push(random(), k, floor(random() * 4), T === T1 ? 0.62 : 0.5);
    fk.push(x < 0 ? 0 : 1);
  }
  const fn = fk.length,
    fg = new THREE.InstancedBufferGeometry(),
    fs = new THREE.PlaneGeometry(1.7, 1.1, 12, 3).translate(0.85, 1.1, 0),
    fc0 = new THREE.InstancedBufferAttribute(new Float32Array(fn * 3), 3);
  {
    // 깃대를 같은 형태에 붙인다(uv.x < 0 이면 깃대)
    const pv = [...fs.attributes.position.array, -0.02, -0.7, 0, 0.02, -0.7, 0, 0.02, 1.7, 0, -0.02, 1.7, 0],
      uv = [...fs.attributes.uv.array, -1, 0, -1, 0, -1, 1, -1, 1],
      o = fs.attributes.position.count;
    fg.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3));
    fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    fg.setIndex([...fs.index.array, o, o + 1, o + 2, o, o + 2, o + 3]);
  }
  fg.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(fp), 3));
  fg.setAttribute('inf', new THREE.InstancedBufferAttribute(new Float32Array(fi), 4));
  fg.setAttribute('col', fc0);
  fg.instanceCount = fn;
  const flags = new THREE.Mesh(
    fg,
    new THREE.ShaderMaterial({
      uniforms: { time: U.time, joy: U.joy, up: CD.up },
      side: THREE.DoubleSide,
      vertexShader: `attribute vec3 ip,col;attribute vec4 inf;uniform float time,joy,up;varying vec2 u;varying vec3 c;varying float sh,d,pt;void main(){u=uv;c=col;pt=inf.z;float r=inf.x*6.28;vec3 f=normalize(vec3(-ip.x,0.,-ip.z)),x=vec3(f.z,0.,-f.x);vec3 q=position*inf.y;${HIDE}float k=max(uv.x,0.),w=time*(4.2+joy*2.5)+r*9.;float b=sin(k*7.-w)*.16*k+sin(k*13.-w*1.6)*.05*k;sh=1.+cos(k*7.-w)*.34*step(0.,uv.x);
  float a=sin(time*(1.5+inf.x)+r)*(.42+.2*joy);q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy;vec3 p=ip+x*q.x+vec3(0.,q.y,0.)+f*(b*inf.y+.25);sh*=inf.w;vec4 m=viewMatrix*vec4(p,1.);d=-m.z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 u;varying vec3 c;varying float sh,d,pt;${HZ}void main(){vec3 w=vec3(.92),k=c;if(u.x<0.)k=vec3(.5);else if(pt<.5)k=mix(c,w,step(.36,u.y)*step(u.y,.64));else if(pt<1.5)k=mix(c,w,step(.5,u.x));else if(pt<2.5)k=mix(c,w,step(length((u-.5)*vec2(1.55,1.)),.27));else k=mix(c,w,step(abs(u.y-u.x),.13));gl_FragColor=vec4(haze(k*sh,d),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
    }),
  );
  flags.frustumCulled = false;
  scene.add(flags);
  const NEU = ['#e9edf2', '#20242c', '#5d6877', '#8a5a3a', '#2f4a36', '#c9b79a', '#3c4a66', '#7d2f3a'].map(C),
    VEST = C('#d8f02a');
  let KC = [C('#c8132c'), C('#1f6bff')];
  let lt = 0,
    lj = 0,
    first = 1;
  const crowd = {
    mesh,
    n,
    atlas: A,
    flags,
    // 두 팀 응원 색
    paint(c0, c1) {
      KC = [C(c0), C(c1)];
      for (let i = 0; i < n; i++) {
        const c = kind[i] === 3 ? VEST : kind[i] > 3 ? KC[kind[i] - 4] :
          kind[i] === 2 ? NEU[(random() * NEU.length) | 0] : random() < 0.18 ? NEU[0] : KC[kind[i]],
          k = 0.65 + random() * 0.52;
        ta.setXYZ(i, c.r * k, c.g * k, c.b * k);
      }
      ta.needsUpdate = true;
      for (let i = 0; i < fn; i++) fc0.setXYZ(i, ...KC[fk[i]].toArray());
      fc0.needsUpdate = true;
      if (card.v) crowd.cards(card.txt, card.team, card.dur);
    },
    // 카드섹션을 든다. team 0/1 은 그 팀 색, -1 은 반반. sec 뒤에 내린다
    cards(txt, team = -1, sec = 9) {
      first = 0;
      Object.assign(card, { txt, team, dur: sec, t: 0, v: 1 });
      const w = txt.length * 12 - 2,
        X0 = floor((CN - w) / 2),
        a = C('#ffffff');
      for (let i = 0; i < cn; i++) {
        const x = ci[i * 2],
          y = ci[i * 2 + 1],
          k = team < 0 ? (x < CN / 2 ? 0 : 1) : team,
          gx = floor((x - X0) / 2), // 글자 한 점을 두 장 너비로
          gy = y - 2,
          ch = txt[floor(gx / 6)],
          on = gx >= 0 && gy >= 0 && gy < 7 && gx % 6 < 5 && ch && PX[ch]?.[gy * 5 + (gx % 6)] === '1',
          edge = y === 0 || y === CR1 - CR0 - 1;
        const c = on || edge ? a : KC[k];
        cc3.setXYZ(i, c.r, c.g, c.b);
      }
      cc3.needsUpdate = true;
    },
    // 휴대폰 불빛 0~1, 파도타기 0~1
    set phones(v) {
      M.phone.value = v;
    },
    set wave(v) {
      M.wave.value = v;
    },
    auto: true, // false 로 두면 카드와 파도를 스스로 시작하지 않는다
  };
  mesh.onBeforeRender = () => {
    const t = U.time.value,
      dt = min(0.1, max(0, t - lt)),
      j = U.joy.value;
    lt = t;
    if (crowd.auto) {
      if (first && t > 0.6) {
        first = 0;
        crowd.cards("LET'S GO!", -1, 10);
      }
      if (j > 0.85 && lj <= 0.85) crowd.cards('GOAL!', U.win.value >= 0 ? U.win.value : -1, 6);
      // 이따금 파도타기
      const w = t % 95;
      M.wave.value += ((w > 60 && w < 72 && j < 0.6 ? 1 : 0) - M.wave.value) * min(1, dt * 2);
    }
    lj = j;
    if (card.v) {
      card.t += dt;
      const k = card.t < card.dur ? min(1, card.t / 1.6) : 1 - (card.t - card.dur) / 1.4;
      if (k <= 0 && card.t > card.dur) card.v = 0;
      CD.up.value = max(0, k);
    }
    cardM.visible = !!card.v;
  };
  return crowd;
}

// 반사용 환경: 밤하늘, 지붕 조명, 관중석 띠, 초록 바닥. 금속과 살결의 반짝임이 여기서 나온다
export function envScene() {
  const s = new THREE.Scene();
  s.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(50, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 p;float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5);}
  void main(){vec3 d=normalize(p);float y=d.y,a=atan(d.z,d.x);vec3 c;
  if(y<0.){float b=sin(d.x/max(-y,.05)*3.);c=mix(vec3(.17,.27,.11),vec3(.10,.19,.06),-y)*(1.+.10*sign(b));}
  else{c=mix(vec3(.10,.13,.24),vec3(.02,.035,.09),smoothstep(.55,1.,y));
   if(y<.60){float r=h(floor(vec2(a*40.,y*46.)));vec3 f=mix(d.x<0.?vec3(.42,.10,.12):vec3(.10,.18,.46),vec3(.44,.44,.47),step(.6,r));c=f*(.35+.6*r)*(1.-y*.8);
    c=mix(c,vec3(1.1,.85,.55),smoothstep(.012,.0,abs(y-.235)-.012));}
   if(y>.60&&y<.72)c=vec3(.34,.38,.45);
   if(y<.045)c=mix(vec3(.25,.6,1.5),vec3(1.3,.35,.6),.5+.5*sin(a*3.));}
  gl_FragColor=vec4(c,1.);}`,
      }),
    ),
  );
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(19, 20, 21.5) });
  for (let i = 0; i < 28; i++) {
    const a = ((i + 0.5) / 28) * PI * 2,
      b = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.15, 0.4), m);
    // 긴 옆줄 쪽에 빛이 더 많다
    b.position.set(cos(a) * 32, 23, sin(a) * 25);
    b.lookAt(0, 0, 0);
    s.add(b);
  }
  return s;
}
