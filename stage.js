// 3D 화면: 선수, 카메라, 빛, 효과. 규칙은 sim.js에 있고 여기서는 보여 주기만 한다.
import * as THREE from 'three';
import { F } from './sim.js';
import { loadPeople, makePlayer } from './people.js';
import { buildArena, buildCrowd, envScene } from './arena.js';
import { CLUBS, gkKit } from './clubs.js';
const { sin, cos, PI, random, hypot, min, max, abs, exp } = Math,
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  C = (h) => new THREE.Color(h);
export const TEAMCOL = [CLUBS.home.col, CLUBS.away.col];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const canvas = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const BR = 0.21;
export const LINE = [
    ['bruno', 'arthur', 'robin', 'luna', 'leo'],
    ['rocky', 'oscar', 'jay', 'mia', 'victor'],
  ],
  NO = [
    [1, 4, 7, 8, 10],
    [1, 5, 7, 8, 9],
  ];
const LEFTY = { luna: 1, jay: 1 };
// ── 마무리 화면: 빛 번짐, 색 보정, 가장자리 어둡게 ──
function makePost(R) {
  const HF = THREE.HalfFloatType,
    mk = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false, ...o }),
    A = mk(4, 4, { samples: 4, depthBuffer: true }),
    B = [0, 1, 2].map(() => [mk(4, 4), mk(4, 4)]);
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
    sc = new THREE.Scene(),
    cm = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  q.frustumCulled = false;
  sc.add(q);
  const mat = (fs, u) =>
    new THREE.ShaderMaterial({
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 u;\n' + fs,
    });
  const br = mat(
    'uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)*p;c+=min(texture2D(t,u+o).rgb,vec3(9.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.95,1.9,l),1.);}',
    { t: { value: null }, p: { value: new THREE.Vector2() } },
  );
  const bl = mat(
    'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316;c+=(texture2D(t,u+d*3.23).rgb+texture2D(t,u-d*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}',
    { t: { value: null }, d: { value: new THREE.Vector2() } },
  );
  const fin = mat(
    `uniform sampler2D t,b0,b1,b2;uniform float e,v,a;vec3 fit(vec3 x){vec3 p=x*(x+.0245786)-.000090537,q=x*(.983729*x+.4329510)+.238081;return p/q;}
  vec3 aces(vec3 c){c*=e/.6;c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=fit(c);c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;return clamp(c,0.,1.);}
  void main(){vec3 c=texture2D(t,u).rgb+(texture2D(b0,u).rgb*.30+texture2D(b1,u).rgb*.34+texture2D(b2,u).rgb*.40);vec2 g=u-.5;c*=1.-v*smoothstep(.25,.95,dot(g,g)*2.);c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.07);c=mix(c,c*vec3(.96,1.,1.06),(1.-l)*.35);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(.41667))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;gl_FragColor=vec4(c,1.);}`,
    {
      t: { value: A.texture },
      b0: { value: B[0][0].texture },
      b1: { value: B[1][0].texture },
      b2: { value: B[2][0].texture },
      e: { value: 1 },
      v: { value: 0.34 },
      a: { value: 0 },
    },
  );
  const draw = (m, t) => {
    q.material = m;
    R.setRenderTarget(t);
    R.render(sc, cm);
  };
  let w = 0,
    h = 0;
  return {
    size(a, b) {
      w = a;
      h = b;
      A.setSize(w, h);
      B.forEach((x, i) => x.forEach((t) => t.setSize(max(2, w >> (i * 1 + 2)), max(2, h >> (i * 1 + 2)))));
    },
    render(s, c, ex) {
      R.setRenderTarget(A);
      R.render(s, c);
      const tm = R.toneMapping;
      R.toneMapping = THREE.NoToneMapping;
      let src = A.texture;
      B.forEach(([a, b], i) => {
        if (!i) {
          br.uniforms.t.value = src;
          br.uniforms.p.value.set(1 / w, 1 / h);
          draw(br, a);
        } else {
          bl.uniforms.t.value = src;
          bl.uniforms.d.value.set(0, 0);
          draw(bl, a);
        }
        for (let k = 0; k < 2; k++) {
          bl.uniforms.t.value = a.texture;
          bl.uniforms.d.value.set((k + 1) / a.width, 0);
          draw(bl, b);
          bl.uniforms.t.value = b.texture;
          bl.uniforms.d.value.set(0, (k + 1) / a.height);
          draw(bl, a);
        }
        src = a.texture;
      });
      fin.uniforms.e.value = ex;
      draw(fin, null);
      R.toneMapping = tm;
    },
    dispose() {
      A.dispose();
      B.flat().forEach((t) => t.dispose());
    },
  };
}
// 공: 오각형 12장, 육각형 20장
function ballTex(low) {
  const P = [],
    g = (1 + Math.sqrt(5)) / 2,
    n = (v) => {
      const l = hypot(...v);
      return v.map((x) => x / l);
    };
  for (const a of [-1, 1]) for (const b of [-g, g]) P.push(n([0, a, b]), n([a, b, 0]), n([b, 0, a]));
  const H = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) H.push(n([a, b, c]));
  for (const a of [-1 / g, 1 / g]) for (const b of [-g, g]) H.push(n([0, a, b]), n([a, b, 0]), n([b, 0, a]));
  const W = low ? 512 : 1024,
    HH = W / 2,
    col = document.createElement('canvas'),
    bmp = document.createElement('canvas');
  col.width = bmp.width = W;
  col.height = bmp.height = HH;
  const cx = col.getContext('2d'),
    bx = bmp.getContext('2d'),
    a = cx.createImageData(W, HH),
    b = bx.createImageData(W, HH);
  for (let y = 0; y < HH; y++)
    for (let x = 0; x < W; x++) {
      const th = ((y + 0.5) / HH) * PI,
        ph = ((x + 0.5) / W) * 2 * PI,
        d = [-cos(ph) * sin(th), cos(th), sin(ph) * sin(th)];
      let p = -1,
        p2 = -1;
      for (const v of P) {
        const k = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
        if (k > p) {
          p2 = p;
          p = k;
        } else if (k > p2) p2 = k;
      }
      let h = -1,
        h2 = -1;
      for (const v of H) {
        const k = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
        if (k > h) {
          h2 = h;
          h = k;
        } else if (k > h2) h2 = k;
      }
      const pd = Math.acos(min(1, p)) * 1.075,
        hd = Math.acos(min(1, h)),
        pen = pd < hd,
        seam = min(abs(pd - hd), pen ? 9 : Math.acos(min(1, h2)) - hd),
        i = (y * W + x) * 4,
        s = min(1, seam / 0.028);
      let c = pen ? [22, 28, 52] : [246, 247, 248];
      if (pen) {
        const w = max(0, min(1, (0.0185 - abs(seam - 0.06)) / 0.007));
        if (w) c = [22 + 210 * w, 28 + 32 * w, 52 + 8 * w];
      }
      const f = 0.62 + 0.38 * s;
      a.data.set([c[0] * f, c[1] * f, c[2] * f, 255], i);
      const q = s * 255;
      b.data.set([q, q, q, 255], i);
    }
  cx.putImageData(a, 0, 0);
  bx.putImageData(b, 0, 0);
  const t = new THREE.CanvasTexture(col),
    u = new THREE.CanvasTexture(bmp);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return [t, u];
}

export async function createStage(cv, onProgress = () => {}) {
  const phone = matchMedia('(pointer:coarse)').matches && min(screen.width, screen.height) < 560,
    low = phone && (navigator.hardwareConcurrency || 8) <= 4;
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  const EXP = 1.0;
  R.toneMappingExposure = EXP;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(36, 1, 0.3, 420);
  scene.fog = new THREE.Fog('#0f1830', 60, 260);
  await Promise.all([
    loadPeople((v) => onProgress(v * 0.3)),
    document.fonts?.load?.('700 40px "Barlow Condensed"').catch(() => {}),
  ]);
  {
    const pm = new THREE.PMREMGenerator(R);
    scene.environment = pm.fromScene(envScene(), 0.03).texture;
    scene.environmentIntensity = 0.62;
    pm.dispose();
  }
  // 조명탑 네 방향. 두 방향만 그림자를 만든다
  scene.add(new THREE.HemisphereLight('#b9ccf2', '#3a5a2a', 0.62));
  const DL = (c, i, x, y, z, sh) => {
    const l = new THREE.DirectionalLight(c, i);
    l.position.set(x, y, z);
    l.userData.o = V(x, y, z);
    if (sh) {
      l.castShadow = true;
      l.shadow.mapSize.set(sh, sh);
      l.shadow.bias = -0.0005;
      l.shadow.normalBias = 0.03;
      l.shadow.radius = 3;
    }
    scene.add(l, l.target);
    return l;
  };
  const key = DL('#fff3df', 2.5, -22, 34, 20, low ? 1024 : 2048),
    sun2 = DL('#e4eeff', 1.45, 24, 32, -16, low ? 0 : 1024),
    rim = DL('#dfeaff', 0.85, 18, 26, 26);
  DL('#fff0dc', 0.55, -20, 28, -24);
  const U = { time: { value: 0 }, joy: { value: 0.25 }, win: { value: -1 } };
  const AR = buildArena(scene, U, { low });
  onProgress(0.42);
  await new Promise((r) => setTimeout(r));
  // 공
  const [bt, bb] = ballTex(low),
    ball = new THREE.Mesh(
      new THREE.SphereGeometry(BR, 48, 32),
      new THREE.MeshPhysicalMaterial({
        map: bt,
        bumpMap: bb,
        bumpScale: 1.4,
        roughness: 0.38,
        clearcoat: 0.35,
        clearcoatRoughness: 0.3,
      }),
    );
  ball.castShadow = true;
  scene.add(ball);
  // 발밑 그늘
  const blobT = canvas(64, 64, (g) => {
      const q = g.createRadialGradient(32, 32, 1, 32, 32, 31);
      q.addColorStop(0, 'rgba(0,0,0,.62)');
      q.addColorStop(0.45, 'rgba(0,0,0,.30)');
      q.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
    }),
    NB = 31,
    blobs = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, toneMapped: false }),
      NB,
    );
  blobs.frustumCulled = false;
  blobs.renderOrder = 1;
  scene.add(blobs);
  // 선수
  const KM = [CLUBS.home, CLUBS.away];
  const selT = canvas(256, 256, (g) => {
    g.translate(128, 128);
    g.strokeStyle = '#fff';
    g.lineWidth = 11;
    g.beginPath();
    g.arc(0, 0, 92, 0, 7);
    g.stroke();
    g.globalAlpha = 0.35;
    g.lineWidth = 30;
    g.beginPath();
    g.arc(0, 0, 78, 0, 7);
    g.stroke();
    g.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      g.rotate(PI / 2);
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(-13, -104);
      g.lineTo(13, -104);
      g.lineTo(0, -124);
      g.fill();
    }
  });
  function makeChar(id, team, no, gk) {
    const p = makePlayer(id, { kit: gk ? gkKit(team, KM[1 - team]) : KM[team].kit, no, name: id, gk, low });
    scene.add(p.root);
    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.3).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({
        map: selT,
        color: TEAMCOL[team],
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    ring.position.y = 0.1;
    ring.renderOrder = 1;
    p.root.add(ring);
    const b = Object.fromEntries(p.bones.map((x) => [x.name, x]));
    let hold = 0;
    const L = LEFTY[id];
    const kick = (n, { speed = 1, fade = 0.14, from = 0, hold: h = false, mir = L, end, out, mask } = {}) => {
      hold = h ? 1 : 0;
      return p.act(n, { speed, fade, from, hold: h, mir: !!mir, end, out, mask });
    };
    return {
      root: p.root,
      tilt: p.tilt,
      ring,
      p,
      id,
      bones: { head: b.Head, hl: b.HandL, hr: b.HandR, fl: b.FootL, fr: b.FootR },
      type: id,
      team,
      gk,
      no,
      kick,
      play: kick,
      free() {
        hold = 0;
        p.over(null);
        p.stop(0.25);
      },
      over: (n) => p.over(n),
      get busy() {
        return p.busy;
      },
      update(dt, sp) {
        p.update(dt, sp, p.root.rotation.y);
      },
      set look(v) {
        p.look = v;
      },
      set idle(v) {
        p.idle = v;
      },
    };
  }
  const chars = [];
  for (const t of [0, 1])
    for (const [i, id] of LINE[t].entries()) {
      chars.push(makeChar(id, t, NO[t][i], !i));
      onProgress(0.42 + (0.38 * chars.length) / 10);
      await new Promise((r) => setTimeout(r));
    }
  const crowd = buildCrowd(R, scene, U, { low });
  crowd.paint(CLUBS.home.fan, CLUBS.away.fan);
  onProgress(0.95);
  await new Promise((r) => setTimeout(r));
  // 조종 표시: 머리 위 삼각형
  const mark = [0, 1].map((t) => {
    const s = new THREE.Shape(
        [
          [-0.3, 0.2],
          [0.3, 0.2],
          [0, -0.2],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
      ),
      m = new THREE.Mesh(
        new THREE.ShapeGeometry(s),
        new THREE.MeshBasicMaterial({ color: TEAMCOL[t], toneMapped: false, fog: false }),
      ),
      s2 = new THREE.Shape(
        [
          [-0.41, 0.265],
          [0.41, 0.265],
          [0, -0.285],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
      ),
      w = new THREE.Mesh(
        new THREE.ShapeGeometry(s2),
        new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false, fog: false }),
      );
    w.position.z = -0.01;
    m.add(w);
    scene.add(m);
    return m;
  });
  // 우승컵
  const silver = new THREE.MeshStandardMaterial({
      color: '#ffcf6b',
      metalness: 0.92,
      roughness: 0.24,
      envMapIntensity: 1.5,
      emissive: '#5a3600',
      emissiveIntensity: 0.55,
      side: THREE.DoubleSide,
    }),
    cup = new THREE.Group();
  cup.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0.36, 0],
          [0.38, 0.05],
          [0.36, 0.12],
          [0.27, 0.16],
          [0.16, 0.24],
          [0.095, 0.38],
          [0.12, 0.46],
          [0.1, 0.52],
          [0.17, 0.62],
          [0.33, 0.78],
          [0.45, 1.02],
          [0.5, 1.3],
          [0.49, 1.52],
          [0.54, 1.6],
          [0.52, 1.61],
          [0.45, 1.5],
          [0.4, 1.1],
          [0.2, 0.8],
          [0, 0.72],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        56,
      ),
      silver,
    ),
  );
  for (const e of [-1, 1]) {
    const cu = new THREE.CatmullRomCurve3([
      V(e * 0.4, 0.92, 0),
      V(e * 0.68, 0.98, 0),
      V(e * 0.8, 1.24, 0),
      V(e * 0.7, 1.5, 0),
      V(e * 0.5, 1.5, 0),
    ]);
    cup.add(new THREE.Mesh(new THREE.TubeGeometry(cu, 28, 0.04, 10), silver));
  }
  {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.46, 0.2, 40),
      new THREE.MeshStandardMaterial({ color: '#15181f', roughness: 0.3 }),
    );
    b.position.y = -0.1;
    cup.add(b);
  }
  cup.traverse((o) => {
    o.castShadow = true;
  });
  cup.position.set(0, 0.16, 5);
  cup.scale.setScalar(0.8);
  cup.visible = false;
  scene.add(cup);
  // 연습 목표, 공격 방향 화살표
  const spotG = new THREE.Group(),
    sm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { t: U.time },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float t;varying vec2 u;void main(){float a=pow(1.-u.y,2.2)*(.55+.18*sin(t*4.));gl_FragColor=vec4(vec3(1.,.78,.22)*a,a);}',
    });
  {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.2, 40, 1, true), sm);
    c.position.y = 1.6;
    spotG.add(c);
    const r = new THREE.Mesh(
      new THREE.PlaneGeometry(3, 3).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({ map: selT, color: '#ffcf4a', transparent: true, depthWrite: false, toneMapped: false }),
    );
    r.position.y = 0.05;
    spotG.add(r);
  }
  spotG.visible = false;
  scene.add(spotG);
  const arrow = new THREE.Group(),
    chev = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Shape(
        [
          [0, -1.1],
          [0.75, -1.1],
          [1.75, 0],
          [0.75, 1.1],
          [0, 1.1],
          [1, 0],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
      ),
      m = new THREE.Mesh(
        new THREE.ShapeGeometry(s).rotateX(-PI / 2),
        new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
      );
    m.position.x = i * 1.5;
    arrow.add(m);
    chev.push(m);
  }
  arrow.position.y = 0.06;
  arrow.visible = false;
  scene.add(arrow);
  let at0 = 0;
  // 입자: 잔디 조각, 색종이, 불꽃
  const N = 640,
    puff = canvas(64, 64, (g) => {
      const q = g.createRadialGradient(32, 32, 1, 32, 32, 31);
      q.addColorStop(0, 'rgba(255,255,255,1)');
      q.addColorStop(0.35, 'rgba(255,255,255,.55)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
    }),
    mkp = (map, o = {}) =>
      new THREE.InstancedMesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false, ...o }),
        N,
      ),
    pg = mkp(null),
    pr = mkp(puff, { opacity: 0.5 }),
    pa = mkp(puff, { blending: THREE.AdditiveBlending }),
    PM = [pg, pr, pa],
    Pt = Array.from({ length: N }, () => ({ l: 0, k: 0 })),
    O = new THREE.Object3D();
  for (const m of PM) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    O.scale.setScalar(0);
    O.updateMatrix();
    for (let i = 0; i < N; i++) {
      m.setMatrixAt(i, O.matrix);
      m.setColorAt(i, C('#fff'));
    }
    scene.add(m);
  }
  let pi = 0;
  const cT = new THREE.Color();
  // k: 0 종이처럼 도는 조각, 1 연기, 2 빛나는 불꽃
  const spawn = (x, y, z, o) => {
    const p = Pt[(pi = (pi + 1) % N)];
    Object.assign(
      p,
      {
        k: 1,
        x,
        y,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        g: 0,
        s: 0.4,
        l: 1,
        spin: 0,
        grow: 0,
        hdr: 1,
        rx: random() * 6,
        ry: random() * 6,
        c: '#fff',
      },
      o,
    );
    p.L = p.l;
    cT.set(p.c).multiplyScalar(p.hdr);
    PM[p.k].setColorAt(pi, cT);
    PM[p.k].instanceColor.needsUpdate = true;
  };
  const rings = [],
    shock = (x, y, z, c = '#fff') => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.86, 1, 64),
        new THREE.MeshBasicMaterial({
          color: C(c).multiplyScalar(1.8),
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      m.position.set(x, y, z);
      m.rotation.x = -PI / 2;
      scene.add(m);
      rings.push({ m, t: 0 });
    };
  const TURF = ['#3f6b24', '#54832f', '#2f5219', '#6b8f3f'];
  const FX = {
    dust(x, z, n = 6) {
      for (let i = 0; i < n; i++)
        spawn(x + (random() - 0.5) * 0.4, 0.1, z + (random() - 0.5) * 0.4, {
          k: 0,
          vx: (random() - 0.5) * 4.5,
          vy: 1.5 + random() * 2.6,
          vz: (random() - 0.5) * 4.5,
          g: 11,
          s: 0.05 + random() * 0.07,
          l: 0.4 + random() * 0.35,
          spin: 14,
          c: TURF[(random() * 4) | 0],
        });
      if (n > 4)
        for (let i = 0; i < 3; i++)
          spawn(x, 0.2, z, {
            vx: (random() - 0.5) * 2,
            vy: 0.5,
            vz: (random() - 0.5) * 2,
            s: 0.5,
            l: 0.5,
            grow: 1.4,
            c: '#93a67a',
            hdr: 0.5,
          });
    },
    fire(x, y, z) {
      const n = max(0.4, min(1, hypot(x - cp.x, y - cp.y, z - cp.z) / 15));
      for (let i = 0; i < 3; i++)
        spawn(x + (random() - 0.5) * 0.25, y + (random() - 0.5) * 0.25, z + (random() - 0.5) * 0.25, {
          k: 2,
          vx: (random() - 0.5) * 1.5,
          vy: 0.8 + random(),
          vz: (random() - 0.5) * 1.5,
          s: (0.34 + random() * 0.34) * n,
          l: 0.24 + random() * 0.2,
          grow: -0.85,
          hdr: 1.35,
          c: ['#ffb23a', '#ff6a1f', '#ff3b1f', '#ffe08a'][(random() * 4) | 0],
        });
      if (random() < 0.6)
        spawn(x, y, z, {
          k: 2,
          vx: (random() - 0.5) * 6,
          vy: random() * 5,
          vz: (random() - 0.5) * 6,
          g: 9,
          s: 0.075 * n,
          l: 0.6,
          hdr: 2.6,
          c: '#ffd27a',
        });
    },
    ember(x, z) {
      for (let i = 0; i < 2; i++)
        spawn(x + (random() - 0.5) * 0.5, 0.12 + random() * 0.3, z + (random() - 0.5) * 0.5, {
          k: 2,
          vx: (random() - 0.5) * 1.2,
          vy: 1 + random() * 1.6,
          vz: (random() - 0.5) * 1.2,
          s: 0.2 + random() * 0.18,
          l: 0.26 + random() * 0.22,
          grow: -0.8,
          hdr: 1.3,
          c: ['#ffb23a', '#ff6a1f', '#ffe08a'][(random() * 3) | 0],
        });
    },
    streak() {},
    confetti(x, z, cs) {
      for (let i = 0; i < 210; i++)
        spawn(x + (random() - 0.5) * 12, 5 + random() * 10, z + (random() - 0.5) * 14, {
          k: 0,
          vx: (random() - 0.5) * 6,
          vy: 2 + random() * 6,
          vz: (random() - 0.5) * 6,
          g: 6,
          s: 0.1 + random() * 0.1,
          l: 3.2 + random() * 2,
          spin: 7,
          c: cs[(random() * cs.length) | 0],
        });
    },
    shock,
    stars(x, y, z) {
      FX.dust(x, z, 8);
    },
  };
  // 공 뒤에 남는 빛줄기
  const TN = 26,
    trail = [],
    tg = new THREE.BufferGeometry(),
    tp0 = new Float32Array(TN * 6),
    ta = new Float32Array(TN * 2);
  tg.setAttribute('position', new THREE.BufferAttribute(tp0, 3).setUsage(THREE.DynamicDrawUsage));
  tg.setAttribute('a', new THREE.BufferAttribute(ta, 1).setUsage(THREE.DynamicDrawUsage));
  tg.setAttribute(
    'e',
    new THREE.BufferAttribute(
      new Float32Array(TN * 2).map((_, i) => (i % 2 ? -1 : 1)),
      1,
    ),
  );
  {
    const ix = [];
    for (let i = 0; i < TN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    tg.setIndex(ix);
  }
  const tm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { c: { value: C('#fff') }, o: { value: 0 } },
      vertexShader:
        'attribute float a,e;varying float v,w;void main(){v=a;w=e;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform vec3 c;uniform float o;varying float v,w;void main(){gl_FragColor=vec4(c*v*v*o*(1.-w*w)*1.35,1.);}',
    }),
    tmesh = new THREE.Mesh(tg, tm);
  tmesh.frustumCulled = false;
  scene.add(tmesh);
  let tOn = 0,
    tHot = 0;
  const stepTrail = (dt) => {
    const p = ball.position,
      h = trail[0];
    if (h && h.distanceTo(p) > 2.4) {
      trail.length = 0;
      tm.uniforms.o.value = 0;
    }
    if (!trail.length || (tOn && h.distanceTo(p) > 0.05)) {
      trail.unshift(p.clone());
      if (trail.length > TN) trail.pop();
    }
    tm.uniforms.o.value += (tOn - tm.uniforms.o.value) * min(1, dt * (tOn ? 12 : 5));
    tm.uniforms.c.value.set(tHot ? '#ff8a2a' : '#9fd0ff').multiplyScalar(tHot ? 1.5 : 0.75);
    tmesh.visible = tm.uniforms.o.value > 0.02;
    if (!tmesh.visible) return;
    const d = V(0, 0, 0),
      s = V(0, 0, 0),
      e = V(0, 0, 0);
    for (let i = 0; i < TN; i++) {
      const a = trail[min(i, trail.length - 1)],
        b = trail[min(i + 1, trail.length - 1)] || a,
        k = 1 - i / (TN - 1);
      d.copy(a).sub(b);
      e.copy(cam.position).sub(a);
      s.crossVectors(d, e);
      if (s.lengthSq() < 1e-8) s.set(0, 1, 0);
      s.normalize().multiplyScalar(BR * (tHot ? 1.25 : 0.85) * (0.06 + 0.94 * k) * api.big);
      tp0.set([a.x + s.x, a.y + s.y, a.z + s.z, a.x - s.x, a.y - s.y, a.z - s.z], i * 6);
      ta[i * 2] = ta[i * 2 + 1] = i < trail.length ? k : 0;
    }
    tg.attributes.position.needsUpdate = tg.attributes.a.needsUpdate = true;
  };
  const fxStep = (dt) => {
    for (let i = 0; i < N; i++) {
      const p = Pt[i];
      if (p.l <= 0) continue;
      p.l -= dt;
      p.vy -= p.g * dt;
      p.x += p.vx * dt;
      p.y = max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      if (p.spin) {
        p.vx *= 0.985;
        p.vz *= 0.985;
        if (p.vy < -2.6 && p.L > 2) p.vy = -2.6;
        if (p.y <= 0.06) p.spin *= 0.8;
      }
      const s =
        p.l <= 0
          ? 0
          : max(0, p.s + p.grow * (1 - p.l / p.L) * p.s) *
            min(1, p.l * 6) *
            max(0, min(1, (hypot(p.x - cp.x, p.y - cp.y, p.z - cp.z) - 2) / 2));
      O.position.set(p.x, p.y, p.z);
      if (p.k === 0) {
        p.rx += dt * p.spin;
        p.ry += dt * p.spin * 0.7;
        O.rotation.set(p.rx, p.ry, 0);
      } else O.quaternion.copy(cam.quaternion);
      O.scale.set(s, p.k === 0 && p.L > 2 ? s * 1.7 : s, s);
      O.updateMatrix();
      PM[p.k].setMatrixAt(i, O.matrix);
    }
    for (const m of PM) m.instanceMatrix.needsUpdate = true;
    for (let i = rings.length; i--;) {
      const r = rings[i];
      r.t += dt * 2.2;
      r.m.scale.setScalar(0.6 + r.t * 5);
      r.m.material.opacity = (1 - r.t) * 0.8;
      if (r.t > 1) {
        scene.remove(r.m);
        r.m.geometry.dispose();
        r.m.material.dispose();
        rings.splice(i, 1);
      }
    }
  };
  // ── 카메라 ──
  const cp = V(0, 30, 40),
    cl = V(0, 0, 0),
    tp = V(0, 30, 40),
    tl = V(0, 0, 0);
  let shake = 0,
    W = 1,
    H = 1,
    lift = 0,
    liftT = 0,
    side = 0,
    sideT = 0,
    liftM = 0,
    fov = 36,
    fovT = 36,
    hand = 1;
  let Q = 1,
    post = null,
    lv = 0;
  const okHF = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float');
  const size = () => {
    const r = cv.parentElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = r.width;
    H = r.height;
    const pr = min(devicePixelRatio || 1, W * H > 9e5 ? 1.5 : 2) * Q;
    R.setPixelRatio(pr);
    R.setSize(W, H, false);
    post?.size((W * pr) | 0, (H * pr) | 0);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
  };
  const usePost = (on) => {
    if (on && okHF && !post) {
      post = makePost(R);
      size();
    } else if (!on && post) {
      post.dispose();
      post = null;
    }
  };
  new ResizeObserver(size).observe(cv.parentElement);
  size();
  usePost(!low);
  const CAM = {
    match(x, z, zm = 1) {
      const a = W / H,
        k = (a < 1 ? 1.06 : max(1, 1.5 / a)) * zm,
        lim = a < 1 ? 15 : max(0, 9.5 - (a - 1.4) * 8),
        cx = max(-lim, min(lim, x * 0.82));
      hand = 0.6;
      tp.set(cx * 0.94, 13.4 * k, (22.6 + z * 0.2) * k);
      tl.set(cx, 0.4, -1.7 + z * 0.26);
      fovT = a < 1 ? 47 : 34;
    },
    behind(p, gx, gz = 0, d = 6.6, h = 3.7) {
      const a = Math.atan2(gx - p.x, gz - p.z),
        k = -Math.sign(p.z || 1) * Math.sign(gx) * 2.2;
      hand = 1;
      tp.set(p.x - sin(a) * d + cos(a) * k, h, p.z - cos(a) * d - sin(a) * k);
      tl.set(p.x + sin(a) * 7, 1.5, p.z + cos(a) * 7);
      fovT = W < H ? 60 : 42;
    },
    // 조준: 찬 선수 뒤에서 골대가 화면에 꽉 차게
    aim(p, s) {
      const D = max(5, abs(s * F.L - p.x) + 5.2),
        gz = p.z * 0.42,
        h = Math.atan((F.GW + 1.25) / hypot(D, gz)) * 2;
      hand = 0.35;
      const sd = p.z >= 0 ? 1 : -1,
        wd = W >= H;
      tp.set(p.x - s * 5.4, wd ? 3.1 : 2.9, p.z * 1.1 + sd * (wd ? 2.5 : 1.3));
      tl.set(s * F.L, wd ? 1.15 : 1.25, sd * (wd ? 0.9 : 0.2));
      fovT = max(20, min(W < H ? 82 : 50, (2 * Math.atan(Math.tan(h / 2) / (W / H)) * 180) / PI));
    },
    front(p, t, r = 5.7) {
      hand = 1.4;
      tp.set(p.x + sin(t) * r, 1.6, p.z + cos(t) * r);
      tl.set(p.x, 1.84, p.z);
      fovT = W < H ? 54 : 42;
    },
    hero(t, wide) {
      hand = 1;
      const v = W < H;
      if (wide) {
        tp.set(sin(t * 0.14) * 2.6, 2.6, v ? 16 : 12.6);
        tl.set(0, 1.75, 0);
        fovT = v ? 52 : 40;
      } else {
        const s = sin(t * 0.16);
        tp.set(s * 1.5, 1.55, 12.6);
        tl.set(s * 0.15, v ? 1.75 : 1.42, 3.4);
        fovT = v ? 66 : 34;
      }
    },
    goal(s, bz) {
      hand = 1;
      const k = bz > 0 ? -1 : 1;
      tp.set(s * (F.L - 3.4), 1.9, k * (F.GW + 4.6));
      tl.set(s * (F.L - 0.2), 1.25, -k * 0.7);
      fovT = W < H ? 74 : 50;
    },
    keeper(s) {
      hand = 0.5;
      tp.set(s * (F.L + 1.75), 2.5, 0);
      tl.set(s * (F.L - 9), 1.4, 0);
      fovT = W < H ? 84 : 60;
    },
    kick(s, z = 0, d = 9.5) {
      const w = W >= H;
      hand = 0.5;
      tp.set(s * (F.L - d - (w ? 3 : 6.5)), w ? 3.3 : 4.2, z * 0.4 + s * (w ? 2.6 : 0.9));
      tl.set(s * F.L, w ? 1.5 : 1.3, 0);
      fovT = w ? 42 : 60;
    },
    watch(x, y, z, b, f = 40) {
      hand = 1.2;
      tp.set(x, y, z);
      tl.set(b.x, max(0.8, b.y * 0.7), b.z);
      cl.lerp(tl, 0.35);
      cp.copy(tp);
      fovT = f;
    },
    rect(s) {
      const v = (y, z) => {
          const p = V(s * F.L, y, z).project(cam);
          return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H];
        },
        a = v(F.GH, F.GW),
        b = v(0, -F.GW);
      return { l: min(a[0], b[0]), r: max(a[0], b[0]), t: min(a[1], b[1]), b: max(a[1], b[1]) };
    },
    screen(x, y, z) {
      const p = V(x, y, z).project(cam);
      return p.z > 1 ? null : [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H];
    },
    cut() {
      cp.copy(tp);
      cl.copy(tl);
      fov = fovT;
      side = sideT;
      lift = liftT + liftM;
    },
    shake(v) {
      if (!calm) shake = v;
    },
    lift(v) {
      liftT = v;
    },
    menu(x, y) {
      sideT = x;
      liftM = y;
    },
    tp(x, y, z, lx, ly, lz, f, h = 1) {
      hand = h;
      tp.set(x, y, z);
      tl.set(lx, ly, lz);
      fovT = f;
    },
  };
  const view = (dt) => {
    const k = 1 - exp(-dt * 4.2),
      t = U.time.value;
    cp.lerp(tp, k);
    cl.lerp(tl, k);
    fov += (fovT - fov) * k;
    lift += (liftT + liftM - lift) * k;
    side += (sideT - side) * k;
    cam.fov = fov;
    if (abs(lift) > 0.004 || abs(side) > 0.004) cam.setViewOffset(W, H, W * side, H * lift, W, H);
    else if (cam.view) cam.clearViewOffset();
    cam.updateProjectionMatrix();
    cam.position.copy(cp);
    // 손으로 든 중계 카메라처럼 아주 조금 흔들린다
    if (!calm) {
      const d = cp.distanceTo(cl) * 0.0022 * hand;
      cam.position.x += (sin(t * 0.9) + sin(t * 2.3) * 0.4) * d;
      cam.position.y += (sin(t * 1.1 + 2) + sin(t * 2.7) * 0.35) * d * 0.7;
    }
    if (shake > 0.01) {
      cam.position.x += (random() - 0.5) * shake;
      cam.position.y += (random() - 0.5) * shake;
      shake *= exp(-dt * 7);
    }
    cam.lookAt(cl);
  };
  // 카메라 코앞이나 시선 한가운데를 막는 선수는 잠깐 숨긴다
  const ax = V(0, 0, 0),
    to = V(0, 0, 0),
    clearView = () => {
      ax.copy(cl).sub(cp).normalize();
      for (const c of chars) {
        to.set(c.root.position.x - cp.x, 1.4 - cp.y, c.root.position.z - cp.z);
        const l = to.length(),
          a = to.dot(ax),
          side = Math.sqrt(max(0, l * l - a * a));
        c.tilt.visible = c.gk ? l > 1.1 : l > 2.3 && !(a > 0 && a < 4.4 && side < 0.95);
      }
    };
  const sq = new THREE.Vector3(),
    fitShadow = () => {
      const d = cp.distanceTo(cl),
        h = d < 9 ? 9 : d < 18 ? 16 : 28;
      for (const l of [key, sun2]) {
        if (!l.castShadow) continue;
        const c = l.shadow.camera;
        if (c.right !== h) {
          Object.assign(c, { left: -h, right: h, top: h * 0.8, bottom: -h * 0.8, near: 4, far: 96 });
          c.updateProjectionMatrix();
        }
        const st = h / 16;
        sq.set(Math.round((h > 20 ? 0 : cl.x) / st) * st, 0, Math.round((h > 20 ? 0 : cl.z) / st) * st);
        l.target.position.copy(sq);
        l.position.copy(l.userData.o).add(sq);
      }
    };
  // 공 그리기. in: 손에 든 공의 위치
  const last = V(0, 0, 0);
  let spinAxis = V(1, 0, 0),
    inHand = 0;
  const bp = V(0, 0, 0),
    h1 = V(0, 0, 0),
    h2 = V(0, 0, 0);
  const drawBall = (b, dt, big, hc) => {
    bp.set(b.x, max(b.y - 0.11 * max(0, 1 - b.y), BR * big), b.z);
    if (hc) {
      hc.bones.hl.getWorldPosition(h1);
      hc.bones.hr.getWorldPosition(h2);
      h1.lerp(h2, 0.5);
      hc.root.getWorldDirection(h2);
      h1.addScaledVector(h2, 0.13);
      h1.y = max(h1.y, BR);
      inHand = min(1, inHand + dt * 9);
    } else inHand = max(0, inHand - dt * 9);
    if (inHand > 0 && hc) bp.lerp(h1, inHand);
    const dx = bp.x - last.x,
      dz = bp.z - last.z,
      d = hypot(dx, dz);
    if (d > 0.001 && d < 4 && !hc) {
      spinAxis.set(dz / d, 0, -dx / d);
      ball.rotateOnWorldAxis(spinAxis, (d / BR / big) * (b.y > 0.6 ? 0.35 : 1));
    }
    ball.position.copy(bp);
    last.copy(bp);
    const s = ball.scale.x + (big - ball.scale.x) * min(1, dt * 8);
    ball.scale.setScalar(s);
  };
  // 느린 기기에서는 단계별로 가볍게
  let ft = 0,
    fn = 0;
  const pace = (dt) => {
    if (dt > 0.2 || document.hidden) return;
    ft += dt;
    if (++fn < 50) return;
    const a = ft / fn;
    ft = fn = 0;
    if (a > 0.03 && lv < 5) {
      lv++;
      if (lv === 1) {
        sun2.castShadow = false;
      } else if (lv === 2) usePost(false);
      else if (lv === 4) (key.shadow.mapSize.set(1024, 1024), key.shadow.map?.dispose(), (key.shadow.map = null));
      else Q *= 0.8;
      if (lv === 1)
        scene.traverse((o) => {
          if (o.material) o.material.needsUpdate = true;
        });
      size();
    }
  };
  const FT = V(0, 0, 0),
    setBlob = (i, x, z, h, s) => {
      const k = max(0, 1 - h / 1.2);
      O.position.set(x, 0.088 + i * 0.0002, z);
      O.rotation.set(0, 0, 0);
      O.scale.set(s * (1 + h * 0.4), 1, s * (1 + h * 0.4) * (k > 0 ? 1 : 0));
      O.updateMatrix();
      blobs.setMatrixAt(i, O.matrix);
    };
  const stepBlobs = () => {
    let n = 0;
    for (const c of chars) {
      const v = c.root.visible;
      for (const f of [c.bones.fl, c.bones.fr]) {
        if (v) {
          f.getWorldPosition(FT);
          setBlob(n++, FT.x, FT.z, max(0, FT.y - 0.1), 0.95);
        } else setBlob(n++, 0, 0, 9, 0);
      }
      if (v) {
        c.p.bones[0].getWorldPosition(FT);
        setBlob(n++, FT.x, FT.z, max(0, FT.y - 1.1), 1.9);
      } else setBlob(n++, 0, 0, 9, 0);
    }
    setBlob(n, ball.position.x, ball.position.z, max(0, ball.position.y - BR), ball.visible ? 0.8 * api.big : 0);
    blobs.instanceMatrix.needsUpdate = true;
  };
  // 동작 이름 → 실제 동작
  const MV = {
    pass: ['pass', { speed: 1.35, from: 0.26, fade: 0.06, out: 0.3, end: 1.05 }],
    kick: ['shoot', { speed: 1.25, from: 0.44, fade: 0.06, out: 0.32, end: 1.3 }],
    super: ['shoot2', { speed: 1.1, from: 0.16, fade: 0.06, out: 0.32 }],
    over: ['over', { speed: 0.95, fade: 0.07 }],
    throw: ['throw', { fade: 0.04 }],
    head: ['header', { speed: 1.05, fade: 0.06 }],
    tackle: ['tackle', { speed: 1.15, fade: 0.07 }],
    slide: ['tackle', { speed: 0.8, from: 0.1, fade: 0.05, mir: false }],
    wrong: ['fall', { speed: 1.05, fade: 0.09, end: 0.36, out: 0.3, mir: false }],
  };
  const api = {
    pace,
    get light() {
      return lv;
    },
    R,
    scene,
    cam,
    chars,
    ball,
    FX,
    CAM,
    U,
    mark,
    goals: AR.goals,
    crowd,
    arena: AR,
    clubs: KM,
    // 바뀐 것만 다시 그린다
    dress(a, b, sq) {
      const key = [a.ab, b.ab, JSON.stringify(sq)].join();
      if (key === api._k) return;
      api._k = key;
      KM[0] = a;
      KM[1] = b;
      TEAMCOL[0] = a.col;
      TEAMCOL[1] = b.col;
      chars.forEach((c, i) => {
        const nm = sq[c.team][i % 5],
          k = [c.gk ? (c.team ? 'g1' : b.ab === 'THU' ? 'g2' : 'g0') : KM[c.team].ab, nm].join();
        if (c.kk !== k) {
          c.kk = k;
          c.p.setKit(c.gk ? gkKit(c.team, KM[1 - c.team]) : KM[c.team].kit, c.no, nm);
        }
        c.ring.material.color.set(TEAMCOL[c.team]);
      });
      mark.forEach((m, t) => m.material.color.set(TEAMCOL[t]));
      if (crowd.key !== a.ab + b.ab) {
        crowd.key = a.ab + b.ab;
        crowd.paint(a.fan, b.fan);
      }
    },
    // 경기장 큰 화면. a가 없으면 GOAL!
    screen(a, b, sc) {
      AR.big({ c0: TEAMCOL[0], c1: TEAMCOL[1], ...(a ? { a, b, s: sc.join(' - ') } : { t: 'GOAL!' }) });
    },
    ghost(k, v) {
      const r = chars[k].p.body;
      r.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material,
          t = v < 1;
        if (m.transparent !== t) {
          m.transparent = t;
          m.needsUpdate = true;
        }
        m.opacity = v;
        o.renderOrder = t ? 3 : 0;
        o.castShadow = !t;
      });
    },
    joy(v, t = -1) {
      U.joy.value = v;
      U.win.value = t;
    },
    trophy(v) {
      cup.visible = !!v;
    },
    spot(x, z) {
      spotG.visible = x != null;
      if (x != null) spotG.position.set(x, 0, z);
    },
    arrow(s, c) {
      at0 = 3;
      arrow.visible = true;
      arrow.rotation.y = s > 0 ? 0 : PI;
      arrow.position.x = s * 2;
      chev.forEach((m) => m.material.color.set(c));
    },
    chaos(ev) {
      AR.ice(ev === 'ice' ? 1 : 0);
      ball.material.color.set(ev === 'gold' ? '#ffc53a' : '#fff');
      ball.material.metalness = ev === 'gold' ? 0.8 : 0;
      ball.material.roughness = ev === 'gold' ? 0.22 : 0.38;
      api.big = ev === 'giant' ? 2.3 : 1;
      api.head = ev === 'bighead' ? 1.75 : 1;
    },
    big: 1,
    head: 1,
    // 경기 상태를 화면에 옮긴다
    sync(S, dt) {
      let holder = null;
      const sp0 = (p) => hypot(p.vx, p.vz);
      const b = S.ball,
        thr = S.sp?.type === 'throw' && S.phase !== 'ask';
      for (const p of S.P) {
        const c = chars[p.k],
          a = p.act;
        c.root.position.x = p.x;
        c.root.position.z = p.z;
        c.root.rotation.y = p.face;
        c.look = ball.position;
        if (a && a !== c.last) {
          c.last = a;
          const m = MV[a.n];
          if (a.n === 'hit') {
            const q = c.kick('fall', { speed: 1.25, fade: 0.08, end: 0.56, out: 0.1, mir: false });
            q.next = ['tackle', { from: 0.52, speed: 0.85, fade: 0.14 }];
            FX.dust(p.x, p.z, 8);
          } else if (m) c.kick(...m);
          if (a.n === 'tackle') FX.dust(p.x, p.z, 9);
          if (a.n === 'slide') FX.dust(p.x, p.z, 12);
          if (a.n === 'spin') FX.dust(p.x, p.z, 5);
        }
        if (a?.n === 'spin' && a.t < 0.42) c.root.rotation.y += ((a.s * a.t) / 0.42) * PI * 2;
        if (p.slide > 0 && random() < dt * 40) FX.dust(p.x, p.z, 2);
        if (S.hot?.[p.t] > 0 && sp0(p) > 3 && random() < dt * 22) FX.ember(p.x, p.z);
        let rz = 0,
          y = 0,
          wz = 0,
          rx = 0;
        if (a?.n === 'slide' && a.t < 0.62) {
          const u = sin(min(1, a.t / 0.62) * PI);
          rx = -0.22 * u;
          y = -0.05 * u;
        }
        if (a?.n === 'head' && a.t < 0.7) y = sin(min(1, a.t / 0.62) * PI) * 0.62;
        const d = p.dive;
        if (d && d.react <= 0) {
          const go = min(1, (0.32 - max(-0.5, d.T) + 0.3) / 0.35),
            dz = d.z - p.z,
            sd = Math.sign((d.side ??= dz || 1)),
            u = max(0, min(1, go));
          if (!c.dv) {
            c.dv = 1;
            c.kick(abs(dz) < 0.9 && !d.fast ? (d.y > 1.4 ? 'catchhi' : 'catchlo') : 'dive', {
              fade: 0.06,
              hold: true,
              mir: false,
            });
            c.flat = abs(dz) >= 0.9 || d.fast;
            c.d0 = min(2.3, abs(dz) * 0.95);
          }
          if (c.flat) {
            rz = sd * u * 1.22;
            wz = -sd * u * c.d0;
            y =
              max(0.12, min(1.5, d.y - 0.55)) * sin(min(1, u) * PI * 0.5) * (d.T < -0.1 ? max(0, 1 + (d.T + 0.1) * 3) : 1) +
              0.1 * u;
          }
        } else if (c.dv) {
          c.dv = 0;
          c.free();
        }
        c.tilt.position.y += (y - c.tilt.position.y) * min(1, dt * 22);
        {
          const q = min(1, dt * 22);
          c.tilt.position.x += (-wz * sin(p.face) - c.tilt.position.x) * q;
          c.tilt.position.z += (wz * cos(p.face) - c.tilt.position.z) * q;
        }
        const kx = min(1, dt * 20),
          tz = rz * (Math.sign(sin(p.face)) || 1);
        c.tilt.rotation.x += (rx - c.tilt.rotation.x) * kx;
        c.tilt.rotation.z += (tz - c.tilt.rotation.z) * kx;
        const own = b.owner === p.k && !b.shot,
          ht = thr && S.sp.k === p.k && own,
          hg = own && !p.i;
        if (ht || hg) holder = c;
        const w = ht ? 'throwhold' : hg && !c.dv ? 'hug' : null;
        if (w !== c.ow) {
          c.ow = w;
          c.over(w);
        }
        if (p.off && !c.sit) {
          c.sit = 1;
          c.kick('sad', { hold: true });
        } else if (!p.off && c.sit) {
          c.sit = 0;
          c.free();
        }
        const sp = hypot(p.vx, p.vz);
        c.idle = c.gk ? (S.phase === 'play' || S.phase === 'ask' || b.shot ? 'gk' : 'stand') : 'ready';
        c.update(dt, S.phase === 'play' || S.phase === 'kick' || p.run ? sp : 0);
        c.p.headScale = api.head;
        if (sp > 7.6 && random() < dt * 6) FX.dust(p.x, p.z, 2);
        const on = S.ctrl[p.t] === p.i && S.level[p.t] === 'human' && S.phase !== 'goal' && S.phase !== 'end';
        c.ring.material.opacity = on ? 0.95 : 0;
        c.ring.visible = on;
        if (on) c.ring.rotation.y += dt * 0.9;
      }
      for (const t of [0, 1]) {
        const p = S.P[t * (S.P.length / 2) + S.ctrl[t]],
          m = mark[t];
        m.visible = S.level[t] === 'human' && (S.phase === 'play' || S.phase === 'kick');
        m.position.set(p.x, 2.95 + sin(U.time.value * 5) * 0.06, p.z);
        m.quaternion.copy(cam.quaternion);
      }
      drawBall(b, dt, api.big, holder);
      const k = b.shot?.kind;
      const on = b.shot && k !== 'weak' ? 1 : 0;
      if ((on || S.hot?.[b.last] > 0) && !tOn) trail.length = 0;
      tOn = on || S.hot?.[b.last] > 0 ? 1 : 0;
      if (tOn) tHot = on ? (k === 'super' || k === 'ace' ? 1 : 0) : 1;
      if (on && tHot) FX.fire(ball.position.x, ball.position.y, ball.position.z);
    },
    drawBall(b, dt) {
      drawBall(b, dt, api.big);
    },
    net(s, y, z) {
      Object.assign(AR.goals[s > 0 ? 1 : 0].userData, { hit: 1, hy: y, hz: z });
    },
    render(dt) {
      U.time.value += dt;
      if (cup.visible) cup.rotation.y += dt * 0.7;
      if (at0 > 0) {
        at0 -= dt;
        chev.forEach((m, i) => (m.material.opacity = min(0.85, at0) * (0.35 + 0.65 * max(0, sin(U.time.value * 7 - i * 1.1)))));
        if (at0 <= 0) arrow.visible = false;
      }
      AR.step(dt);
      if (AR.shell) AR.shell.visible = lv < 2 && !phone && cp.y < 6.5 && cp.distanceTo(cl) < 17;
      stepTrail(dt);
      stepBlobs();
      fxStep(dt);
      view(dt);
      clearView();
      if (api.dry) return;
      fitShadow();
      for (const g of AR.goals) {
        const s = g.position.x > 0 ? 1 : -1,
          q = cam.position,
          hid = q.x * s > F.L + 0.2 && q.x * s < F.L + 3.2 && abs(q.z) < F.GW + 1.2 && cl.x * s < F.L;
        for (const n of g.userData.nets) n.visible = !hid;
      }
      for (const m of mark)
        if (m.visible) {
          m.quaternion.copy(cam.quaternion);
          m.scale.setScalar(max(0.22, min(1.1, (m.position.distanceTo(cam.position) * fov) / 950)));
          m.position.y -= (1 - min(1, m.scale.x)) * 0.32;
        }
      post ? post.render(scene, cam, EXP) : (R.setRenderTarget(null), R.render(scene, cam));
    },
  };
  onProgress(1);
  return api;
}
