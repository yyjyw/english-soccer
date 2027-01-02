// 3D 화면: 선수, 카메라, 빛, 효과. 규칙은 sim.js에 있고 여기서는 보여 주기만 한다.
import {composition} from './broadcast.js';
import * as THREE from 'three';
import { F, SPOT, N as TEAM } from './sim.js';
import * as People from './people.js';
import { drive } from './anim.js';
import { cameraMode, createMatchFramer } from './match-camera.js';
import { buildArena, buildCrowd, envScene } from './arena.js';
import { CLUBS, gkKit } from './clubs.js';
import { underRoof } from './sun.js';
import { makePost } from './post.js';
const { loadPeople, makePlayer } = People;
const { sin, cos, PI, random, hypot, min, max, abs, exp, floor } = Math,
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
// 선발 22명 모두 다른 골격과 얼굴을 쓴다. 교체 선수도 등번호를 따라간다.
export const LINE = [
    ['bruno', 'arthur', 'robin', 'oscar', 'rocky', 'victor', 'jay', 'theo', 'nari', 'minho', 'joon'],
    ['hugo', 'dante', 'kofi', 'mia', 'emil', 'tariq', 'leo', 'luna', 'ravi', 'finn', 'zoe'],
  ],
  RESERVE = { 12: 'finn', 14: 'sora', 15: 'hugo', 16: 'ella', 18: 'leo' },
  NO = [
    [1, 2, 4, 5, 3, 6, 8, 7, 11, 10, 9],
    [1, 5, 7, 8, 9, 2, 3, 4, 6, 10, 11],
  ],
  // 왼발잡이인 자리
  LEFTY = [
    [3, 6],
    [2, 7],
  ];
/* 기기 단계. px 그리는 점의 수(만), sh 그림자 크기, lod 선수 단순화 치우침 */
const TIER = {
  low: { i: 0, px: 85, sh: 1024, lod: 1, post: { samples: 0, bloom: 0, dof: false } },
  mid: { i: 1, px: 150, sh: 2048, lod: 0.35, post: { samples: 2, bloom: 4, from: 4, dof: true } },
  high: { i: 2, px: 260, sh: 2048, lod: 0, post: { samples: 4, bloom: 5, from: 2, dof: true } },
};
function guessTier(R, phone) {
  const w = new URLSearchParams(location.search).get('q');
  if (TIER[w]) return w;
  const x = R.getContext().getExtension('WEBGL_debug_renderer_info'),
    g = x ? R.getContext().getParameter(x.UNMASKED_RENDERER_WEBGL) : '',
    cores = navigator.hardwareConcurrency || 8,
    mem = navigator.deviceMemory || 8,
    touch = matchMedia('(pointer:coarse)').matches;
  if (/Mali-(4|T|G3|G5[0-27])|Adreno.*? [3-5]\d\d|Adreno.*? 6[01]\d|PowerVR/i.test(g) || (touch && (cores <= 4 || mem <= 3)))
    return 'low';
  if (/Adreno.*? (7[4-9]|8)\d|Mali-G7(1[05]|2)|Immortalis|Xclipse 9|Apple/i.test(g)) return 'high';
  return touch || phone || /Intel.*(HD|UHD)|SwiftShader|llvmpipe/i.test(g) ? 'mid' : 'high';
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
    probe = { getContext: () => gl0 },
    gl0 = document.createElement('canvas').getContext('webgl2') || { getExtension: () => null };
  let tier = guessTier(probe, phone),
    auto = true;
  gl0.getExtension('WEBGL_lose_context')?.loseContext();
  const low = tier === 'low';
  // low 는 후처리 없이 바로 그리므로 화면 자체의 계단 없애기를 쓴다
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: low, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  const EXP = 1.0;
  R.toneMappingExposure = EXP;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(36, 1, 0.3, 480);
  scene.fog = new THREE.FogExp2('#adcae0', 0.0054);
  await Promise.all([
    loadPeople((v) => onProgress(v * 0.3)),
    document.fonts?.load?.('700 40px "Barlow Condensed"').catch(() => {}),
  ]);
  {
    const pm = new THREE.PMREMGenerator(R);
    scene.environment = pm.fromScene(envScene(), 0.03,0.1,100,{size: phone||low?64:128}).texture;
    scene.environmentIntensity = 0.5;
    pm.dispose();
  }
  // 야간 조명탑 네 방향. 가장 센 하나만 진짜 그림자를 만들고 나머지 셋의 그림자는 잔디 위에 옅게 그린다
  scene.add(new THREE.HemisphereLight('#bacff5', '#486038', 0.44));
  const DL = (c, i, x, y, z, sh) => {
    const l = new THREE.DirectionalLight(c, i);
    l.position.set(x, y, z);
    l.userData.o = V(x, y, z);
    if (sh) {
      l.castShadow = true;
      l.shadow.mapSize.set(sh, sh);
      l.shadow.bias = -0.0004;
      l.shadow.normalBias = 0.03;
      l.shadow.radius = 2.6;
    }
    scene.add(l, l.target);
    return l;
  };
  const key = DL('#fff1d8', 4.25, -22, 38, -27, TIER[tier].sh),
    soft = [DL('#c6ddff', 1.64, 22, 22, 31), DL('#e6efff', 0.48, 22, 30, -27), DL('#ffeed8', 0.55, -22, 32, 26)];
  // 강한 슛의 공이 잔디와 선수를 비추는 빛. 도중에 더하면 셰이더를 다시 만들어 멈칫하므로 처음부터 둔다
  const glow = low ? null : new THREE.PointLight('#ff9a3a', 0, 16, 1.6);
  if (glow) scene.add(glow);
  const U = { day: { value: 1 }, time: { value: 0 }, joy: { value: 0.25 }, win: { value: -1 } };
  const AR = buildArena(scene, U, { low });
  underRoof(AR.grass.ground.material, U.day);
  if (AR.shell) underRoof(AR.shell.material, U.day);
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
  underRoof(ball.material, U.day);
  ball.castShadow = ball.receiveShadow = true;
  scene.add(ball);
  AR.ball = ball;
  // Draw a narrow marker only at pixels where another opaque object is
  // between the viewer and the near surface of the ball. No depth readback.
  const locator = new THREE.Mesh(ball.geometry,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,depthFunc:THREE.GreaterDepth,
    vertexShader:`varying float angle;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        angle=dot(normalize(normalMatrix*normal),normalize(-pos.xyz));
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`varying float angle;
      void main(){
        float rim=smoothstep(.04,.24,angle)*(1.-smoothstep(.46,.62,angle));
        gl_FragColor=vec4(1.,.92,.62,rim*.84);
      }`
  }));
  ball.add(locator);
  locator.visible=false;
  locator.renderOrder=6;
  // 발밑 그늘
  const blobT = canvas(64, 64, (g) => {
      const q = g.createRadialGradient(32, 32, 1, 32, 32, 31);
      q.addColorStop(0, 'rgba(0,0,0,.62)');
      q.addColorStop(0.45, 'rgba(0,0,0,.30)');
      q.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
    }),
    NB = TEAM * 6 + 1,
    blobs = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({
        map: blobT,
        opacity: low ? 0.7 : 1,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
      NB,
    );
  blobs.frustumCulled = false;
  blobs.renderOrder = 1;
  scene.add(blobs);
  // 조명탑이 여럿이라 선수마다 별 모양으로 갈라지는 옅은 그림자
  const fanT = canvas(64, 128, (g) => {
      const s = (x, y, rx, ry, a) => {
        const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        q.addColorStop(0, `rgba(0,0,0,${a})`);
        q.addColorStop(0.5, `rgba(0,0,0,${a * 0.62})`);
        q.addColorStop(1, 'rgba(0,0,0,0)');
        g.save();
        g.translate(x, y);
        g.scale(rx, ry);
        g.fillStyle = q;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
      };
      s(25, 100, 8, 30, 0.75);
      s(39, 100, 8, 30, 0.75);
      s(32, 58, 17, 34, 0.7);
      s(32, 22, 11, 15, 0.5);
    }),
    fan = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({
        map: fanT,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        opacity: 0.06,
      }),
      TEAM * 6,
    );
  fan.frustumCulled = false;
  fan.renderOrder = 1;
  scene.add(fan);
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
  const MVF = { shoot2: 'shoot', over: 'shoot2', header: 'cheer', throw: 'pass', tackle: 'fall' };
  // 화면 밖 선수는 그리지 않도록 몸을 감싸는 공을 달아 준다. LOD 로 몸이 바뀌면 다시 부른다
  const bound = (p) =>
    p.body.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.boundingSphere ??= new THREE.Sphere();
        o.boundingSphere.set(V(0, 0.9, 0), 1.9);
        o.frustumCulled = true;
      }
    });
  function makeChar(id, team, no, gk, lefty = false) {
    const p = makePlayer(id, {
      kit: gk ? gkKit(team, KM[1 - team]) : KM[team].kit,
      no,
      name: id,
      gk,
      low: tier !== 'high',
      tier,
      lod: true,
    });
    p.body.traverse(o => { if (o.isSkinnedMesh) underRoof(o.material, U.day); });
    bound(p);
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
    const L = lefty;
    const kick = (n, { speed = 1, fade = 0.14, from = 0, hold: h = false, mir = L, end, out, mask } = {}) => {
      hold = h ? 1 : 0;
      if (People.clips && !People.clips[n]) n = MVF[n] || 'stand';
      return p.act(n, { speed, fade, from, hold: h, mir: !!mir, end, out, mask });
    };
    return {
      root: p.root,
      tilt: p.tilt,
      ring,
      p,
      id,
      pose: {},
      driver: { lefty, ball: ball.position },
      lod: 0,
      vis: true,
      skip: 0,
      bones: { head: b.Head, hl: b.HandL, hr: b.HandR, fl: b.FootL, fr: b.FootR },
      type: id,
      team,
      gk,
      no,
      kick,
      play: kick,
      free() {
        hold = 0;
        p.anim.vel = p.anim.d = p.anim.ball = null;
        p.anim.lod = 0;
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
    for (let i = 0; i < TEAM; i++) {
      chars.push(makeChar(LINE[t][i], t, NO[t][i], !i, LEFTY[t].includes(i)));
      onProgress(0.42 + (0.38 * chars.length) / (TEAM * 2));
      if (i & 1) await new Promise((r) => setTimeout(r));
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
  const N = 760,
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
  // 충격 고리. o: d 향하는 방향(없으면 바닥에 눕는다), s 크기, l 걸리는 시간
  const ringT = canvas(256, 256, (g) => {
      const q = g.createRadialGradient(128, 128, 0, 128, 128, 126);
      for (const [k, a] of [
        [0, 0],
        [0.62, 0],
        [0.84, 0.16],
        [0.93, 0.6],
        [0.965, 1],
        [0.985, 0.55],
        [1, 0],
      ])
        q.addColorStop(k, `rgba(255,255,255,${a})`);
      g.fillStyle = q;
      g.fillRect(0, 0, 256, 256);
    }),
    ringG = new THREE.PlaneGeometry(2, 2),
    rings = [],
    shock = (x, y, z, c = '#fff', { d, s = 5, l = 0.45, a = 0.8 } = {}) => {
      const m = new THREE.Mesh(
        ringG,
        new THREE.MeshBasicMaterial({
          map: ringT,
          color: C(c).multiplyScalar(2.6),
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      m.position.set(x, y, z);
      if (d) m.lookAt(x + d.x, y + d.y, z + d.z);
      else m.rotation.x = -PI / 2;
      m.scale.setScalar(0.01);
      scene.add(m);
      rings.push({ m, t: 0, s, l, a });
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
          s: 0.022 + random() * 0.047,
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
  // 공 뒤에 남는 빛줄기. 강한 슛에는 공을 감고 도는 가는 줄기 두 가닥이 더 붙는다
  const TN = low ? 28 : 46,
    trail = [],
    HOT = [
      { c: '#9fd0ff', k: 0.75, w: 0.85, len: 9 },
      { c: '#ff8a2a', k: 1.5, w: 1.25, len: 12 },
      { c: '#ff7a1c', k: 2.6, w: 1.7, len: 20, h: ['#ffd36a', '#ff4a2a'] },
      { c: '#ffd257', k: 3.2, w: 2.1, len: 30, h: ['#7fe6ff', '#ff8be0'] },
      { c: '#45edff', k: 3.2, w: 2.1, len: 32, h: ['#fff2ac', '#38eede'] },
    ];
  const ribbon = () => {
    const g = new THREE.BufferGeometry(),
      P = new Float32Array(TN * 6),
      a = new Float32Array(TN * 2),
      ix = [];
    g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('a', new THREE.BufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute(
      'e',
      new THREE.BufferAttribute(
        a.map((_, i) => (i % 2 ? -1 : 1)),
        1,
      ),
    );
    for (let i = 0; i < TN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(ix);
    const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { c: { value: C('#fff') }, o: { value: 0 }, w: { value: 0 } },
        vertexShader:
          'attribute float a,e;varying float v,q;void main(){v=a;q=e;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
        // 가운데는 흰빛, 가장자리로 갈수록 색이 짙다
        fragmentShader:
          'uniform vec3 c;uniform float o,w;varying float v,q;void main(){float r=1.-q*q,k=r*r*v*v;gl_FragColor=vec4((c*k+vec3(1.,.96,.88)*w*pow(r,9.)*v*v*v)*o*1.35,1.);}',
      }),
      o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.visible = false;
    o.renderOrder = 4;
    scene.add(o);
    return { g, m, o, P, a };
  };
  const RB = [ribbon(), ribbon(), ribbon()];
  // 공 둘레의 별빛
  const starT = canvas(128, 128, (g) => {
      g.translate(64, 64);
      const q = g.createRadialGradient(0, 0, 1, 0, 0, 62);
      q.addColorStop(0, 'rgba(255,255,255,1)');
      q.addColorStop(0.18, 'rgba(255,255,255,.42)');
      q.addColorStop(0.5, 'rgba(255,255,255,.08)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(-64, -64, 128, 128);
      for (let i = 0; i < 3; i++) {
        const l = i ? 40 : 63,
          w = i ? 1.4 : 2.4;
        g.save();
        g.rotate(i * 1.05);
        for (const s of [1, -1]) {
          const h = g.createLinearGradient(0, 0, l * s, 0);
          h.addColorStop(0, 'rgba(255,255,255,.8)');
          h.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = h;
          g.beginPath();
          g.moveTo(0, -w);
          g.lineTo(l * s, 0);
          g.lineTo(0, w);
          g.fill();
        }
        g.restore();
      }
    }),
    star = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: starT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      }),
    );
  star.visible = false;
  star.renderOrder = 5;
  scene.add(star);
  let tOn = 0,
    tHot = 0,
    tO = 0,
    tW = 0;
  const td = V(0, 0, 0),
    ts = V(0, 0, 0),
    te = V(0, 0, 0),
    tq = V(0, 0, 0),
    t2 = V(0, 0, 0);
  const stepTrail = (dt) => {
    const p = ball.position,
      H = HOT[tHot];
    if (trail[0] && trail[0].distanceTo(p) > 7) {
      trail.length = 0;
      tO = 0;
    }
    if (tOn && dt > 0) {
      // 화면이 느려도 매듭 간격이 고르게, 한 번에 길게 움직이면 사이를 채운다
      const gap = H.len / TN,
        h = trail[0];
      if (!h) trail.unshift(Object.assign(p.clone(), { s: 0 }));
      else {
        const d = h.distanceTo(p),
          n = min(12, floor(d / gap));
        for (let i = 1; i <= n; i++) trail.unshift(Object.assign(h.clone().lerp(p, (i * gap) / d), { s: h.s + i * gap }));
        if (trail.length > TN) trail.length = TN;
      }
    } else if (trail.length && !tOn && dt > 0 && tO < 0.4) trail.pop();
    tO += (tOn - tO) * min(1, dt * (tOn ? 14 : 4));
    tW += dt;
    const show = tO > 0.02 && trail.length > 1;
    RB.forEach((r, j) => {
      r.o.visible = show && (!j || !!H.h);
      if (!r.o.visible) return;
      r.m.uniforms.o.value = tO;
      r.m.uniforms.w.value = tHot > 1 && !j ? 2.2 : tHot && !j ? 0.7 : 0;
      r.m.uniforms.c.value.set(j ? H.h[j - 1] : H.c).multiplyScalar(j ? H.k * 0.7 : H.k);
      for (let i = 0; i < TN; i++) {
        const n = trail.length,
          a = i ? trail[min(i - 1, n - 1)] : p,
          b = trail[min(i, n - 1)],
          k = 1 - i / min(TN - 1, n);
        td.copy(a).sub(b);
        if (td.lengthSq() < 1e-7) td.copy(trail[0]).sub(trail[n - 1]);
        td.normalize();
        tq.copy(a);
        let w = BR * H.w * (0.05 + 0.95 * max(0, k));
        if (j) {
          // 진행 방향을 축으로 감는다
          ts.set(-td.z, 0, td.x).normalize();
          te.crossVectors(td, ts);
          const g = (a.s ?? trail[0].s) * 0.85 - tW * 8 + j * PI,
            r0 = BR * (1.1 + min(1.5, i * 0.09)) * H.w * 0.62;
          tq.addScaledVector(ts, cos(g) * r0).addScaledVector(te, sin(g) * r0);
          w *= 0.3;
          td.addScaledVector(ts, sin(g) * 0.6).addScaledVector(te, -cos(g) * 0.6);
        }
        t2.copy(cam.position).sub(tq);
        ts.crossVectors(td, t2);
        if (ts.lengthSq() < 1e-8) ts.set(0, 1, 0);
        ts.normalize().multiplyScalar(w * api.big);
        r.P.set([tq.x + ts.x, tq.y + ts.y, tq.z + ts.z, tq.x - ts.x, tq.y - ts.y, tq.z - ts.z], i * 6);
        r.a[i * 2] = r.a[i * 2 + 1] = i < n ? max(0, k) * max(0, min(1, (t2.length() - 1) / 3.5)) : 0;
      }
      r.g.attributes.position.needsUpdate = r.g.attributes.a.needsUpdate = true;
    });
    star.visible = tHot > 1 && tO > 0.05;
    if (star.visible) {
      star.position.copy(p);
      star.material.color.set(H.c).multiplyScalar(1.5 * tO);
      star.material.rotation = tW * 1.4;
      star.scale.setScalar((tHot > 2 ? 2.6 : 2.2) * (0.92 + 0.08 * sin(tW * 40)));
    }
    if (glow) {
      glow.position.set(p.x, p.y + 0.6, p.z);
      if (tHot > 0) glow.color.set(H.c);
      glow.intensity = tO * [0, 10, 34, 46, 46][tHot];
    }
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
      O.scale.set(p.k === 0 && p.L < 2 ? s * 0.36 : s, p.k === 0 && p.L > 2 ? s * 1.7 : s, s);
      O.updateMatrix();
      PM[p.k].setMatrixAt(i, O.matrix);
    }
    PM.forEach((m, k) => {
      const on = Pt.some((p) => p.k === k && p.l > 0);
      if (on || m.visible) m.instanceMatrix.needsUpdate = true;
      m.visible = on;
    });
    for (let i = rings.length; i--;) {
      const r = rings[i];
      r.t += dt / r.l;
      r.m.scale.setScalar(0.4 + (1 - (1 - min(1, r.t)) ** 2.4) * r.s);
      // 카메라가 고리를 지나갈 때 화면을 덮지 않게 한다
      r.m.material.opacity =
        max(0, 1 - r.t) ** 1.5 *
        r.a *
        (r.m.rotation.x === -PI / 2 ? 1 : max(0.05, min(1, (r.m.position.distanceTo(cp) - 2.6) / 2)));
      if (r.t > 1) {
        scene.remove(r.m);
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
    hand = 1,
    lag = 0.28, // 카메라가 목표에 닿는 데 걸리는 시간(초). 크면 묵직하다
    deep = 0, // 심도 세기
    deepT = 0;
  // 가속도가 튀지 않는 용수철 감쇠. 프레임 속도가 달라도 같은 움직임이 나온다
  const spring = () => ({ v: 0 }),
    damp = (c, t, s, T, dt) => {
      const o = 2 / max(0.0001, T),
        x = o * dt,
        e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x),
        d = c - t,
        q = (s.v + o * d) * dt;
      s.v = (s.v - o * q) * e;
      return t + (d + q) * e;
    },
    SP = Array.from({ length: 9 }, spring);
  let Q = 1,
    post = null,
    lv = 0;
  const okHF = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float');
  const size = () => {
    const r = cv.parentElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = r.width;
    H = r.height;
    const pr = min(devicePixelRatio || 1, 2, Math.sqrt((TIER[tier].px * 1e4) / (W * H))) * Q;
    R.setPixelRatio(pr);
    R.setSize(W, H, false);
    post?.size((W * pr) | 0, (H * pr) | 0);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
  };
  // 단계를 바꾼다. low 로 시작한 기기는 후처리를 아예 쓰지 않는다
  const setTier = (n) => {
    tier = n;
    const T = TIER[n],
      want = okHF && !(low && n === 'low');
    if (want && !post) post = makePost(R, T.post);
    else if (want) post.set(T.post);
    else if (post) {
      post.dispose();
      post = null;
    }
    if (key.shadow.mapSize.x !== T.sh) {
      key.shadow.mapSize.set(T.sh, T.sh);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }
    AR.quality?.(n);
    crowd.quality?.(n);
    size();
  };
  new ResizeObserver(size).observe(cv.parentElement);
  // 중계 카메라가 쓰는 공의 위치와 부드러운 속도
  const bv = V(0, 0, 0),
    bs = V(0, 0, 0);
  const compose=composition();
  let previousMatch=-1,lastBallX=0,lastBallZ=0;
  const framer = createMatchFramer(), stillBall = V(0, BR, 0), zeroVelocity = V(0, 0, 0);
  let live = null,
    cameraChoice = 'auto',
    rN = null,
    rT = -9;
  const CAM = {
    /* 중계 화면. 공이 갈 곳을 스스로 내다보므로 공의 위치만 넘기면 된다. zm 은 1보다 작을수록 가깝다 */
    match(x, z, zm = 1) {
      const track = live && abs(x - bv.x) <= 5.8 && abs(z - bv.z) < 4,
        anchor = track ? bv : stillBall.set(x, BR, z),
        frame = framer(cameraChoice, W / H, track ? live : null, anchor, track ? bs : zeroVelocity, zm),
        elapsed = U.time.value-previousMatch,
        reset = elapsed>.12 || hypot(anchor.x-lastBallX,anchor.z-lastBallZ)>4,
        f = cameraChoice==='drive'?frame:compose(frame,anchor,cameraChoice,elapsed,reset);
      previousMatch=U.time.value;lastBallX=anchor.x;lastBallZ=anchor.z;
      hand = cameraChoice === 'wide' ? 0.08 : 0.25;
      lag = f.lag;
      deepT = cameraChoice === 'action' ? 0.33 : 0.15;
      tp.set(f.px, f.py, f.pz);
      tl.set(f.x, f.y, f.z);
      fovT = f.fov;
    },
    /* 골 다시 보기. n: 0 찬 선수 뒤, 1 골대 뒤, 2 옆줄에서 따라가기, 3 높은 곳에서 내려오기, 4 공 뒤 쫓기
       b 공, u 진행(0~1), s 골대 방향(±1), side 카메라가 설 옆줄(±1), p 찬 선수 자리. 번호가 바뀌면 저절로 장면이 끊겨 넘어간다 */
    replay(n, b, u, { s = 1, side = 1, p = null } = {}) {
      n = ((n % 5) + 5) % 5;
      const w = W >= H,
        q = p || b,
        z = max(-F.W + 2, min(F.W - 2, b.z));
      hand = 0.9;
      lag = 0.22;
      deepT = 1;
      if (n === 0) {
        const a = Math.atan2(s * F.L - q.x, -q.z * 0.8);
        tp.set(q.x - sin(a) * (5.4 - u) - cos(a) * 1.5 * side, 1.25 + u * 0.7, q.z - cos(a) * (5.4 - u) + sin(a) * 1.5 * side);
        tl.set(b.x, max(0.9, b.y * 0.8), b.z);
        fovT = w ? 40 : 58;
      } else if (n === 1) {
        tp.set(s * (F.L + 3.1), 2.2 + u * 0.5, side * (F.GW * 0.55));
        tl.set(min(b.x * s, F.L - 3) * s, max(1, b.y * 0.8 + 0.25), b.z);
        fovT = w ? 48 : 70;
      } else if (n === 2) {
        tp.set(b.x - s * 1.5, 1.5, max(-F.W - 1.2, min(F.W + 1.2, z + side * 10.5)));
        tl.set(b.x + s * 1.2, 1.15 + b.y * 0.35, z);
        fovT = w ? 36 : 56;
      } else if (n === 3) {
        tp.set(s * (F.L - 4 - u * 5), 13 - u * 7.5, side * (F.W * 0.62 - u * 3));
        tl.set(b.x * 0.75 + s * F.L * 0.25, 0.8, b.z * 0.8);
        fovT = w ? 38 : 56;
      } else {
        const d = hypot(bs.x, bs.z) > 2 ? Math.atan2(bs.x, bs.z) : (s * PI) / 2;
        tp.set(b.x - sin(d) * 5.2, b.y * 0.8 + 1.5, b.z - cos(d) * 5.2 + side * 0.5);
        tl.set(b.x + sin(d) * 6, max(0.9, b.y * 0.85), b.z + cos(d) * 6);
        fovT = w ? 50 : 66;
      }
      if (n !== rN || U.time.value - rT > 0.5) CAM.cut();
      rN = n;
      rT = U.time.value;
    },
    replays: 5,
    behind(p, gx, gz = 0, d = 6.6, h = 3.7) {
      const a = Math.atan2(gx - p.x, gz - p.z),
        k = -Math.sign(p.z || 1) * Math.sign(gx) * 2.2;
      hand = 1;
      lag = 0.3;
      deepT = 0.5;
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
      lag = 0.3;
      deepT = 0.35;
      const sd = p.z >= 0 ? 1 : -1,
        wd = W >= H;
      tp.set(p.x - s * 5.4, wd ? 3.1 : 2.9, p.z * 1.1 + sd * (wd ? 2.5 : 1.3));
      tl.set(s * F.L, wd ? 1.15 : 1.25, sd * (wd ? 0.9 : 0.2));
      fovT = max(15, min(W < H ? 82 : 50, (2 * Math.atan(Math.tan(h / 2) / (W / H)) * 180) / PI));
    },
    front(p, t, r = 5.7) {
      hand = 1.4;
      lag = 0.3;
      deepT = 1;
      tp.set(p.x + sin(t) * r, 1.6, p.z + cos(t) * r);
      tl.set(p.x, 1.84, p.z);
      fovT = W < H ? 54 : 42;
    },
    hero(t, wide) {
      hand = 1;
      lag = 0.3;
      deepT = 0.8;
      const v = W < H;
      if (wide) {
        tp.set(sin(t * 0.14) * 2.6, 2.6, v ? 16 : 12.6);
        tl.set(0, 1.75, 0);
        fovT = v ? 52 : 40;
      } else {
        const s = sin(t * 0.16);
        tp.set(s * 1.22, 1.42 + cos(t * 0.16) * 0.08, 12.46 + 0.14 * cos(t * 0.19));
        tl.set(s * 0.38, v ? 1.75 : 1.30, 4.2);
        fovT = v ? 66 : 34;
      }
    },
    goal(s, bz) {
      hand = 1;
      lag = 0.3;
      deepT = 0.7;
      const k = bz > 0 ? -1 : 1;
      tp.set(s * (F.L - 3.4), 1.9, k * (F.GW + 4.6));
      tl.set(s * (F.L - 0.2), 1.25, -k * 0.7);
      fovT = W < H ? 74 : 50;
    },
    keeper(s) {
      hand = 0.5;
      lag = 0.3;
      deepT = 0.4;
      tp.set(s * (F.L + 1.75), 2.5, 0);
      tl.set(s * (F.L - 9), 1.4, 0);
      fovT = W < H ? 84 : 60;
    },
    kick(s, z = 0, d = SPOT + 2.5) {
      const w = W >= H;
      hand = 0.5;
      lag = 0.3;
      deepT = 0.35;
      tp.set(s * (F.L - d - (w ? 3 : 6.5)), w ? 3.3 : 4.2, z * 0.4 + s * (w ? 2.6 : 0.9));
      tl.set(s * F.L, w ? 1.5 : 1.3, 0);
      fovT = w ? 42 : 60;
    },
    watch(x, y, z, b, f = 40) {
      hand = 1.2;
      lag = 0.3;
      deepT = 0.8;
      tp.set(x, y, z);
      tl.set(b.x, max(0.8, b.y * 0.7), b.z);
      cl.lerp(tl, 0.35);
      cp.copy(tp);
      for (const q of SP) q.v = 0;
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
      deep = deepT;
      for (const q of SP) q.v = 0;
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
    tp(x, y, z, lx, ly, lz, f, h = 1, depth = 0.4) {
      hand = h;
      lag = 0.3;
      deepT = depth;
      tp.set(x, y, z);
      tl.set(lx, ly, lz);
      fovT = f;
    },
  };
  const view = (dt) => {
    const k = 1 - exp(-dt * 4.2),
      t = U.time.value;
    if (dt > 0) {
      ['x', 'y', 'z'].forEach((a, i) => {
        cp[a] = damp(cp[a], tp[a], SP[i], lag * (i === 1 ? 1.5 : 1.12), dt);
        cl[a] = damp(cl[a], tl[a], SP[i + 3], lag, dt);
      });
      fov = damp(fov, fovT, SP[6], lag * 1.6, dt);
      deep += (deepT - deep) * k;
    }
    lift += (liftT + liftM - lift) * k;
    side += (sideT - side) * k;
    cam.fov = fov;
    if (abs(lift) > 0.004 || abs(side) > 0.004) cam.setViewOffset(W, H, W * side, H * lift, W, H);
    else if (cam.view) cam.clearViewOffset();
    cam.updateProjectionMatrix();
    cam.position.copy(cp);
    cam.position.y = max(0.35, cam.position.y);
    // 손으로 든 중계 카메라처럼 아주 조금 흔들린다
    if (!calm) {
      const d = cp.distanceTo(cl) * 0.0022 * hand;
      cam.position.x += (sin(t * 0.9) + sin(t * 2.3) * 0.4) * d;
      cam.position.y += (sin(t * 1.1 + 2) + sin(t * 2.7) * 0.35) * d * 0.7;
    }
    if (shake > 0.01) {
      // Sample a continuous vibration in seconds instead of a random jump per frame.
      cam.position.x += (sin(t*57)*.21+sin(t*34)*.08)*shake;
      cam.position.y += (cos(t*49)*.16+sin(t*29)*.06)*shake;
      shake *= exp(-dt * 7);
    }
    cam.lookAt(cl);
  };
  // 카메라 코앞이나 시선 한가운데를 막는 선수는 잠깐 숨긴다
  const ax = V(0, 0, 0),
    to = V(0, 0, 0),
    fru = new THREE.Frustum(),
    pmx = new THREE.Matrix4(),
    ball0 = new THREE.Sphere(),
    clearView = () => {
      cam.updateMatrixWorld();
      fru.setFromProjectionMatrix(pmx.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      ax.copy(cl).sub(cp).normalize();
      for (const c of chars) {
        to.set(c.root.position.x - cp.x, 1.4 - cp.y, c.root.position.z - cp.z);
        const l = to.length(),
          a = to.dot(ax),
          side = Math.sqrt(max(0, l * l - a * a));
        c.tilt.visible = c.gk ? l > 1.1 : l > 2.3 && !(a > 0 && a < 4.4 && side < 0.95);
        if (cine.on && cine.ph < 2 && c === chars[cine.k]) c.tilt.visible = true;
        // 화면에 보이는지와 얼마나 크게 보이는지로 단순화 단계를 고른다
        ball0.center.set(c.root.position.x, 1.2, c.root.position.z);
        ball0.radius = 2;
        c.vis = c.root.visible && fru.intersectsSphere(ball0);
        const px =
            ((2.4 * H) / max(1, l) / (2 * Math.tan((cam.fov * PI) / 360))) *
            (0.6 + 0.4 * R.getPixelRatio()) *
            0.5 ** TIER[tier].lod,
          n = px > 190 ? 0 : px > 68 ? 1 : 2;
        c.px = px;
        // 경계에서 왔다 갔다 하지 않게 여유를 둔다
        if (n !== c.lod && (n < c.lod ? px > [190, 68][n] * 1.1 : px < [190, 68][n - 1] * 0.9)) {
          c.lod = n;
        }
      }
    };
  // 그림자 영역을 화면에 보이는 잔디에 맞춘다. 그림자 점 단위로만 옮겨 가장자리가 떨리지 않게 한다
  const sR = V(0, 0, 0),
    sU = V(0, 0, 0),
    sD = V(0, 0, 0),
    sF = V(0, 0, 0);
  let sH = 0;
  sD.copy(key.userData.o).normalize();
  sR.set(0, 1, 0).cross(sD).normalize();
  sU.crossVectors(sD, sR);
  const fitShadow = () => {
    const d = cp.distanceTo(cl),
      wide = d * Math.tan((fov * PI) / 360) * max(1, W / H),
      h = d < 8 ? 9 : d < 17 ? 15 : min(30, Math.ceil(max(18, wide * 1.12) / 4) * 4),
      c = key.shadow.camera;
    if (h !== sH) {
      sH = h;
      Object.assign(c, { left: -h, right: h, top: h * 0.86, bottom: -h * 0.86, near: 4, far: 120 });
      c.updateProjectionMatrix();
    }
    // 가까운 화면에서는 시선이 닿는 곳, 넓은 화면에서는 화면 가운데
    sF.copy(cl).sub(cp);
    const g = sF.y < -0.02 ? min(d * 1.5, -cp.y / (sF.y / d)) : d;
    sF.multiplyScalar(g / d).add(cp);
    sF.y = 0;
    const px = (2 * h) / key.shadow.mapSize.x,
      a = Math.round(sF.dot(sR) / px) * px,
      b = Math.round(sF.dot(sU) / px) * px;
    key.target.position.copy(sR).multiplyScalar(a).addScaledVector(sU, b);
    key.position.copy(key.target.position).addScaledVector(sD, 52);
  };
  // 공 그리기. in: 손에 든 공의 위치
  const last = V(0, 0, 0);
  let spinAxis = V(1, 0, 0),
    inHand = 0;
  const bp = V(0, 0, 0),
    h1 = V(0, 0, 0),
    h2 = V(0, 0, 0);
  let tick = 0;
  const drawBall = (b, dt, big, hc) => {
    // 물리 판정의 지면 높이(0.35)와 표시 반지름의 차이를 지면에서만 보정한다.
    const ground = 0.35, height = max(0, (1 - b.y) / (1 - ground));
    bp.set(b.x, max(b.y - (ground - BR) * height, BR * big), b.z);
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
  // 느린 기기에서는 단계별로 가볍게: 해상도를 먼저 줄이고, 그래도 느리면 효과를 한 단계 낮춘다
  let ft = 0,
    fn = 0,
    good = 0;
  const pace = (dt) => {
    if (!auto || dt > 0.2 || document.hidden) return;
    ft += dt;
    if (++fn < 50) return;
    const a = ft / fn;
    ft = fn = 0;
    if (a > 0.0215) {
      good = 0;
      if (Q > 0.82) Q *= 0.86;
      else if (tier !== 'low') {
        lv++;
        Q = 1;
        return setTier(tier === 'high' ? 'mid' : 'low');
      } else if (Q > 0.6) Q *= 0.86;
      else return;
      lv++;
      size();
    } else if (a < 0.0175 && Q < 1 && ++good > 14) {
      // 오래 잘 돌면 해상도만 조금 되돌린다
      good = -40;
      Q = min(1, Q / 0.86);
      size();
    }
  };
  const FN = soft.map((l, i) => {
    const o = l.userData.o,
      h = hypot(o.x, o.z);
    return { a: Math.atan2(-o.x, -o.z) + PI, l: (2.5 * h) / o.y, w: [1.15, 0.95, 0.8][i] };
  });
  const FT = V(0, 0, 0),
    setBlob = (i, x, z, h, s) => {
      const k = max(0, 1 - h / 1.2);
      O.position.set(x, 0.027 + i * 0.0001, z);
      O.rotation.set(0, 0, 0);
      O.scale.set(s * k, 1, s * k);
      O.updateMatrix();
      blobs.setMatrixAt(i, O.matrix);
    };
  const stepBlobs = () => {
    let n = 0,
      m = 0;
    for (const c of chars) {
      const v = c.root.visible && c.tilt.visible && c.vis;
      for (const f of [c.bones.fl, c.bones.fr]) {
        if (v) {
          f.getWorldPosition(FT);
          setBlob(n++, FT.x, FT.z, max(0, FT.y - 0.1), 0.72);
        } else setBlob(n++, 0, 0, 9, 0);
      }
      if (v) {
        c.p.bones[0].getWorldPosition(FT);
        setBlob(n++, FT.x, FT.z, max(0, FT.y - 1.1), 1.9);
      } else setBlob(n++, 0, 0, 9, 0);
      // 누우면 짧고 퍼진 그림자
      const up = v ? max(0.25, min(1, FT.y / 1.25)) : 0;
      for (const f of FN) {
        O.position.set(FT.x, 0.09 + m * 0.0001, FT.z);
        O.rotation.set(0, f.a, 0);
        O.scale.set(v ? f.w * (1.6 - 0.6 * up) : 0, 1, v ? f.l * up : 0);
        O.updateMatrix();
        fan.setMatrixAt(m++, O.matrix);
      }
    }
    setBlob(n, ball.position.x, ball.position.z, max(0, ball.position.y - BR), ball.visible ? 0.8 * api.big : 0);
    blobs.instanceMatrix.needsUpdate = fan.instanceMatrix.needsUpdate = true;
  };
  const contact = V(0, 0, 0);
  // ── 이전/다음 상태 보간 ── step() 직전에 snap(S)을 부르고 sync 에 남은 비율(alpha)을 넘기면 120Hz 화면에서도 떨리지 않는다
  const pv = { S: null, f: new Float32Array(TEAM * 2 * 3), b: V(0, 0, 0) };
  const snap = (S) => {
    pv.S = S;
    for (const p of S.P) {
      const o = p.k * 3;
      pv.f[o] = p.x;
      pv.f[o + 1] = p.z;
      pv.f[o + 2] = p.face;
    }
    pv.b.set(S.ball.x, S.ball.y, S.ball.z);
  };
  const turn = (a, b) => {
    const d = (b - a) % (2 * PI);
    return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d;
  };
  // ── 강한 슛 연출 ── 힘 모으는 발, 맞는 순간의 충격, 공 뒤를 쫓는 카메라, 골대 뒤 카메라 순서
  const cine = {
    on: 0,
    slow: 1,
    auto: true,
    onHit: null, // 발이 공에 맞는 순간 한 번 부른다(소리용)
    real: 0,
    rush: 0,
    flash: 0,
    stop() {
      if (!cine.on) return;
      cine.on = 0;
      cine.slow = 1;
      cine.end = 1;
    },
  };
  const cA = V(0, 0, 0),
    cB = V(0, 0, 0),
    cD = V(1, 0, 0),
    cP = V(0, 0, 0),
    cL = V(0, 0, 0),
    cBall = V(0, 0, 0);
  const cineStart = (S) => {
    const b = S.ball,
      p = S.P[b.shot.k ?? 0],
      c = chars[p.k],
      n = c.p.cur,
      hit = People.clips?.[n]?.hit ?? { shoot2: 0.58, shoot: 0.62, over: 0.6, header: 0.5 }[n] ?? 0.4;
    cD.set(b.vx, 0, b.vz);
    if (cD.lengthSq() < 0.01) cD.set(b.x > 0 ? 1 : -1, 0, 0);
    cD.normalize();
    Object.assign(cine, {
      on: 1,
      ph: 0,
      t: 0,
      k: p.k,
      kind: b.shot.kind,
      shot: b.shot,
      S,
      slow: 0.02,
      wind: max(0.09, min(0.7, (hit - c.p.anim.time) / (c.p.anim.act_?.rate || 1))),
      side: p.z > 0 ? -1 : 1,
      gone: 0,
      next: 4,
      goal: 0,
      cut: 1,
      bend: 0,
    });
    cBall.set(b.x, max(b.y, BR), b.z);
    cA.set(p.x, 0, p.z);
  };
  const cineStep = (dt) => {
    const S = cine.S,
      b = ball.position,
      leg = cine.kind === 'legend',
      s = cD.x >= 0 ? 1 : -1,
      nx = -cD.z * cine.side,
      nz = cD.x * cine.side;
    cine.t += dt;
    const go = (ph) => ((cine.ph = ph), (cine.t = 0), (cine.cut = 1));
    let f = 44;
    if (cine.ph === 0 || cine.ph === 1) {
      // 찬 선수 앞쪽 낮은 곳에서 올려다본다
      const u = cine.ph ? 1 : min(1, cine.t / cine.wind);
      cP.copy(cA)
        .addScaledVector(cD, 4.3 - u * 0.7)
        .add(cB.set(nx * 1.9, 0.75, nz * 1.9));
      cL.copy(cA).add(cB.set(cD.x * 0.3, 1.25 - u * 0.2, cD.z * 0.3));
      f = 47 - u * 7;
      cine.rush = 0;
      if (!cine.ph && cine.t >= cine.wind) {
        cine.ph = 1;
        cine.t = 0;
        cine.flash = calm ? 0.05 : 0.22;
        const h = HOT[cine.shot.ultra ? 4 : leg ? 3 : 2];
        shock(cBall.x, cBall.y, cBall.z, h.c, { d: cD, s: 2.6, l: 0.4 });
        shock(cBall.x, cBall.y, cBall.z, '#fff', { d: cD, s: 1.4, l: 0.28 });
        shock(cBall.x, 0.12, cBall.z, h.c, { s: 7, l: 0.7 });
        FX.dust(cBall.x, cBall.z, 22);
        for (let i = 0; i < 26; i++) {
          const a = random() * 6.28,
            v = 2 + random() * 5;
          spawn(cBall.x, cBall.y, cBall.z, {
            k: 2,
            vx: cos(a) * v + cD.x * 5,
            vy: 1 + random() * 5,
            vz: sin(a) * v + cD.z * 5,
            g: 8,
            s: 0.09 + random() * 0.07,
            l: 0.5 + random() * 0.5,
            hdr: 3,
            c: random() < 0.5 ? h.c : '#fff2cc',
          });
        }
        if (!calm) shake = 0.35;
        cine.onHit?.(cine.kind);
      }
      cine.slow = cine.ph ? 0.1 : 0.02;
      if (cine.ph && cine.t > 0.34) go(2);
    }
    const rem = F.L - b.x * s;
    if (cine.ph === 2) {
      const u = min(1, cine.t / 0.5);
      cine.slow = 0.34 + 0.2 * u;
      // 공이 휘어 가면 카메라도 천천히 따라 돈다
      const v = hypot(bs.x, bs.z);
      if (v > 5) cD.lerp(cB.set(bs.x / v, 0, bs.z / v), 1 - exp(-dt * 5)).normalize();
      cP.copy(b)
        .addScaledVector(cD, -4.6 - u * 1.4)
        .add(cB.set(nx * 0.55, 0.75 + b.y * 0.12, nz * 0.55));
      cP.y = max(0.7, cP.y);
      cL.copy(b)
        .addScaledVector(cD, 9)
        .setY(max(0.9, b.y * 0.75));
      f = 50 + u * 9;
      cine.rush = calm ? 0 : u * (leg ? 0.8 : 0.6);
      if ((cine.gone = b.distanceTo(cBall)) > cine.next) {
        cine.next += leg ? 6 : 8;
        shock(b.x, b.y, b.z, HOT[cine.shot.ultra ? 4 : leg ? 3 : 2].c, { d: cD, s: 1.2, l: 0.32, a: 0.5 });
      }
      if (rem < (leg ? 11 : 9)) go(3);
    }
    if (cine.ph === 3) {
      cine.slow = 0.26;
      cine.rush = 0;
      if (leg) {
        // 골대 뒤에서 날아오는 공을 마주 본다
        cP.set(s * (F.L + 3.3), 2.35 + cine.t * 0.1, -Math.sign(cine.shot.z || 1) * 2.5);
        cL.set(min(b.x * s, F.L - 5) * s, max(1, b.y * 0.8), b.z * 0.85);
        f = 46;
      } else {
        cP.set(s * (F.L - 9.5), 1.5, b.z * 0.4 + cine.side * 3.4);
        cL.set(max(b.x * s, F.L - 5) * s, max(1, b.y * 0.8), b.z * 0.9);
        f = 44;
      }
    }
    const lost = !S.ball.shot || S.ball.shot !== cine.shot;
    if (lost && cine.ph > 0) {
      cine.goal += dt;
      if (cine.ph < 3) cine.stop();
      else if (cine.goal > (S.phase === 'goal' ? 0.95 : 0.35)) cine.stop();
    }
    if (cine.t > 6 || U.time.value - cine.seen > 0.5) cine.stop();
    // 다른 카메라 명령에 흔들리지 않게 위치를 직접 정한다
    const k = cine.cut ? 1 : 1 - exp(-dt * 16);
    cine.cut = 0;
    cp.lerp(cP, k);
    cl.lerp(cL, k);
    fov += (f - fov) * (k === 1 ? 1 : 1 - exp(-dt * 7));
    for (const q of SP) q.v = 0;
    hand = 0.6;
    deep = 0.75;
  };
  // ── 문제를 이어 맞히며 힘을 모으는 모습 ── n: 1 파란빛, 2 불꽃, 3 황금빛
  const aura = new THREE.Group(),
    am = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { t: U.time, c: { value: C('#fff') }, o: { value: 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float t,o;uniform vec3 c;varying vec2 u;void main(){float a=pow(1.-u.y,1.6),s=.5+.5*sin(u.x*37.7+t*3.+sin(u.y*9.-t*7.)*1.4),l=smoothstep(.55,1.,sin(u.x*62.8-t*2.)*.5+.5)*smoothstep(1.,.2,u.y);gl_FragColor=vec4(c*(a*(.22+.5*s*s)+l*.35)*o,1.);}',
    }),
    aRing = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 3.6).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({
        map: selT,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
      }),
    );
  {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.0, 3.4, 48, 1, true), am);
    c.position.y = 1.7;
    aRing.position.y = 0.11;
    aura.add(c, aRing);
    aura.visible = false;
    scene.add(aura);
  }
  let aK = null,
    aN = 0;
  const auraStep = (dt) => {
    const o = am.uniforms.o;
    o.value += ((aK == null ? 0 : 0.55 + aN * 0.3) - o.value) * min(1, dt * 7);
    aura.visible = o.value > 0.02;
    if (!aura.visible) return;
    if (aK != null) aura.position.copy(chars[aK].root.position);
    const g = 1 + aN * 0.1;
    aura.scale.set(g, g, g);
    aRing.rotation.y += dt * (1 + aN * 1.6);
    aRing.material.color.copy(am.uniforms.c.value).multiplyScalar(o.value);
    if (aK != null && random() < dt * 26 * aN) {
      const a = random() * 6.28,
        r = 0.7 + random() * 0.8;
      spawn(aura.position.x + cos(a) * r, 0.1, aura.position.z + sin(a) * r, {
        k: 2,
        vx: -cos(a) * 0.5,
        vz: -sin(a) * 0.5,
        vy: 2 + random() * 3,
        s: 0.08 + random() * 0.1,
        l: 0.6 + random() * 0.5,
        hdr: 2.4,
        c: HOT[aN].c,
      });
    }
  };
  const KIND = { super: 1, ace: 1, power: 2, legend: 3 };
  const api = {
    pace,
    snap,
    cine,
    // 경기 시간에 곱할 배속. 강한 슛 연출 중에만 1보다 작다
    get slow() {
      return cine.on ? cine.slow : 1;
    },
    charge(k, n = 1) {
      const on = k != null && n > 0;
      if (on && (aK !== k || aN !== n)) {
        const p = chars[k].root.position;
        shock(p.x, 0.14, p.z, HOT[min(3, n)].c, { s: 3 + n, l: 0.6 });
      }
      aK = on ? k : null;
      if (!on) return;
      aN = max(1, min(3, n));
      am.uniforms.c.value.set(aN === 1 ? '#5fb4ff' : HOT[aN].c);
    },
    get light() {
      return lv;
    },
    setCamera(mode) {
      cameraChoice = cameraMode(mode);
      return cameraChoice;
    },
    get cameraMode() {
      return cameraChoice;
    },
    get tier() {
      return auto ? 'auto' : tier;
    },
    get nowTier() {
      return tier;
    },
    // 'auto' | 'low' | 'mid' | 'high'
    setQuality(n) {
      auto = !TIER[n];
      Q = 1;
      setTier(auto ? guessTier(R, phone) : n);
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
    dress(a, b, sq, nos) {
      const kitKey = [a.ab, b.ab, JSON.stringify([sq, nos])].join();
      if (kitKey === api._k) return;
      api._k = kitKey;
      AR.grass.resetWear?.();
      KM[0] = a;
      KM[1] = b;
      // 같은 구장에서 조명과 잔디를 상대 팀에 맞춰 바꾼다. 셰이더를 다시 만들지 않는다.
      const theme = [...b.ab].reduce((h, x) => h * 31 + x.charCodeAt(0), 0);
      // 낮에는 햇빛이 지붕 사이로 비치고 저녁에는 좌우 조명탑을 밝힌다.
      const day = theme % 4 !== 0, sunset = theme % 4 === 2;
      U.day.value = day ? 1 : 0;
      scene.fog.color.set(day ? sunset ? '#eabfaa' : '#adcae0' : '#43567c');
      scene.fog.density = day ? 0.0054 : 0.007;
      key.color.set(sunset ? '#ffdaaa' : day ? '#fff1d8' : '#f8faff');
      key.intensity = day ? 4.25 : 3.25;
      soft[0].intensity = day ? 1.64 : 2.05;
      fan.material.opacity = day ? 0.06 : 0.16;
      AR.grass.uniforms.uMow.value.set(1 / [4, 4.5, 5, 6][theme % 4], [0, 0.48, 0.26][theme % 3]);
      soft[0].color.set(['#c6ddff', '#c7edff', '#e1daff', '#d8e6ff'][theme % 4]);
      TEAMCOL[0] = a.col;
      TEAMCOL[1] = b.col;
      chars.forEach((c, i) => {
        if (i < TEAM) {
          const no = nos?.[0]?.[i] ?? NO[0][i],
            id = RESERVE[no] || LINE[0][NO[0].indexOf(no)] || LINE[0][i];
          if (id !== c.id) {
            scene.remove(c.root);
            c.root.remove(c.ring);
            c.ring.geometry.dispose();
            c.ring.material.dispose();
            c.p.dispose();
            c = chars[i] = makeChar(id, 0, no, !i, LEFTY[0].includes(i));
          }
        }
        const nm = sq?.[c.team]?.[i % TEAM] ?? c.id,
          no = nos?.[c.team]?.[i % TEAM] ?? c.no,
          k = [c.gk ? (c.team ? 'g1' : b.ab === 'THU' ? 'g2' : 'g0') : KM[c.team].ab, nm, no].join();
        if (c.kk !== k) {
          c.kk = k;
          c.p.setKit(c.gk ? gkKit(c.team, KM[1 - c.team]) : KM[c.team].kit, no, nm);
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
    sync(S, dt, alpha = 1) {
      let holder = null;
      const mixing = pv.S === S && alpha < 1,
        B0 = S.ball;
      // 경기가 바뀌면 하던 연출은 그만둔다
      cine.seen = U.time.value;
      if (cine.on && cine.S !== S) cine.stop();
      let bx = B0.x,
        by = B0.y,
        bz = B0.z;
      if (mixing && hypot(bx - pv.b.x, by - pv.b.y, bz - pv.b.z) < 1.6) {
        bx = pv.b.x + (bx - pv.b.x) * alpha;
        by = pv.b.y + (by - pv.b.y) * alpha;
        bz = pv.b.z + (bz - pv.b.z) * alpha;
      }
      if (dt > 0) {
        // 순간 이동(킥오프, 프리킥)은 속도로 치지 않는다
        const jump = hypot(bx - bv.x, bz - bv.z) > max(2.5, dt * 75),
          q = 1 - exp(-dt * 9);
        if (jump) bs.set(0, 0, 0);
        else {
          bs.x += ((bx - bv.x) / dt - bs.x) * q;
          bs.y += ((by - bv.y) / dt - bs.y) * q;
          bs.z += ((bz - bv.z) / dt - bs.z) * q;
        }
      }
      bv.set(bx, by, bz);
      live = S.phase === 'play' || S.phase === 'kick' ? S : null;
      if (cine.auto && S.events && B0.shot && B0.shot !== cine.shot && KIND[B0.shot.kind] > 1) cine.want = 1;
      let touch = null;
      const b = S.ball,
        thr = S.sp?.type === 'throw' && S.phase !== 'ask';
      for (const p of S.P) {
        const c = chars[p.k],
          a = p.act;
        let x = p.x,
          z = p.z,
          fc = p.face;
        if (mixing) {
          const o = p.k * 3,
            dx = x - pv.f[o],
            dz = z - pv.f[o + 1];
          if (dx * dx + dz * dz < 1) {
            x = pv.f[o] + dx * alpha;
            z = pv.f[o + 1] + dz * alpha;
            fc = pv.f[o + 2] + turn(pv.f[o + 2], fc) * alpha;
          }
        }
        // 보간한 좌표만 동작기에 넣는다. 물리 계산에는 애니메이션의 발 위치를 쓰지 않는다.
        const da = cine.on && cine.ph === 0 && cine.k === p.k ? cine.real : dt,
          own = b.owner === p.k && !b.shot,
          sp = hypot(p.vx || 0, p.vz || 0);
        if (own && ((thr && S.sp.k === p.k) || !p.i)) holder = c;
        c.p.headScale = api.head;
        // 먼 선수의 발 고정 계산은 생략한다. 공을 다루는 선수는 거리와 관계없이 계산한다.
        c.p.anim.lod = own || p.dive || a ? 0 : c.lod;
        c.skip += da;
        if (c.vis || own || a || p.dive || (tick + p.k) % 4 === 0) {
          const q = c.pose;
          q.x = x;
          q.z = z;
          q.face = fc;
          q.k = p.k;
          q.i = p.i;
          q.act = a;
          q.vx = p.vx;
          q.vz = p.vz;
          q.dive = p.dive;
          q.run = p.run;
          q.slide = p.slide;
          q.stun = p.stun;
          q.fix = p.fix;
          q.off = p.off;
          const began = drive(c.p, q, S, c.skip, c.driver);
          if ((began==='slide'||began==='tackle') && S.events) AR.grass.scar?.(x,z,fc);
          c.skip = 0;
          if (began === 'slide' || began === 'tackle' || began === 'fall' || began === 'spin')
            FX.dust(x, z, began === 'slide' ? 12 : 7);
          const hint = c.p.anim.ball;
          if (hint && (own || (b.owner == null && (b.shot ? b.shot.k === p.k : b.last === p.t))))
            touch = hint;
        } else {
          c.root.position.set(x, 0, z);
        }
        if (p.slide > 0 && random() < dt * 40) FX.dust(x, z, 2);
        if (S.hot?.[p.t] > 0 && sp > 3 && random() < dt * 22) FX.ember(x, z);
        if (sp > 7.6 && random() < dt * 6) FX.dust(p.x, p.z, 2);
        const on =
          S.ctrl[p.t] === p.i && S.level[p.t] === 'human' && S.phase !== 'goal' && S.phase !== 'end' && !cine.on && !cine.want;
        c.ring.material.opacity = on ? 0.95 : 0;
        c.ring.visible = on;
        if (on) c.ring.rotation.y += dt * 0.9;
      }
      for (const t of [0, 1]) {
        const p = S.P[t * (S.P.length / 2) + S.ctrl[t]],
          m = mark[t];
        m.visible = S.level[t] === 'human' && (S.phase === 'play' || S.phase === 'kick') && !cine.on && !cine.want;
        m.position.set(chars[p.k].root.position.x, 2.95 + sin(U.time.value * 5) * 0.06, chars[p.k].root.position.z);
        m.quaternion.copy(cam.quaternion);
      }
      if (cine.want) {
        cine.want = 0;
        cineStart(S);
      }
      tick++;
      const wind = cine.on && cine.ph === 0;
      contact.copy(bv);
      if (touch && !holder && !wind) {
        // 공이 선수를 떠나면 재빨리 원래 궤적으로 돌아간다. 수비 판정과 화면의 차이를 제한한다.
        const dist = contact.distanceTo(touch);
        if (dist < 5) contact.lerp(touch, min(touch.w, (b.owner == null ? 1.35 : 0.58) / max(0.01, dist)));
      }
      drawBall(wind ? cBall : contact, dt, api.big, holder);
      const k = b.shot?.kind;
      const on = b.shot && k !== 'weak' && !wind ? 1 : 0;
      if ((on || S.hot?.[b.last] > 0) && !tOn) trail.length = 0;
      tOn = on || (S.hot?.[b.last] > 0 && !b.shot) ? 1 : 0;
      if (tOn) tHot = on ? (b.shot.ultra ? 4 : KIND[k] || 0) : 1;
      if (on && tHot) FX.fire(ball.position.x, ball.position.y, ball.position.z);
    },
    drawBall(b, dt) {
      drawBall(b, dt, api.big);
    },
    net(s, y, z) {
      Object.assign(AR.goals[s > 0 ? 1 : 0].userData, { hit: 1, hy: y, hz: z });
    },
    render(dt) {
      cine.real = dt;
      U.time.value += dt;
      if (cup.visible) cup.rotation.y += dt * 0.7;
      if (at0 > 0) {
        at0 -= dt;
        chev.forEach((m, i) => (m.material.opacity = min(0.85, at0) * (0.35 + 0.65 * max(0, sin(U.time.value * 7 - i * 1.1)))));
        if (at0 <= 0) arrow.visible = false;
      }
      AR.step(dt);
      if (AR.shell) AR.shell.visible = tier === 'high' && cp.y < 6.5 && cp.distanceTo(cl) < 17;
      if (cine.on) cineStep(dt);
      else {
        cine.rush *= exp(-dt * 8);
        if (cine.end) {
          cine.end = 0;
          CAM.cut();
        }
      }
      cine.flash *= exp(-dt * 11);
      auraStep(dt);
      // 연출로 시간이 느려지면 불꽃과 고리도 조금 느리게
      const fd = dt * (cine.on && cine.ph > 1 ? 0.6 : 1);
      fxStep(fd);
      view(cine.on ? 0 : dt);
      locator.visible=!!live && live.phase==='play' && !cine.on && !inHand && live.level?.includes('human');
      stepTrail(dt);
      clearView();
      stepBlobs();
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
      if (post)
        post.render(scene, cam, {
          ex: EXP,
          focus: cine.on
            ? cam.position.distanceTo(cine.ph < 2 ? cA : ball.position)
            : cam.position.distanceTo(U.time.value - rT < 0.1 ? ball.position : cl),
          dof: tier === 'high' || deep > 0.45 ? deep : 0,
          rush: cine.rush,
          flash: cine.flash,
        });
      else {
        R.setRenderTarget(null);
        R.render(scene, cam);
      }
    },
  };
  setTier(tier);
  onProgress(1);
  return api;
}
