// 선수: 실제 사람 비율의 몸, 옷감 주름이 있는 유니폼, 모션캡처 동작을 섞는 움직임
import * as THREE from 'three';
import { PL, PLB, PLT } from './players.js';
import { MO, MOB } from './motion.js';
const { min, max, abs, sin, cos, PI, atan2, hypot, exp } = Math,
  cl = (v, a, b) => max(a, min(b, v));
const raw = (s) => {
    const b = atob(s),
      a = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a.buffer;
  },
  PB = raw(PLB),
  MB = raw(MOB);
const A = {
  p: ([o, n]) => {
    const s = new Int16Array(PB, o, n),
      d = new Float32Array(n);
    for (let i = 0; i < n; i++) d[i] = s[i] / 16000;
    return d;
  },
  n: ([o, n]) => {
    const s = new Int8Array(PB, o, n),
      d = new Int8Array((n / 4) * 3);
    for (let i = 0, j = 0; i < n; i += 4) {
      d[j++] = s[i];
      d[j++] = s[i + 1];
      d[j++] = s[i + 2];
    }
    return d;
  },
  u: ([o, n]) => {
    const s = new Uint16Array(PB, o, n),
      d = new Float32Array(n);
    for (let i = 0; i < n; i++) d[i] = s[i] / 32767 - 0.25;
    return d;
  },
  i: ([o, n]) => new Uint16Array(PB, o, n),
  b: ([o, n]) => new Uint8Array(PB, o, n),
};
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
// ── 무늬 ─────────────────────────────
const img = (u) =>
  new Promise((r, j) => {
    const i = new Image();
    i.onload = () => r(i);
    i.onerror = j;
    i.src = u;
  });
const tex = (src, srgb, s) => {
  let i = src;
  if (s) {
    i = document.createElement('canvas');
    i.width = s;
    i.height = (s * src.height) / src.width;
    i.getContext('2d').drawImage(src, 0, 0, i.width, i.height);
  }
  const t = new THREE.Texture(i);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
};
const IM = {};
export async function loadPeople(on = () => {}) {
  let n = 0;
  const E = Object.entries(PLT);
  await Promise.all(
    E.map(async ([k, u]) => {
      IM[k] = await img(u);
      on(++n / E.length);
    }),
  );
}
// 유니폼 그리기. K: {a 바탕, b 무늬, t 테두리, s 반바지, k 양말, num 글자색, pat 무늬 이름, crest(g,x,y,r)}
const sh = (hex, k) => {
  const c = new THREE.Color(hex),
    h = {};
  c.getHSL(h);
  return '#' + c.setHSL(h.h, h.s, cl(h.l * k, 0, 1)).getHexString();
};
export function kitCanvas(K, no, name, gk, S = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.scale(S / 1024, S / 1024);
  const R = (x, y, w, h, f) => {
      g.fillStyle = f;
      g.fillRect(x, y, w, h);
    },
    TH = 461,
    X = 1.46;
  R(0, 0, 1024, 1024, K.a);
  // 몸통 0..461, 앞 가운데 x=256, 뒤 가운데 x=768
  g.save();
  g.beginPath();
  g.rect(0, 0, 1024, TH);
  g.clip();
  const P = K.pat;
  if (P === 'stripes') for (let i = 0; i < 14; i++) R(i * 146.3 - 36.6 + (i % 1), 0, 73.1, TH, K.b);
  if (P === 'pins') for (let i = 0; i < 40; i++) R(i * 25.6, 0, 4, TH, K.b);
  if (P === 'hoops') for (let i = 0; i < 6; i++) R(0, 40 + i * 80, 1024, 40, K.b);
  if (P === 'half') {
    R(256, 0, 512, TH, K.b);
  }
  if (P === 'sash')
    for (const cx of [256, 768]) {
      g.fillStyle = K.b;
      g.beginPath();
      const d = cx < 500 ? 1 : -1;
      g.moveTo(cx - 190 * d, 30);
      g.lineTo(cx - 90 * d, 30);
      g.lineTo(cx + 200 * d, 430);
      g.lineTo(cx + 100 * d, 430);
      g.fill();
    }
  if (P === 'chevron')
    for (const cx of [256, 768])
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = K.b;
        g.lineWidth = [34, 18, 8][i];
        g.beginPath();
        g.moveTo(cx - 256, 120 + i * 42);
        g.lineTo(cx, 235 + i * 42);
        g.lineTo(cx + 256, 120 + i * 42);
        g.stroke();
      }
  if (P === 'fade') {
    const q = g.createLinearGradient(0, 120, 0, TH);
    q.addColorStop(0, K.a);
    q.addColorStop(1, K.b);
    R(0, 0, 1024, TH, q);
  }
  if (P === 'shards') {
    let r = 7;
    const rn = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {
      const x = rn() * 1024,
        y = rn() * TH;
      g.fillStyle = K.b;
      g.globalAlpha = 0.25 + rn() * 0.55;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 60 + rn() * 70, y + 16 + rn() * 30);
      g.lineTo(x + 14 + rn() * 50, y + 60 + rn() * 70);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  // 옆선과 밑단
  for (const x of [0, 512, 1024]) R(x - 13, 150, 26, TH, K.t);
  R(0, TH - 16, 1024, 16, sh(K.a, 0.82));
  // 가는 그물 천
  g.globalAlpha = 0.05;
  g.fillStyle = '#000';
  for (let y = 0; y < TH; y += 4) for (let x = ((y >> 2) & 1) * 3; x < 1024; x += 6) g.fillRect(x, y, 2, 2);
  g.globalAlpha = 1;
  const txt = (t, x, y, px, f, o = {}) => {
    g.save();
    g.translate(x, y);
    g.scale(X * (o.sx || 1), 1);
    g.font = `${o.w || 700} ${px}px ${o.f || '"Barlow Condensed","IBM Plex Sans KR","Arial Narrow",Arial,sans-serif'}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (o.ls) g.letterSpacing = o.ls + 'px';
    if (o.st) {
      g.lineWidth = o.lw || 8;
      g.lineJoin = 'round';
      g.strokeStyle = o.st;
      g.strokeText(t, 0, 0);
    }
    g.fillStyle = f;
    g.fillText(t, 0, 0);
    g.restore();
  };
  // 앞: 문장, 제조사, 스폰서, 작은 번호
  g.save();
  g.translate(256 + 92, 118);
  g.scale(X, 1);
  K.crest?.(g, 24);
  g.restore();
  g.save();
  g.translate(256 - 92, 118);
  g.scale(X, 1);
  g.fillStyle = K.num;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(-15 + i * 11, 9);
    g.lineTo(-8 + i * 11, -9 + i * 0);
    g.lineTo(-2 + i * 11, -9);
    g.lineTo(-9 + i * 11, 9);
    g.fill();
  }
  g.restore();
  {
    const t = K.sp || '';
    g.font = '700 40px "Barlow Condensed","Arial Narrow",Arial';
    const w = g.measureText(t).width + t.length * 1.5;
    txt(t, 256, 208, 40 * min(1, 150 / w), K.num, { w: 700, ls: 1.5 });
  }
  // 뒤: 이름과 번호
  txt((name || '').toUpperCase(), 768, 92, 40, K.num, { w: 700, ls: 3, st: K.a, lw: 6 });
  txt(no, 768, 222, 208, K.num, { w: 700, st: K.no2 || sh(K.a, 0.6), lw: 12 });
  g.restore();
  // 소매: 위 y=(1-.535)*1024.. 아래 끝이 밑
  const sy = (1 - 0.535) * 1024,
    shh = 0.2 * 1024;
  R(0, sy - 4, 512, shh + 4, K.sl || K.a);
  if (P === 'hoops') for (let i = 0; i < 3; i++) R(0, sy + 20 + i * 72, 512, 36, K.b);
  R(0, sy + shh - 30, 512, 34, K.t);
  R(0, sy + shh - 40, 512, 5, K.num);
  g.globalAlpha = 0.05;
  g.fillStyle = '#000';
  for (let y = 0; y < shh; y += 4) for (let x = ((y >> 2) & 1) * 3; x < 512; x += 6) g.fillRect(x, sy + y, 2, 2);
  g.globalAlpha = 1;
  // 반바지
  const hy = (1 - 0.535) * 1024,
    hh = 0.3 * 1024;
  R(512, hy - 4, 512, hh + 8, K.s);
  R(512 + 128 - 10, hy, 20, hh, K.t);
  R(768 + 128 - 10, hy, 20, hh, K.t);
  R(512, hy + hh - 16, 512, 20, sh(K.s, 0.8));
  {
    g.save();
    g.translate(512 + 200, hy + hh - 70);
    g.scale(0.85, 1);
    g.font = '700 58px "Barlow Condensed","Arial Narrow",Arial';
    g.textAlign = 'center';
    g.fillStyle = K.sn || K.num;
    g.fillText(no, 0, 20);
    g.restore();
  }
  // 양말, 옷깃, 장갑, 축구화
  const ky = (1 - 0.32) * 1024,
    kh = 0.22 * 1024;
  R(0, ky - 6, 256, kh + 12, K.k);
  R(0, ky, 256, 34, K.kt || K.t);
  R(0, ky + 42, 256, 8, K.kt || K.t);
  g.globalAlpha = 0.07;
  for (let x = 0; x < 256; x += 5) R(x, ky, 2, kh, '#000');
  g.globalAlpha = 1;
  R(0, 0.9 * 1024, 256, 0.09 * 1024, K.t);
  R(500, 0.77 * 1024, 240, 0.225 * 1024, K.gl || '#eef2f5');
  R(512, 0.86 * 1024, 226, 12, '#d63a2f');
  R(256, 0.67 * 1024, 256, 0.33 * 1024, K.bt || '#f4f5f6');
  return c;
}
// ── 재질 ─────────────────────────────
const SHARED = {};
function kitMaterial(map, sex, low) {
  const nm = (SHARED['n' + sex] ??= tex(IM['nrm' + sex], false, low ? 512 : 0)),
    ao = (SHARED['a' + sex] ??= tex(IM['ao' + sex], false, 512));
  const m = new THREE.MeshStandardMaterial({
    map,
    normalMap: nm,
    normalScale: new THREE.Vector2(1.25, 1.25),
    aoMap: ao,
    roughness: 0.74,
  });
  m.userData.w = { value: 0 };
  m.userData.t = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uW = m.userData.w;
    s.uniforms.uT = m.userData.t;
    s.vertexShader =
      'uniform float uW,uT;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n if(uv.y>.55){float h=1.-smoothstep(.57,.80,uv.y);transformed+=objectNormal*(sin(uT*17.+position.x*21.+position.y*13.)*.5+sin(uT*11.-position.y*24.+position.z*17.)*.5)*h*uW*.017;}else if(uv.x>.5&&uv.y>.235){float h=1.-smoothstep(.25,.42,uv.y);transformed+=objectNormal*sin(uT*15.+position.z*20.+position.x*12.)*h*uW*.012;}',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n vec3 kd=texture2D(aoMap,vAoMapUv).rgb;diffuseColor.rgb*=mix(.35,1.,kd.g)*mix(.55,1.,kd.r);bool shoe=vMapUv.x>.25&&vMapUv.x<.5&&vMapUv.y<.33;',
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if(shoe)roughnessFactor=.36;');
  };
  return m;
}
function skinMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.52 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n bool eye=vMapUv.x>.54&&vMapUv.y<.21;if(eye)roughnessFactor=.08;',
      )
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\n if(!eye){float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.5,.16,.08)*rim*.35;}',
      );
  };
  return m;
}
// ── 선수 ─────────────────────────────
const HD = (id, low) => {
  const M = PL.m[id],
    Q = PL.q[M.g];
  return { M, Q };
};
export function makePlayer(id, { kit, no = 10, name = '', gk = false, low = false } = {}) {
  const { M, Q } = HD(id),
    root = new THREE.Group(),
    tilt = new THREE.Group(),
    body = new THREE.Group();
  root.add(tilt);
  tilt.add(body);
  const J = Q.joints,
    gy = J[BI.FootL][1];
  const bones = BN.map((n, i) => {
    const b = new THREE.Bone();
    b.name = n;
    const p = Q.par[i],
      r = J[i];
    if (p < 0) b.position.fromArray(r);
    else b.position.set(r[0] - J[p][0], r[1] - J[p][1], r[2] - J[p][2]);
    return b;
  });
  bones.forEach((b, i) => {
    if (Q.par[i] >= 0) bones[Q.par[i]].add(b);
  });
  body.add(bones[0]);
  const inv = J.map((r) => new THREE.Matrix4().makeTranslation(-r[0], -r[1], -r[2])),
    sk = new THREE.Skeleton(bones, inv);
  const geo = (p, n, u, j, w, i) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(j, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true));
    g.setIndex(new THREE.BufferAttribute(i, 1));
    return g;
  };
  const mk = (g, m) => {
    const s = new THREE.SkinnedMesh(g, m);
    s.bind(sk, new THREE.Matrix4());
    s.castShadow = s.receiveShadow = true;
    s.frustumCulled = false;
    body.add(s);
    return s;
  };
  // 유니폼
  const kd = Q.kit,
    all = A.i(kd.i),
    gr = kd.g,
    part = ['shirt', 'shorts', 'sock', 'shoe', ...(gk ? ['glove'] : [])],
    ki = new Uint16Array(part.reduce((a, k) => a + gr[k][1], 0));
  {
    let o = 0;
    for (const k of part) {
      ki.set(all.subarray(gr[k][0], gr[k][0] + gr[k][1]), o);
      o += gr[k][1];
    }
  }
  const kc = kitCanvas(kit, no, name, gk, low ? 512 : 1024),
    kt = new THREE.CanvasTexture(kc);
  kt.colorSpace = THREE.SRGBColorSpace;
  kt.wrapS = THREE.RepeatWrapping;
  kt.anisotropy = 8;
  const mKit = mk(geo(A.p(kd.p), A.n(kd.n), A.u(kd.u), A.b(kd.j), A.b(kd.w), ki), kitMaterial(kt, M.g, low));
  // 피부와 눈
  {
    const s = Q.skin,
      p = A.p(M.p),
      n = A.n(M.n),
      ns = s.u[1] / 2,
      ne = M.eu[1] / 2,
      u = new Float32Array((ns + ne) * 2);
    u.set(A.u(s.u));
    u.set(A.u(M.eu), ns * 2);
    const j = new Uint8Array((ns + ne) * 4),
      w = new Uint8Array((ns + ne) * 4);
    j.set(A.b(s.j));
    w.set(A.b(s.w));
    for (let i = ns; i < ns + ne; i++) {
      j[i * 4] = BI.Head;
      w[i * 4] = 255;
    }
    const i0 = A.i(s.i),
      i1 = A.i(M.ei),
      ii = new Uint16Array(i0.length + i1.length);
    ii.set(i0);
    for (let k = 0; k < i1.length; k++) ii[i0.length + k] = i1[k] + ns;
    mk(geo(p, n, u, j, w, ii), skinMaterial((SHARED['s' + id] ??= tex(IM['s_' + id], true, low ? 512 : 0))));
  }
  // 머리카락
  {
    const p = A.p(M.hp),
      nv = p.length / 3,
      j = new Uint8Array(nv * 4),
      w = new Uint8Array(nv * 4);
    for (let i = 0; i < nv; i++) {
      j[i * 4] = BI.Head;
      w[i * 4] = 255;
    }
    const hn = A.n(M.hn),
      hu = A.u(M.hu),
      kn = hn instanceof Int8Array ? 127 : 32767;
    if (id === 'mia')
      for (let i = 0; i < nv; i++)
        if (hu[i * 2 + 1] > 0.2) for (let k = 0; k < 3; k++) p[i * 3 + k] += (hn[i * 3 + k] / kn) * 0.004;
    const m = mk(
      geo(p, hn, hu, j, w, A.i(M.hi)),
      new THREE.MeshStandardMaterial({
        map: (SHARED['h' + id] ??= tex(IM['h_' + id], true)),
        roughness: 0.72,
        envMapIntensity: 0.6,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        alphaToCoverage: true,
      }),
    );
    m.receiveShadow = false;
    if (id === 'mia')
      m.material.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <map_fragment>',
          '#include <map_fragment>\n diffuseColor.rgb*=.030/(.022+diffuseColor.r);',
        );
      };
  }
  // ── 움직임 섞기
  const P = new Pose(),
    S = 1.35;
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
  const H0 = J[0],
    GY = -Q.kit.floor || 0;
  const KU = mKit.material.userData,
    api = {
      root,
      tilt,
      body,
      bones,
      mKit,
      id,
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
        const c = kitCanvas(K, no, name, gk, low ? 512 : 1024);
        kt.image = c;
        kt.needsUpdate = true;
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
        const mu = KU;
        mu.t.value += dt;
        mu.w.value = 0.12 + cl(sp / 4.5, 0, 1) * 0.88;
      },
    };
  api.dispose = () => {
    body.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    kt.dispose();
  };
  bones[0].position.fromArray(H0);
  api.update(0, 0);
  return api;
}
