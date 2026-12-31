// 야간 경기장: 잔디, 관중석과 관중, 조명, 전광판, 골대
import * as THREE from 'three';
import { F, SPOT } from './sim.js';
import { makePlayer } from './people.js';
const { sin, cos, PI, random, hypot, min, max, abs, floor } = Math,
  C = (h) => new THREE.Color(h);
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
const FONT = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
// 둥근 네모 길: 관중석, 지붕, 광고판이 모두 이 길을 따라 돈다
const PATH = (() => {
  const a = F.L - 2,
    b = F.W - 2,
    P = [],
    add = (x, z, n) => P.push({ x, z, nx: cos(n), nz: sin(n) });
  const SX = 10,
    SZ = 6,
    K = 9;
  for (let i = 0; i < SX; i++) add(-a + (2 * a * i) / SX, -b, -PI / 2);
  for (let i = 0; i < K; i++) add(a, -b, -PI / 2 + ((PI / 2) * i) / K);
  for (let i = 0; i < SZ; i++) add(a, -b + (2 * b * i) / SZ, 0);
  for (let i = 0; i < K; i++) add(a, b, ((PI / 2) * i) / K);
  for (let i = 0; i < SX; i++) add(a - (2 * a * i) / SX, b, PI / 2);
  for (let i = 0; i < K; i++) add(-a, b, PI / 2 + ((PI / 2) * i) / K);
  for (let i = 0; i < SZ; i++) add(-a, b - (2 * b * i) / SZ, PI);
  for (let i = 0; i < K; i++) add(-a, -b, PI + ((PI / 2) * i) / K);
  P.push({ ...P[0] });
  return P;
})();
const at = (p, o) => [p.x + p.nx * (2 + o), p.z + p.nz * (2 + o)];
// prof: [[바깥 거리, 높이], ...]. 납작한 면으로 훑는다. c: 구간마다 색
function sweep(prof, col, { uvs = 1, skip } = {}) {
  const v = [],
    u = [],
    c = [],
    q = new THREE.Color();
  let s = 0;
  for (let i = 0; i < PATH.length - 1; i++) {
    const A = PATH[i],
      B = PATH[i + 1],
      [ax, az] = at(A, 8),
      [bx, bz] = at(B, 8),
      L = hypot(bx - ax, bz - az);
    let t = 0;
    if (!skip?.(A, B))
      for (let k = 0; k < prof.length - 1; k++) {
        const [o0, y0] = prof[k],
          [o1, y1] = prof[k + 1],
          h = hypot(o1 - o0, y1 - y0),
          a0 = at(A, o0),
          a1 = at(A, o1),
          b0 = at(B, o0),
          b1 = at(B, o1);
        v.push(a0[0], y0, a0[1], b0[0], y0, b0[1], b1[0], y1, b1[1], a0[0], y0, a0[1], b1[0], y1, b1[1], a1[0], y1, a1[1]);
        u.push(s, t, s + L, t, s + L, t + h, s, t, s + L, t + h, s, t + h);
        q.set(typeof col === 'function' ? col(k) : col);
        for (let n = 0; n < 6; n++) c.push(q.r, q.g, q.b);
        t += h;
      }
    s += L;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(
      u.map((x) => x * uvs),
      2,
    ),
  );
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  g.userData.len = s;
  return g;
}
const T1 = { o: 4.9, y: 1.5, n: 15, d: 1.08, r: 0.6 },
  T2 = { o: 20.4, y: 13.4, n: 13, d: 1.08, r: 0.78 };
export function buildArena(scene, U, { low = false } = {}) {
  const A = {};
  // ── 잔디 ──
  const S = low ? 512 : 1024,
    R1 = (() => {
      let r = 11;
      return () => (r = (r * 16807) % 2147483647) / 2147483647;
    })();
  const blades = cvs(S, S, (g, w) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, w);
    g.lineCap = 'round';
    const n = (w * w) / 26;
    for (let i = 0; i < n; i++) {
      const x = R1() * w,
        y = R1() * w,
        a = -PI / 2 + (R1() - 0.5) * 2.1,
        l = ((5 + R1() * 11) * w) / 1024,
        v = (70 + (i / n) * 95 + R1() * 60) | 0;
      g.strokeStyle = `rgb(${(v + R1() * 18) | 0},${v},${(v - 14) | 0})`;
      g.lineWidth = ((1 + R1() * 1.3) * w) / 1024;
      for (const dx of x < 20 ? [0, w] : x > w - 20 ? [0, -w] : [0])
        for (const dy of y < 20 ? [0, w] : y > w - 20 ? [0, -w] : [0]) {
          g.beginPath();
          g.moveTo(x + dx, y + dy);
          g.lineTo(x + dx + cos(a) * l, y + dy + sin(a) * l);
          g.stroke();
        }
    }
  });
  const cloud = cvs(256, 256, (g, w) => {
    const d = g.createImageData(w, w),
      N = [4, 9, 23].map((n) => {
        const a = Float32Array.from({ length: n * n }, R1);
        return (x, y) => {
          x *= n;
          y *= n;
          const i = floor(x),
            j = floor(y),
            u = x - i,
            v = y - j,
            s = (t) => t * t * (3 - 2 * t),
            f = (p, q) => a[(p % n) + (q % n) * n];
          return (
            (f(i, j) * (1 - s(u)) + f(i + 1, j) * s(u)) * (1 - s(v)) + (f(i, j + 1) * (1 - s(u)) + f(i + 1, j + 1) * s(u)) * s(v)
          );
        };
      });
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4,
          q = [0, 1, 2].map((k) => N[k](x / w, y / w) * 255);
        d.data.set([q[0] * 0.6 + q[1] * 0.4, q[1], q[2], 255], p);
      }
    g.putImageData(d, 0, 0);
  });
  const M = 3,
    LW = F.L * 2 + M * 2,
    LH = F.W * 2 + M * 2,
    lines = cvs(low ? 2048 : 4096, low ? 1216 : 2432, (g, w, h) => {
      const sx = w / LW,
        sz = h / LH,
        X = (x) => (x + F.L + M) * sx,
        Z = (z) => (z + F.W + M) * sz;
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = g.fillStyle = '#fff';
      g.lineWidth = 0.15 * sx;
      const box = (x, z, a, b) => g.strokeRect(X(x), Z(z), a * sx, b * sz);
      box(-F.L, -F.W, F.L * 2, F.W * 2);
      g.beginPath();
      g.moveTo(X(0), Z(-F.W));
      g.lineTo(X(0), Z(F.W));
      g.stroke();
      g.beginPath();
      g.ellipse(X(0), Z(0), 4 * sx, 4 * sz, 0, 0, 7);
      g.stroke();
      for (const s of [-1, 1]) {
        box(s < 0 ? -F.L : F.L - 6.5, -7.4, 6.5, 14.8);
        box(s < 0 ? -F.L : F.L - 2.6, -5, 2.6, 10);
        for (const d of [SPOT]) {
          g.beginPath();
          g.arc(X(s * (F.L - d)), Z(0), 0.17 * sx, 0, 7);
          g.fill();
        }
        const q = Math.acos(0.5 / 3.4);
        g.beginPath();
        g.ellipse(X(s * (F.L - 6)), Z(0), 3.4 * sx, 3.4 * sz, 0, s < 0 ? -q : PI - q, s < 0 ? q : PI + q);
        g.stroke();
        for (const e of [-1, 1]) {
          const a0 = s < 0 ? (e < 0 ? 0 : -PI / 2) : e < 0 ? PI / 2 : PI;
          g.beginPath();
          g.ellipse(X(s * F.L), Z(e * F.W), 1.1 * sx, 1.1 * sz, 0, a0, a0 + PI / 2);
          g.stroke();
        }
      }
      g.beginPath();
      g.arc(X(0), Z(0), 0.22 * sx, 0, 7);
      g.fill();
    });
  const tB = tx(blades, { rep: 1, an: 16 }),
    tC = tx(cloud, { rep: 1, raw: 1 }),
    tL = tx(lines, { raw: 1, an: 16 });
  tB.colorSpace = THREE.NoColorSpace;
  const GR = { uGlow: { value: null }, uShift: { value: 0 }, uIce: { value: 0 }, uTime: U.time };
  const pm = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.93, envMapIntensity: 0.35 });
  pm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, GR, { tB: { value: tB }, tC: { value: tC }, tL: { value: tL } });
    s.vertexShader =
      'varying vec3 vW;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader =
      'varying vec3 vW;uniform sampler2D tB,tC,tL,uGlow;uniform float uShift,uIce,uTime;float gH;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    vec2 p=vW.xz;float dist=length(vViewPosition);vec3 b1=texture2D(tB,p*.42).rgb,b2=texture2D(tB,p.yx*.137+.31).rgb;vec3 n1=texture2D(tC,p*.021).rgb,n2=texture2D(tC,p.yx*.11).rgb;
    float inF=step(abs(p.x),${F.L.toFixed(1)})*step(abs(p.y),${F.W.toFixed(1)});float band=smoothstep(-.06,.06,sin((p.x+${F.L.toFixed(1)})*3.14159/3.));float cross_=smoothstep(-.05,.05,sin((p.y+${F.W.toFixed(1)})*3.14159/${(F.W / 3).toFixed(3)}));
    vec3 vd=normalize(cameraPosition-vW);float side_=band*2.-1.;float sheen=side_*(.10+.10*clamp(vd.x*sign(vd.z+.001)*.5+.5,0.,1.))+ (cross_*2.-1.)*.035;
    float near_=1.-smoothstep(14.,46.,dist);gH=b1.g*.7+b2.g*.3;float tex=mix(1.,.30+gH*1.42,.42+.58*near_);
    vec3 g0=vec3(.034,.104,.020),g1=vec3(.076,.170,.030);vec3 gc=mix(g0,g1,clamp(n1.r*.7+n2.g*.3,0.,1.));gc*=(1.+sheen*mix(.6,1.,inF))*tex;{vec3 n3=texture2D(tC,p*.31+.17).rgb,n4=texture2D(tC,p.yx*1.07).rgb;gc*=(.74+.52*n2.r)*(.86+.28*n3.g)*(.90+.20*n4.b);}gc=mix(gc,gc*vec3(1.30,1.06,.66),smoothstep(.55,.9,n2.b)*.45);{float w=exp(-pow((abs(p.x)-19.6)*.9,2.))*exp(-p.y*p.y*.12)*smoothstep(.35,.75,n2.g);gc=mix(gc,vec3(.135,.125,.050)*(.6+.6*gH),w*.55);}
    vec2 wu=vec2((p.x+${(F.L + M).toFixed(1)})/${LW.toFixed(1)},1.-(p.y+${(F.W + M).toFixed(1)})/${LH.toFixed(1)});float ln=(abs(p.x)<${(F.L + M).toFixed(1)}&&abs(p.y)<${(F.W + M).toFixed(1)})?texture2D(tL,wu).r:0.;ln*=.80+.2*smoothstep(.25,.6,gH);
    gc*=vec3(.80,.86,.82);gc=mix(gc,vec3(.80,.84,.80)*(.82+.3*gH),smoothstep(.25,.75,ln)*.93);gc=mix(gc,vec3(.42,.70,.86)*(.75+.5*n2.r),uIce);diffuseColor.rgb=gc;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.08,uIce);')
        .replace(
          '#include <normal_fragment_maps>',
          '{float e=1.-smoothstep(5.,22.,length(vViewPosition));vec2 d=vec2(dFdx(gH),dFdy(gH));vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt_=dot(dx,r1);vec3 gr=sign(dt_)*(d.x*r1+d.y*r2);normal=normalize(abs(dt_)*normal-gr*.055*e*(1.-uIce));}',
        )
        // 전광판 불빛이 잔디에 번진다
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
      {float far_=${(F.W + 1.9).toFixed(1)}+p.y,ex=${(F.L + 1.9).toFixed(1)}-abs(p.x);vec3 a=textureLod(uGlow,vec2(p.x*.5/${F.L.toFixed(1)}*.9+uShift,.5),5.).rgb;totalEmissiveRadiance+=diffuseColor.rgb*a*(1.6*exp(-max(far_,0.)*.75)+1.0*exp(-max(ex,0.)*.8));}`,
        );
  };
  const obc = pm.onBeforeCompile,
    tuft = (() => {
      const n = 256,
        d = new Uint8Array(n * n * 4);
      for (let i = 0; i < n * n; i++) {
        const v = R1();
        d.set([v * v * 255 * 0.35 + v * 165, R1() * 255, R1() * 255, 255], i * 4);
      }
      const t = new THREE.DataTexture(d, n, n);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      return t;
    })();
  A.shell = null;
  if (!low) {
    const g = new THREE.Group(),
      SN = 7;
    for (let i = 1; i <= SN; i++) {
      const h = i / SN,
        m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95, envMapIntensity: 0.35 });
      m.onBeforeCompile = (s) => {
        obc(s);
        s.uniforms.tT = { value: tuft };
        s.uniforms.uH = { value: h };
        s.fragmentShader =
          'uniform sampler2D tT;uniform float uH;\n' +
          s.fragmentShader
            .replace(
              'vec2 p=vW.xz;',
              'vec2 p=vW.xz;float cd=length(vViewPosition);{vec2 b=vec2(sin(p.x*3.1+p.y*1.7+uTime*1.4),cos(p.y*2.7-p.x*1.3+uTime*1.1))*.006*uH;vec2 q=p+b+(texture2D(tC,p*.35).rg-.5)*.05*uH;float bh=texture2D(tT,q*.50).r*1.25*(1.-smoothstep(9.,17.,cd));if(bh<uH)discard;}',
            )
            .replace('diffuseColor.rgb=gc;', 'diffuseColor.rgb=gc*(.62+.95*uH);');
      };
      m.customProgramCacheKey = () => 'shell';
      m.onBeforeRender = null;
      const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), m);
      o.scale.set(F.L * 2 + 9, 1, F.W * 2 + 9);
      o.position.y = 0.012 * i;
      o.receiveShadow = true;
      o.renderOrder = 0;
      delete m.onBeforeRender;
      g.add(o);
    }
    g.visible = false;
    scene.add(g);
    A.shell = g;
  }
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(F.L * 2 + 9.2, F.W * 2 + 9.2, 1, 1).rotateX(-PI / 2), pm);
  pitch.receiveShadow = true;
  scene.add(pitch);
  const con = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.4 });
  const add = (g, m = con, sh) => {
    const o = new THREE.Mesh(g, m);
    o.receiveShadow = !!sh;
    scene.add(o);
    return o;
  };
  add(
    sweep(
      [
        [4.9, -0.02],
        [1.9, -0.02],
      ],
      '#20262f',
    ),
    con,
    1,
  );
  // ── 관중석 ──
  const seatT = tx(
    cvs(256, 256, (g, w) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, w);
      for (let i = 0; i < 4; i++) {
        const x = i * 64;
        g.fillStyle = '#6e7683';
        g.fillRect(x, 0, 64, 150);
        g.fillStyle = '#c9d2de';
        g.beginPath();
        g.roundRect(x + 7, 96, 50, 104, 10);
        g.fill();
        g.fillStyle = '#8e98a6';
        g.fillRect(x + 12, 196, 40, 16);
      }
    }),
    { rep: 1 },
  );
  seatT.repeat.set(0.33, 1);
  const stair = (t) => {
    const p = [
      [t.o, 0],
      [t.o, t.y],
    ];
    for (let i = 0; i < t.n; i++) {
      p.push([t.o + (i + 1) * t.d, t.y + i * t.r], [t.o + (i + 1) * t.d, t.y + (i + 1) * t.r]);
    }
    return p;
  };
  add(
    sweep(stair(T1), (k) => (k < 1 ? '#262c36' : k % 2 ? '#4a5361' : '#2d3646')),
    con,
  );
  const top1 = T1.y + T1.n * T1.r,
    e1 = T1.o + T1.n * T1.d;
  add(
    sweep(
      [
        [e1, top1],
        [e1 + 1.6, top1],
        [e1 + 1.6, top1 + 3.3],
      ],
      (k) => (k ? '#171b22' : '#2c323c'),
    ),
  );
  const s2 = stair(T2);
  s2[0] = [T2.o, T2.y - 1.9];
  s2.unshift([T2.o + 3, T2.y - 2.6]);
  add(sweep(s2, (k) => (k < 2 ? '#141820' : k % 2 ? '#28303d' : '#424b59')));
  const e2 = T2.o + T2.n * T2.d,
    top2 = T2.y + T2.n * T2.r;
  add(
    sweep(
      [
        [e2, top2],
        [e2, top2 + 9],
      ],
      '#10141b',
    ),
  );
  // 지붕
  const rf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.3 });
  add(
    sweep(
      [
        [e2 + 1, top2 + 8.4],
        [13.5, top2 + 6.6],
        [13.5, top2 + 7.6],
        [e2 + 1, top2 + 10],
      ],
      (k) => ['#1a2029', '#dfe6ee', '#2a313c'][k],
    ),
    rf,
  );
  {
    const g = [],
      n = PATH.length;
    const pos = [];
    for (let i = 0; i < n - 1; i += 2) {
      const p = PATH[i],
        a = at(p, 14),
        b = at(p, e2);
      pos.push([a, b]);
    }
    const im = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.28, 0.5, 1),
        new THREE.MeshStandardMaterial({ color: '#39424f', roughness: 0.6 }),
        pos.length,
      ),
      o = new THREE.Object3D();
    pos.forEach(([a, b], i) => {
      const L = hypot(b[0] - a[0], b[1] - a[1]);
      o.position.set((a[0] + b[0]) / 2, top2 + 7.1, (a[1] + b[1]) / 2);
      o.lookAt(b[0], top2 + 8.1, b[1]);
      o.scale.set(1, 1, L);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    im.frustumCulled = false;
    scene.add(im);
  }
  // 조명등: 지붕 끝을 따라 늘어선 판, 그리고 빛 번짐
  {
    const N = [];
    for (let i = 0; i < PATH.length - 1; i++)
      for (const f of [0.25, 0.75]) {
        const A = PATH[i],
          B = PATH[i + 1],
          a = at(A, 13.2),
          b = at(B, 13.2);
        N.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
    const m = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.5, 0.7, 0.25),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 5.6, 6.2) }),
        N.length,
      ),
      o = new THREE.Object3D();
    N.forEach(([x, z], i) => {
      o.position.set(x, top2 + 7.1, z);
      o.lookAt(x * 0.2, 0, z * 0.2);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.frustumCulled = false;
    scene.add(m);
    const gl = new THREE.Points(
      new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          N.filter((_, i) => i % 2).flatMap(([x, z]) => [x, top2 + 7, z]),
          3,
        ),
      ),
      new THREE.PointsMaterial({
        size: 11,
        map: tx(
          cvs(128, 128, (g) => {
            const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
            q.addColorStop(0, 'rgba(235,243,255,.75)');
            q.addColorStop(0.12, 'rgba(200,220,255,.28)');
            q.addColorStop(0.45, 'rgba(150,185,255,.07)');
            q.addColorStop(1, 'rgba(120,160,255,0)');
            g.fillStyle = q;
            g.fillRect(0, 0, 128, 128);
          }),
        ),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    gl.frustumCulled = false;
    scene.add(gl);
  }
  // 하늘
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(300, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec3 p;float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5);}void main(){vec3 d=normalize(p);float y=max(d.y,0.);vec3 c=mix(vec3(.055,.085,.17),vec3(.006,.012,.035),smoothstep(0.,.7,y));vec2 g=floor(d.xz/(d.y+.4)*90.);c+=step(.9965,h(g))*.5*h(g+3.)*smoothstep(.2,.6,y);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
      }),
    ),
  );
  // ── 광고 전광판 ──
  const ADS = [
      ['READ IT. SHOOT IT.', '#c8132c', '#fff'],
      ['THINK FIRST, KICK SECOND', '#0b1c3d', '#7fd0ff'],
      ['PASS. MOVE. SCORE!', '#f5c400', '#17140a'],
      ['FAIR PLAY', '#ffffff', '#0c5a3a'],
      ['ONE TEAM, ONE GOAL', '#0c5a3a', '#d8ffe9'],
      ['NEVER GIVE UP', '#5b21b6', '#ffe6fb'],
    ],
    AW = 8192 >> (low ? 1 : 0),
    AH = 128 >> (low ? 1 : 0);
  const adC = cvs(AW, AH, (g, w, h) => {
    const s = w / ADS.length;
    ADS.forEach(([t, b, f], i) => {
      const q = g.createLinearGradient(i * s, 0, (i + 1) * s, 0);
      q.addColorStop(0, b);
      q.addColorStop(0.5, b);
      q.addColorStop(1, b);
      g.fillStyle = q;
      g.fillRect(i * s, 0, s, h);
      g.save();
      g.beginPath();
      g.rect(i * s, 0, s, h);
      g.clip();
      g.globalAlpha = 0.16;
      g.fillStyle = f;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        const x = i * s + s * 0.02 + k * h * 0.42;
        g.moveTo(x, h);
        g.lineTo(x + h * 0.6, 0);
        g.lineTo(x + h * 0.82, 0);
        g.lineTo(x + h * 0.22, h);
        g.fill();
        const y = (i + 1) * s - s * 0.02 - k * h * 0.42;
        g.beginPath();
        g.moveTo(y, 0);
        g.lineTo(y - h * 0.6, h);
        g.lineTo(y - h * 0.82, h);
        g.lineTo(y - h * 0.22, 0);
        g.fill();
      }
      g.globalAlpha = 1;
      g.fillStyle = f;
      g.font = `italic 700 ${h * 0.74}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t, i * s + s / 2, h * 0.54, s * 0.66);
      g.restore();
    });
  });
  const adT = tx(adC, { rep: 1, an: 16 });
  GR.uGlow.value = adT;
  const adM = new THREE.ShaderMaterial({
    uniforms: { t: { value: adT }, s: GR.uShift, ...THREE.UniformsLib.fog },
    side: THREE.DoubleSide,
    vertexShader:
      'varying vec2 u;varying float d;void main(){u=uv;vec4 m=modelViewMatrix*vec4(position,1.);d=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'uniform sampler2D t;uniform float s;varying vec2 u;varying float d;void main(){vec3 c=texture2D(t,vec2(u.x+s,u.y)).rgb;vec2 g=fract(u*vec2(8192./3.,42.));float k=1.-smoothstep(5.,14.,d);c*=mix(1.,.55+.9*smoothstep(.5,.2,length(g-.5)),k);gl_FragColor=vec4(gl_FrontFacing?c*1.25:vec3(.02,.025,.035),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const strip = (x0, z0, x1, z1, h, u0, y = 0.05) => {
    const L = hypot(x1 - x0, z1 - z0),
      k = L / 86,
      g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z1, x1, y + h, z1, x0, y, z0, x1, y + h, z1, x0, y + h, z0], 3),
    );
    g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, 0, u0 + k, 0, u0 + k, 1, u0, 0, u0 + k, 1, u0, 1], 2));
    const m = new THREE.Mesh(g, adM);
    scene.add(m);
    return m;
  };
  const bz = F.W + 1.5,
    bx = F.L + 3.0,
    BH = 1.25;
  strip(-F.L - 0.6, -bz, F.L + 0.6, -bz, BH, 0);
  strip(F.L + 0.6, bz, -F.L - 0.6, bz, BH, 0.6);
  strip(-bx, bz, -bx, -bz, BH, 0.52);
  strip(bx, -bz, bx, bz, BH, 0.3);
  const cas = new THREE.MeshStandardMaterial({ color: '#0d1016', roughness: 0.6 });
  for (const [x, z, w, d] of [
    [0, -bz - 0.12, F.L * 2 + 1.3, 0.2],
    [0, bz + 0.12, F.L * 2 + 1.3, 0.2],
    [-bx - 0.12, 0, 0.2, bz * 2],
    [bx + 0.12, 0, 0.2, bz * 2],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, BH + 0.06, d), cas);
    m.position.set(x, BH / 2 + 0.03, z);
    m.castShadow = true;
    scene.add(m);
  }
  // 2층 앞 띠 전광판
  {
    const g = sweep(
      [
        [T2.o - 0.03, T2.y - 1.55],
        [T2.o - 0.03, T2.y - 0.35],
      ],
      '#fff',
    );
    const a = g.attributes.uv;
    for (let i = 0; i < a.count; i++) a.setXY(i, (a.getX(i) / 180) * 2, a.getY(i) > 0.5 ? 1 : 0);
    scene.add(new THREE.Mesh(g, adM));
  }
  // 큰 화면
  const bs = cvs(1024, 512, () => {}),
    bt = tx(bs);
  A.big = (o) => {
    const g = bs.getContext('2d');
    const q = g.createLinearGradient(0, 0, 1024, 512);
    q.addColorStop(0, o.c0 || '#c8132c');
    q.addColorStop(0.46, '#0a0f1c');
    q.addColorStop(0.54, '#0a0f1c');
    q.addColorStop(1, o.c1 || '#1f6bff');
    g.fillStyle = q;
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (o.t) {
      g.font = `italic 800 250px ${FONT}`;
      g.fillText(o.t, 512, 268, 940);
    } else {
      g.font = `700 90px ${FONT}`;
      g.fillText(o.a, 235, 120, 400);
      g.fillText(o.b, 789, 120, 400);
      g.font = `800 280px ${FONT}`;
      g.fillText(o.s, 512, 318, 900);
    }
    bt.needsUpdate = true;
  };
  A.big({ a: 'HOME', b: 'AWAY', s: '0 - 0' });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(17, 8.5),
      new THREE.MeshBasicMaterial({ map: bt, color: new THREE.Color(1.25, 1.25, 1.25), fog: false }),
    );
    const p = [s * (F.L + 13), top2 + 2.4, -(F.W + 13)];
    m.position.set(...p);
    m.lookAt(0, 5, 4);
    scene.add(m);
    const b = new THREE.Mesh(new THREE.BoxGeometry(17.8, 9.3, 0.6), cas);
    b.position.copy(m.position);
    b.quaternion.copy(m.quaternion);
    b.translateZ(-0.4);
    scene.add(b);
  }
  // 벤치
  for (const s of [-1, 1]) {
    const g = new THREE.Group(),
      w = new THREE.MeshStandardMaterial({
        color: '#26364a',
        transparent: true,
        opacity: 0.42,
        roughness: 0.08,
        side: THREE.DoubleSide,
      }),
      f = new THREE.MeshStandardMaterial({ color: '#e6ebf0', roughness: 0.4 });
    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 7.4, 20, 1, true, -PI * 0.02, PI * 0.55).rotateZ(PI / 2),
      w,
    );
    roof.position.y = 0.6;
    g.add(roof);
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.82, 0.14),
        new THREE.MeshStandardMaterial({ color: s < 0 ? '#a3142a' : '#173d8d', roughness: 0.5 }),
      );
      b.position.set(-3.2 + i * 0.915, 0.95, -0.5);
      g.add(b);
    }
    const b = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.1, 0.7), f);
    b.position.set(0, 0.5, -0.15);
    g.add(b);
    g.position.set(s * 8.5, 0, -(F.W + 3.6));
    scene.add(g);
  }
  // ── 골대 ──
  A.goals = [-1, 1].map((s) => {
    const g = new THREE.Group(),
      w = new THREE.MeshStandardMaterial({ color: '#fdfdfd', roughness: 0.28 }),
      r = 0.085,
      D = 2.2,
      TD = 1.0,
      cy = (a, b, rr = r, m = w) => {
        const L = a.distanceTo(b),
          c = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, L, 14), m);
        c.position.copy(a).lerp(b, 0.5);
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        c.castShadow = true;
        g.add(c);
      },
      V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const z of [-1, 1]) {
      cy(V(0, 0, z * F.GW), V(0, F.GH + r, z * F.GW));
      const st = new THREE.MeshStandardMaterial({ color: '#aeb6c0', roughness: 0.4, metalness: 0.5 });
      cy(V(0, F.GH, z * F.GW), V(TD, F.GH - 0.02, z * F.GW), 0.035, st);
      cy(V(TD, F.GH - 0.02, z * F.GW), V(D, 0, z * F.GW), 0.035, st);
    }
    cy(V(0, F.GH, -F.GW - r), V(0, F.GH, F.GW + r));
    cy(V(D, 0.04, -F.GW), V(D, 0.04, F.GW), 0.035);
    const nt = tx(
        cvs(128, 128, (c) => {
          c.clearRect(0, 0, 128, 128);
          c.strokeStyle = '#fff';
          c.lineWidth = 7;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(128, 0);
          c.moveTo(0, 0);
          c.lineTo(0, 128);
          c.moveTo(128, 0);
          c.lineTo(128, 128);
          c.moveTo(0, 128);
          c.lineTo(128, 128);
          c.stroke();
        }),
        { rep: 1, an: 16 },
      ),
      nm = new THREE.MeshStandardMaterial({
        map: nt,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        roughness: 1,
        color: '#eef3f8',
        emissive: '#8fa3b8',
        emissiveIntensity: 0.22,
        emissiveMap: nt,
      });
    // 앞 위 → 뒤 위 → 뒤 아래로 이어지는 한 장짜리 그물과 양 옆
    const prof = (u) => {
        const a = TD,
          b = hypot(D - TD, F.GH),
          L = a + b,
          d = u * L;
        if (d < a) return [d, F.GH - 0.02 - sin((d / a) * PI) * 0.05];
        const t = (d - a) / b;
        return [TD + (D - TD) * t + sin(t * PI) * -0.12, F.GH * (1 - t)];
      },
      NX = 34,
      NY = 22,
      pl = TD + hypot(D - TD, F.GH);
    const geo = new THREE.PlaneGeometry(1, 1, NX, NY),
      P = geo.attributes.position,
      Uv = geo.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      const u = 1 - Uv.getY(i),
        z = (Uv.getX(i) * 2 - 1) * F.GW,
        [x, y] = prof(u);
      P.setXYZ(i, x, y, z);
      Uv.setXY(i, z / 0.24, (u * pl) / 0.24);
    }
    geo.computeVertexNormals();
    const back = new THREE.Mesh(geo, nm);
    back.renderOrder = 2;
    g.add(back);
    for (const z of [-1, 1]) {
      const sh = new THREE.Shape(
          [
            [0, 0],
            [D, 0],
            [TD, F.GH],
            [0, F.GH],
          ].map(([x, y]) => new THREE.Vector2(x, y)),
        ),
        q = new THREE.ShapeGeometry(sh),
        uv = q.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.24, uv.getY(i) / 0.24);
      const m = new THREE.Mesh(q, nm);
      m.position.z = z * F.GW;
      m.renderOrder = 2;
      g.add(m);
    }
    g.position.x = s * F.L;
    if (s < 0) g.rotation.y = PI;
    scene.add(g);
    const nets = g.children.filter((o) => o.material === nm);
    g.userData = { nets, back, base: P.array.slice(), hit: 0, hz: 0, hy: 1 };
    return g;
  });
  A.stepNet = (dt) => {
    for (const g of A.goals) {
      const u = g.userData;
      if (u.hit > 0.01) {
        u.hit *= Math.exp(-dt * 2.2);
        const p = u.back.geometry.attributes.position,
          s = g.position.x > 0 ? 1 : -1;
        for (let i = 0; i < p.count; i++) {
          const x = u.base[i * 3],
            y = u.base[i * 3 + 1],
            z = u.base[i * 3 + 2],
            d = hypot(z - u.hz * s, (y - u.hy) * 0.9),
            k = Math.exp(-d * d * 0.42) * u.hit * (0.35 + 0.65 * abs(cos((1 - u.hit) * 8)));
          p.setXYZ(i, x + k * 1.15 * min(1, y + 0.2), y + k * 0.18 * sin(z * 4 + u.hit * 30), z);
        }
        p.needsUpdate = true;
      }
    }
  };
  // 코너 깃발
  const fm = new THREE.MeshStandardMaterial({ color: '#f5c400', side: THREE.DoubleSide, roughness: 0.7 });
  fm.onBeforeCompile = (s) => {
    s.uniforms.time = U.time;
    s.vertexShader =
      'uniform float time;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position;transformed.z+=sin(position.x*9.-time*7.)*.09*(position.x+.35);',
      );
  };
  for (const s of [-1, 1])
    for (const e of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2, 8), new THREE.MeshStandardMaterial({ color: '#fff' }));
      p.position.set(s * F.L, 1, e * F.W);
      p.castShadow = true;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.46, 10, 2), fm);
      f.position.set(s * F.L + 0.36, 1.74, e * F.W);
      f.castShadow = true;
      scene.add(p, f);
    }
  A.step = (dt) => {
    const t = U.time.value,
      per = 7,
      k = floor(t / per),
      f = t % per,
      e = f < 1.1 ? f / 1.1 : 1,
      s = e * e * (3 - 2 * e);
    GR.uShift.value = ((k - 1 + s) / 6) % 1;
    A.stepNet(dt);
  };
  A.ice = (v) => {
    GR.uIce.value = v;
  };
  return A;
}
// ── 관중 ── 우리 선수 모델을 미리 찍어 만든 그림을 수천 명으로 세운다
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
    CW = 96,
    CH = 128,
    W = 1024,
    H = 1024;
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight('#e8f0ff', '#57606e', 2.2));
  const d = new THREE.DirectionalLight('#fff', 2.6);
  d.position.set(1.5, 3, 4);
  s.add(d);
  const cam = new THREE.OrthographicCamera(-0.92, 0.92, 3.46, 1.0, 0.1, 20);
  cam.position.set(0, 0.6, 8);
  cam.lookAt(0, 0, 0);
  const rt = () =>
      new THREE.WebGLRenderTarget(W, H, {
        samples: 4,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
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
  ids.forEach((id, i) => {
    const p = makePlayer(id, { kit: K, no: '', low: true });
    s.add(p.root);
    p.root.rotation.y = ((i % 3) - 1) * 0.35;
    const ms = [];
    p.body.traverse((o) => {
      if (o.isMesh) ms.push([o, o.material]);
    });
    POSE.forEach(([c, t], j) => {
      const a = p.act(c, { hold: true, fade: 0.0001 });
      a.t = t;
      a.speed = 0;
      p.update(0.05, 0);
      p.update(0.05, 0);
      for (const [rtT, m] of [
        [A, 0],
        [B, 1],
      ]) {
        for (const [o, mt] of ms) o.material = m ? (o === p.mKit ? wh : bk) : mt;
        rtT.viewport.set(i * CW, j * CH, CW, CH);
        rtT.scissor.set(i * CW, j * CH, CW, CH);
        rtT.scissorTest = true;
        R.setRenderTarget(rtT);
        R.render(s, cam);
      }
    });
    s.remove(p.root);
    p.dispose?.();
  });
  for (const t of [A, B]) {
    t.viewport.set(0, 0, W, H);
    t.scissorTest = false;
  }
  R.setRenderTarget(null);
  R.setClearColor(cc, ca);
  R.toneMapping = tm;
  R.autoClear = ac;
  const pos = [],
    inf = [],
    tint = [],
    kind = [];
  const place = (t, dim, skip) => {
    for (let r = 0; r < t.n; r++) {
      const o = t.o + r * t.d + 0.52,
        y = t.y + r * t.r;
      let acc = random() * 0.7;
      for (let i = 0; i < PATH.length - 1; i++) {
        const a = PATH[i],
          b = PATH[i + 1],
          [ax, az] = at(a, o),
          [bx, bz] = at(b, o),
          L = hypot(bx - ax, bz - az);
        while (acc < L) {
          const f = acc / L,
            x = ax + (bx - ax) * f,
            z = az + (bz - az) * f;
          const ang = Math.atan2(z, x) * 9.55;
          if (abs((((ang % 3) + 3) % 3) - 1.5) > 0.085 && random() < skip && !(r < 4 && z < 0 && abs(x) < 13.5 && r < 1)) {
            pos.push(x + (random() - 0.5) * 0.14, y, z);
            inf.push((random() * 10) | 0, random(), dim * (0.72 + random() * 0.4), 0.95 + random() * 0.14);
            const kd = random() < 0.66 ? (x + (random() - 0.5) * 16 < 0 ? 0 : 1) : 2;
            kind.push(kd);
            inf[inf.length - 4] += kd * 10;
            tint.push(1, 1, 1);
          }
          acc += (low ? 0.86 : 0.76) * (0.94 + random() * 0.12);
        }
        acc -= L;
      }
    }
  };
  place(T1, 0.62, 0.95);
  place(T2, 0.4, 0.9);
  const n = pos.length / 3,
    g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('inf', new THREE.InstancedBufferAttribute(new Float32Array(inf), 4));
  const ta = new THREE.InstancedBufferAttribute(new Float32Array(tint), 3);
  g.setAttribute('tint', ta);
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    uniforms: { a: { value: A.texture }, b: { value: B.texture }, time: U.time, joy: U.joy, win: U.win },
    vertexShader: `attribute vec3 ip,tint;attribute vec4 inf;uniform float time,joy,win;varying vec2 u;varying vec3 t;varying float s,fl;float h(float x){return fract(sin(x*91.7)*4375.5);}
  void main(){float ph=inf.y,kd=floor(inf.x/10.+.01),lose=win<0.||kd>1.5||abs(kd-win)<.5?0.:1.,on=step(ph,joy*1.15-.12)*(1.-lose);if(kd>1.5&&win>=0.)on*=step(ph,.6);float sp=.55+ph*.5;float k=floor(time*(1.6+ph*1.2)+ph*17.);float fr;if(on>.5)fr=4.+step(.5,fract(time*sp*2.2+ph*7.));else{float q=h(ph+floor(time*.22+ph*5.));fr=lose>.5&&h(ph*13.)<.5?7.:q<.55?step(.5,h(ph*3.)):q<.9&&lose<.5?2.+mod(k,2.):(q<.95?6.:1.);}
  vec3 p=ip;vec3 f=normalize(vec3(cameraPosition.x-p.x,0.,cameraPosition.z-p.z));vec3 r=vec3(f.z,0.,-f.x);float hop=on*abs(sin(time*sp*6.9+ph*22.))*.34;p+=r*position.x*1.86*inf.w;p.y+=position.y*2.48*inf.w+hop-.28;u=(vec2(inf.x-kd*10.,fr)+vec2(position.x+.5,position.y))*vec2(${CW / W},${CH / H});t=tint;s=inf.z;fl=step(.9993,h(ph*7.+floor(time*9.)*.137))*step(.55,ph)*step(.98-joy*.1,h(ph*31.));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform sampler2D a,b;varying vec2 u;varying vec3 t;varying float s,fl;void main(){vec4 c=texture2D(a,u);if(c.a<.45)discard;c.rgb/=c.a;float k=texture2D(b,u).r/c.a;c.rgb*=mix(vec3(1.),t,clamp(k,0.,1.));c.rgb*=s;c.rgb+=fl*vec3(3.)*smoothstep(.18,.0,length(fract(u*vec2(${W / CW},${H / CH}))-vec2(.5,.62)));gl_FragColor=vec4(c.rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const NEU = ['#e9edf2', '#20242c', '#5d6877', '#8a5a3a', '#2f4a36', '#c9b79a', '#3c4a66', '#7d2f3a'];
  const paint = (c0, c1) => {
    const q = [
        [c0, c0, c0, '#ffffff'],
        [c1, c1, c1, '#ffffff'],
      ].map((a) => a.map(C)),
      nn = NEU.map(C);
    for (let i = 0; i < n; i++) {
      const c = kind[i] === 2 ? nn[(random() * NEU.length) | 0] : q[kind[i]][(random() * 4) | 0],
        k = 0.8 + random() * 0.3;
      ta.setXYZ(i, c.r * k, c.g * k, c.b * k);
    }
    ta.needsUpdate = true;
  };
  return { mesh, n, paint, atlas: A };
}
// 반사용 환경: 밤하늘, 조명 띠, 초록 바닥
export function envScene() {
  const s = new THREE.Scene();
  s.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(50, 16, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec3 p;void main(){float y=normalize(p).y;vec3 c=y<0.?mix(vec3(.16,.27,.10),vec3(.10,.19,.06),-y):mix(vec3(.26,.30,.40),vec3(.05,.08,.16),smoothstep(0.,.6,y));gl_FragColor=vec4(c,1.);}',
      }),
    ),
  );
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 17, 18) });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * PI * 2,
      b = new THREE.Mesh(new THREE.BoxGeometry(5, 1.3, 0.5), m);
    b.position.set(cos(a) * 30, 21, sin(a) * 24);
    b.lookAt(0, 0, 0);
    s.add(b);
  }
  return s;
}
