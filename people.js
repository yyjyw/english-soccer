// 선수: 실제 사람 비율의 몸, 옷감 주름이 있는 유니폼, 모션캡처 동작을 섞는 움직임
import * as THREE from 'three';
import { PL, PLB, PLT } from './players.js';
import { createAnimator, BN as AB } from './anim.js';
export { clips } from './anim.js';
const { min, max } = Math,
  cl = (v, a, b) => max(a, min(b, v));
const raw = (s) => {
    const b = atob(s),
      a = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a.buffer;
  },
  PB = raw(PLB);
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
const BN = PL.q.m.bones,
  BI = Object.fromEntries(BN.map((b, i) => [b, i]));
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
  // ── 움직임(anim.js) ──
  const S = 1.35,
    jb = AB.map((n) => BI[n]);
  body.scale.setScalar(S);
  const H0 = J[0],
    KU = mKit.material.userData,
    AN = createAnimator({ joints: jb.map((i) => J[i]), root, tilt, scale: S, gk }),
    api = {
      root,
      tilt,
      body,
      bones,
      mKit,
      id,
      gk,
      anim: AN,
      headScale: 1,
      lift: 0,
      // 동작 하나를 시작한다: act('shoot', {speed, from, fade, out, hold, mir, mask, end}). 돌려준 값의 next=[이름,{}] 로 이어 붙인다
      act: (n, o) => AN.act(n, o),
      stop: (f) => AN.stop(f),
      over: (n) => AN.over(n),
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
      setKit(K, no, name) {
        const c = kitCanvas(K, no, name, gk, low ? 512 : 1024);
        kt.image = c;
        kt.needsUpdate = true;
      },
      update(dt, speed, face) {
        AN.update(dt, speed, face);
        const q = AN.q;
        for (let k = 0; k < 22; k++) bones[jb[k]].quaternion.set(q[k * 4], q[k * 4 + 1], q[k * 4 + 2], q[k * 4 + 3]);
        bones[0].position.set(H0[0] + AN.h[0], H0[1] + AN.h[1], H0[2] + AN.h[2]);
        bones[BI.Head].scale.setScalar(api.headScale);
        KU.t.value += dt;
        KU.w.value = 0.12 + min(1, AN.speed / 6) * 0.88;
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
