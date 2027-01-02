// 선수의 몸·얼굴·옷: 자료 읽기, 재질, 단계별 모양(LOD), 표정. 움직임은 people.js 가 맡는다.
// 모양은 tools/people 의 스크립트가 만든 assets/people/ 에서 온다.
import * as THREE from 'three';
import { PEOPLE as D } from './players.js';
const { min, max, abs, sin, cos, PI, exp } = Math,
  cl = (v, a, b) => max(a, min(b, v)),
  DIR = new URL('./assets/people/', import.meta.url).href;
export const IDS = Object.keys(D.chars);
// 이름이 없거나 숫자면 24명 가운데에서 돌려 쓴다. 24를 넘으면 살빛과 머리색을 조금 바꾼다
export function pickChar(id, variant) {
  if (variant == null && D.chars[id]) return { id, k: 0 };
  const n = variant ?? (typeof id === 'number' ? id : [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7));
  return { id: IDS[n % IDS.length], k: Math.floor(n / IDS.length) };
}
let BIN;
const IM = {};
const img = (n) =>
  new Promise((r, j) => {
    const i = new Image();
    i.onload = () => r(i);
    i.onerror = () => j(Error('그림을 읽지 못함: ' + n));
    i.src = DIR + n + '.webp';
  });
const FILES = ['detail', 'kitn', 'shoe', 'shoen', 'brow', 'mask_m', 'mask_f'];
export async function loadBody(on = () => {}) {
  if (BIN) return on(1);
  const names = [
    ...FILES,
    ...new Set(Object.values(D.chars).map((c) => 's_' + c.skin)),
    ...Object.keys(D.hair).map((h) => 'h_' + h),
  ];
  let n = 0;
  const tick = () => on(++n / (names.length + 3));
  await Promise.all([
    fetch(DIR + 'people.bin')
      .then((r) => {
        if (!r.ok) throw Error('선수 자료를 읽지 못함 ' + r.status);
        return r.arrayBuffer();
      })
      .then((b) => {
        BIN = b;
        n += 2;
        tick();
      }),
    ...names.map(async (k) => {
      IM[k] = await img(k);
      tick();
    }),
  ]);
}
const tex = (src, srgb, w) => {
  let i = src;
  if (w && w < src.width) {
    i = document.createElement('canvas');
    i.width = w;
    i.height = Math.round((w * src.height) / src.width);
    i.getContext('2d').drawImage(src, 0, 0, i.width, i.height);
  }
  const t = new THREE.Texture(i);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
};
const SH = {},
  T = (n, srgb, w) => (SH[n + (w || '')] ??= tex(IM[n], srgb, w));
// ── 모양 풀기 ─────────────────────────
const sl = (C, [o, n]) => new C(BIN, o, n);
const i16 = (r) => {
    const s = sl(Int16Array, r),
      d = new Float32Array(s.length);
    for (let i = 0; i < d.length; i++) d[i] = s[i] / 16000;
    return d;
  },
  uvs = (r) => {
    const s = sl(Uint16Array, r),
      d = new Float32Array(s.length);
    for (let i = 0; i < d.length; i++) d[i] = s[i] / 32767 - 0.25;
    return d;
  };
const TOPO = {};
// 머리 모양·골키퍼 여부가 같은 선수는 얼개를 함께 쓴다
function topo(hair, gk) {
  return (TOPO[hair + gk] ??= (() => {
    const ps = [...D.parts, ...(D.hair[hair] ? [D.hair[hair]] : [])],
      n = ps.reduce((a, p) => a + p.n, 0),
      uv = new Float32Array(n * 2),
      j = new Uint8Array(n * 4),
      w = new Uint8Array(n * 4),
      x = new Uint8Array(n * 4),
      mor = D.mor.map(() => new Float32Array(n * 3)),
      ix = [[], [], []];
    let o = 0;
    for (const p of ps) {
      uv.set(uvs(p.uv), o * 2);
      j.set(sl(Uint8Array, p.j), o * 4);
      w.set(sl(Uint8Array, p.w), o * 4);
      const q = sl(Uint8Array, p.x);
      for (let i = 0; i < p.n; i++) {
        x[(o + i) * 4] = p.pid * 16;
        x[(o + i) * 4 + 1] = q[i * 3];
        x[(o + i) * 4 + 2] = q[i * 3 + 1];
        x[(o + i) * 4 + 3] = q[i * 3 + 2];
      }
      p.mor?.forEach((r, m) => mor[m].set(i16(r), o * 3));
      if (p.name !== 'glove' || gk)
        for (let l = 0; l < 3; l++) {
          const r = p.lod[l];
          if (r) for (const v of sl(Uint16Array, r)) ix[l].push(v + o);
        }
      o += p.n;
    }
    const A = (a, k, nm) => new THREE.BufferAttribute(a, k, nm);
    return {
      n,
      uv: A(uv, 2),
      j: A(j, 4),
      w: A(w, 4, true),
      x,
      xa: A(x, 4, true),
      mor: mor.map((m) => A(m, 3)),
      ix: ix.map((i) => A(new Uint16Array(i), 1)),
    };
  })());
}
// ── 유니폼 그림 ─────────────────────────
// K: {a 바탕, b 무늬, t 테두리, s 반바지, k 양말, num 글자색, pat 무늬 이름, sp 가슴 글, crest(g,r)}
const sh = (hex, k) => {
  const c = new THREE.Color(hex),
    h = {};
  c.getHSL(h);
  return '#' + c.setHSL(h.h, h.s, cl(h.l * k, 0, 1)).getHexString();
};
const R0 = D.reg,
  FONT = '"Barlow Condensed","IBM Plex Sans KR","Arial Narrow",Arial,sans-serif';
export function kitCanvas(K, no, name, gk, S = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.scale(S / 1000, S / 1000);
  const box = ([a, b, y0, y1]) => [a * 1000, (1 - y1) * 1000, (b - a) * 1000, (y1 - y0) * 1000];
  g.fillStyle = K.a;
  g.fillRect(0, 0, 1000, 1000);
  const clip = (r, f) => {
    const [x, y, w, h] = box(r);
    g.save();
    g.beginPath();
    g.rect(x - 7, y - 7, w + 14, h + 14);
    g.clip();
    g.translate(x, y);
    f(w, h);
    g.restore();
  };
  const R = (x, y, w, h, f) => {
    g.fillStyle = f;
    g.fillRect(x, y, w, h);
  };
  const P = K.pat;
  const body = (w, h, back) => {
    const cx = w / 2;
    if (P === 'stripes') for (let i = -3; i <= 3; i++) R(cx + i * 84 - 21, -9, 42, h + 18, K.b);
    if (P === 'pins') for (let i = -16; i <= 16; i++) R(cx + i * 16 - 1.5, -9, 3, h + 18, K.b);
    if (P === 'hoops') for (let i = 0; i < 6; i++) R(-9, 60 + i * 92, w + 18, 46, K.b);
    if (P === 'half') R(back ? -9 : cx, -9, cx + 9, h + 18, K.b);
    if (P === 'sash') {
      const d = back ? -1 : 1;
      g.fillStyle = K.b;
      g.beginPath();
      g.moveTo(cx - 230 * d, 10);
      g.lineTo(cx - 120 * d, -10);
      g.lineTo(cx + 230 * d, 480);
      g.lineTo(cx + 120 * d, 500);
      g.fill();
    }
    if (P === 'chevron')
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = K.b;
        g.lineWidth = [40, 21, 9][i];
        g.beginPath();
        g.moveTo(cx - 300, 60 + i * 50);
        g.lineTo(cx, 250 + i * 50);
        g.lineTo(cx + 300, 60 + i * 50);
        g.stroke();
      }
    if (P === 'fade') {
      const q = g.createLinearGradient(0, 150, 0, h);
      q.addColorStop(0, K.a);
      q.addColorStop(1, K.b);
      R(-9, -9, w + 18, h + 18, q);
    }
    if (P === 'shards') {
      let r = back ? 11 : 7;
      const rn = () => (r = (r * 16807) % 2147483647) / 2147483647;
      g.fillStyle = K.b;
      for (let i = 0; i < 46; i++) {
        const x = rn() * w,
          y = rn() * h;
        g.globalAlpha = 0.25 + rn() * 0.55;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 50 + rn() * 60, y + 20 + rn() * 36);
        g.lineTo(x + 12 + rn() * 40, y + 70 + rn() * 80);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    // 톤온톤 무늬: 옅은 빗금. 가까이서만 보인다
    g.globalAlpha = 0.05;
    g.strokeStyle = '#000';
    g.lineWidth = 3;
    g.beginPath();
    for (let i = -h; i < w; i += 11) {
      g.moveTo(i, 0);
      g.lineTo(i + h, h);
    }
    g.stroke();
    g.globalAlpha = 1;
    // 래글런 절개선 아래 통기 패널과 이중 박음질. 밉맵을 만들 때 한 번만 그린다.
    for (const side of [1, -1]) {
      g.save();
      if (side < 0) { g.translate(w, 0); g.scale(-1, 1); }
      const seam = [[-8, 86], [46, 145], [58, 232], [43, h * .65], [49, h + 8]];
      g.beginPath();
      for (const [x, y] of seam) g.lineTo(x, y);
      g.lineTo(-8, h + 8);
      const d = g.createLinearGradient(0,0,58,0);
      d.addColorStop(0,'rgba(0,0,0,.26)');
      d.addColorStop(1,'rgba(0,0,0,.075)');
      g.fillStyle = d;
      g.fill();
      stitch(seam);
      stitch(seam.map(([x,y])=>[x+4,y]),'rgba(255,255,255,.18)');
      stitch([[44,144],[97,59],[w*.40,4]]);
      g.restore();
    }
    // 옆선, 밑단과 박음질
    for (const s of [0, 1]) {
      g.fillStyle = K.t;
      g.beginPath();
      const x = (v) => (s ? w - v : v);
      g.moveTo(x(-9), h * 0.4);
      g.lineTo(x(24), h * 0.44);
      g.quadraticCurveTo(x(34), h * 0.72, x(26), h + 9);
      g.lineTo(x(-9), h + 9);
      g.fill();
    }
    R(-9, h - 15, w + 18, 24, sh(K.a, 0.84));
    stitch([
      [-9, h - 17],
      [w + 9, h - 17],
    ]);
  };
  const stitch = (p, col = 'rgba(255,255,255,.30)') => {
    g.save();
    for (const [dy, s] of [
      [0, 'rgba(0,0,0,.32)'],
      [1.3, col],
    ]) {
      g.strokeStyle = s;
      g.lineWidth = 1.1;
      g.setLineDash([3.2, 1.8]);
      g.beginPath();
      p.forEach(([x, y], i) => (i ? g.lineTo(x, y + dy) : g.moveTo(x, y + dy)));
      g.stroke();
    }
    g.restore();
  };
  clip(R0.front, (w, h) => {
    body(w, h, false);
    g.save();
    g.translate(w / 2 + 88, 176);
    K.crest?.(g, 27);
    g.restore();
    // 제조사 무늬(지어낸 것)
    g.fillStyle = K.num;
    g.save();
    g.translate(w / 2 - 88, 176);
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(-19 + i * 13, 11);
      g.lineTo(-10 + i * 13, -11);
      g.lineTo(-3 + i * 13, -11);
      g.lineTo(-12 + i * 13, 11);
      g.fill();
    }
    g.restore();
    const t = K.sp || '';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.letterSpacing = '1.5px';
    g.font = `700 50px ${FONT}`;
    const q = min(1, 232 / max(1, g.measureText(t).width));
    g.font = `700 ${50 * q}px ${FONT}`;
    g.fillStyle = K.num;
    g.fillText(t, w / 2, 262);
  });
  clip(R0.back, (w, h) => {
    body(w, h, true);
  });
  // 소매: 어깨가 위, 끝단이 아래
  clip(R0.sleeve, (w, h) => {
    R(-9, -9, w + 18, h + 18, K.sl || K.a);
    if (P === 'hoops') for (let i = 0; i < 3; i++) R(-9, 18 + i * 66, w + 18, 34, K.b);
    R(-9, h - 30, w + 18, 40, K.t);
    R(-9, h - 37, w + 18, 4, K.num);
    // 양쪽 소매가 텍스처를 공유한다. 주장 완장은 셰이더에서 왼팔에만 입힌다.
    R(-9, h - 8, w + 18, 5, 'rgba(0,0,0,.18)');
    stitch([
      [-9, h - 26],
      [w + 9, h - 26],
    ]);
  });
  clip(R0.shorts, (w, h) => {
    R(-9, -9, w + 18, h + 18, K.s);
    // 바깥 옆선
    g.fillStyle = K.t === K.s ? K.a : K.t;
    g.beginPath();
    g.moveTo(w * 0.53 - 13, -9);
    g.lineTo(w * 0.53 + 13, -9);
    g.lineTo(w * 0.555 + 24, h + 9);
    g.lineTo(w * 0.555 - 24, h + 9);
    g.fill();
    stitch([[w*.53-16,0],[w*.555-27,h]]);
    stitch([[w*.53+16,0],[w*.555+27,h]]);
    const shadow = g.createLinearGradient(0,0,0,108);
    shadow.addColorStop(0,'rgba(0,0,0,.40)');
    shadow.addColorStop(1,'rgba(0,0,0,0)');
    R(-9,-9,w+18,118,shadow);
    R(-9, h - 13, w + 18, 22, sh(K.s, 0.84));
    stitch([
      [-9, h - 15],
      [w + 9, h - 15],
    ]);
  });
  clip(R0.sock, (w, h) => {
    R(-9, -9, w + 18, h + 18, K.k);
    R(-9, -9, w + 18, 27, K.kt || K.t);
    R(-9, 25, w + 18, 6, K.kt || K.t);
    g.globalAlpha = 0.09;
    for (let x = 0; x < w; x += 4.6) R(x, 0, 1.7, h, '#000');
    for (let y = 40; y < h; y += 3) R(0, y, w, 0.9, '#000');
    g.globalAlpha = 1;
  });
  return c;
}
let KN = 0;
const KID = new WeakMap(),
  KTEX = new Map();
const fid = (f) => (f ? (KID.has(f) ? KID.get(f) : (KID.set(f, ++KN), KN)) : 0);
function kitTex(K, low) {
  const k = JSON.stringify(K) + fid(K.crest) + low;
  let t = KTEX.get(k);
  if (!t) {
    t = tex(kitCanvas(K, 0, '', false, low ? 1024 : 2048), true);
    KTEX.set(k, t);
    if (KTEX.size > 12) {
      const [o, v] = KTEX.entries().next().value;
      KTEX.delete(o);
      v.dispose(); // 아직 쓰는 중이면 다음 그리기에서 저절로 다시 올라간다
    }
  }
  return t;
}
// 등 이름·번호와 작은 번호. 선수마다 하나
function decal(K, no, name, t) {
  const c = t?.image || document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const out = K.no2 || sh(K.a, 0.55),
    nm = String(name || '').toUpperCase();
  const w = (s, x, y, px, col, lw, mw) => {
    g.font = `700 ${px}px ${FONT}`;
    const q = min(1, mw / max(1, g.measureText(s).width));
    g.save();
    g.translate(x, y);
    g.scale(q, 1);
    if (lw) {
      g.strokeStyle = out;
      g.lineWidth = lw;
      g.strokeText(s, 0, 0);
    }
    g.fillStyle = col;
    g.fillText(s, 0, 0);
    g.restore();
  };
  g.letterSpacing = '3px';
  w(nm, 256, 42, 66, K.num, 5, 490);
  g.letterSpacing = '0px';
  w(String(no), 256, 240, 322, K.num, 20, 440);
  // 아래 줄: 앞가슴 번호(왼쪽), 반바지 번호(오른쪽)
  w(String(no), 128, 462, 96, K.num, 0, 220);
  w(String(no), 384, 462, 96, K.sn || K.num, 0, 220);
  if (!t) {
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.premultiplyAlpha = true;
  }
  t.needsUpdate = true;
  return t;
}
// ── 재질 ─────────────────────────────
// 온몸을 재질 하나로 그린다. 조각 번호: 0 살갗 1 눈 2 입속 3 셔츠 4 반바지 5 양말 6 축구화 7 장갑 8 머리 9 눈썹 10 속눈썹
const VP = `
attribute vec4 aux;uniform float uW,uT;uniform vec3 uSway;varying vec2 vU;varying float vA,vS,vC;flat varying int vK;
`;
const VB = `
#include <begin_vertex>
vU=uv;vA=aux.z;vC=aux.w;vS=step(0.,position.x);vK=int(aux.x*15.9375+.5);
if(aux.y>0.){
 if(vK==8){transformed+=uSway*aux.y*aux.y;}
 else{float f=aux.y*uW,a=atan(position.x,position.z);
  float w=sin(uT*13.+a*3.+position.y*19.)*.55+sin(uT*21.-a*5.+position.y*31.)*.3+sin(uT*7.3+a*2.)*.35;
  transformed+=objectNormal*(w*.011+.005)*f;transformed.z-=f*.012*(vK==3?1.:.5);}
}`;
const FP = `
varying vec2 vU;varying float vA,vS,vC;flat varying int vK;
uniform sampler2D tKit,tKitN,tDec,tSkin,tMask,tHair,tBrow,tShoe,tShoeN,tDet;
uniform vec3 uTint,uHair,uIris,uBt,uBt2,uGl,uCol;uniform vec4 uP;uniform vec2 uBrow,uGaze;uniform float uGloss,uCap;
// uP: x 두피에 비치는 머리색, y 수염, z 볼의 붉은 기, w 재질 단계(0 멀리 1 가까이)
float gR,gA,gSh;vec2 gN;vec3 gT;float gH;
vec2 decuv(vec2 u,vec4 r){return (u-r.xy)/(r.zw-r.xy);}
bool inb(vec2 u){return all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)));}
float nz(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5453);}
`;
const FM = `
gN=vec2(0.);gA=vA;gR=.8;gSh=0.;gH=0.;gT=vec3(0.);
vec2 dux=dFdx(vU),duy=dFdy(vU);
 // 애니메이션과 머리 흔들림이 모두 적용된 카메라 공간에서 접선 방향을 구한다.
 vec3 dpX=dFdx(-vViewPosition),dpY=dFdy(-vViewPosition);
 float uvFoot=max(length(dux),length(duy));
 float collarWidth=max(.001,fwidth(vC)*.7);
if(vK==0){
 vec4 s=textureGrad(tSkin,vU,dux,duy);vec3 k=textureGrad(tMask,vU,dux,duy).rgb;
 vec3 c=s.rgb*uTint;c=mix(c,uHair*.55+c*.10,k.r*uP.x);c=mix(c,uHair*.5+c*.42,k.g*uP.y);
 float hd=step(vU.x,.72);
 diffuseColor.rgb=c;gR=.58-k.b*uGloss*hd-uGloss*.22;
 if(uP.w>.9){
  vec2 p=textureGrad(tDet,vU*vec2(14.,21.),dux*vec2(14.,21.),duy*vec2(14.,21.)).rg*2.-1.;
  gN=p*.14;gR=clamp(gR+.055*p.x,.30,.66);
 }
 // 밝은 이마·콧등과 매트한 수염 부분을 구분하고, 눈 주변과 콧방울의 굴곡을 살린다.
 gA*=.82+.18*vA;
 gR=mix(gR,.72,clamp(k.g*uP.y+k.r*uP.x,0.,1.));
 diffuseColor.rgb*=vec3(1.,.975,.955)+vec3(.018,.025,.036)*vA;
 // 달리면 뺨에 약간 혈색이 돌고 이마와 코가 반짝인다.
 diffuseColor.rgb*=1.+uP.z*hd*(1.-k.r)*(1.-k.g)*vec3(.09,-.018,-.028);
}else if(vK==1){
 vec2 d=vU*2.-1.-uGaze;float r=length(d),an=atan(d.y,d.x);
 // 카메라가 멀어질수록 홍채의 가느다란 결을 평균내어 깜박임을 막는다.
 float detail=1.-smoothstep(.009,.048,uvFoot);
 float fb=.79+.21*detail*sin(an*23.+sin(an*7.)*2.)*smoothstep(.12,.3,r);
 float blur=clamp(uvFoot*.85,.018,.16);
 vec3 ir=mix(vec3(dot(uIris,vec3(.33))),uIris,.6)*fb*mix(1.25,.7,smoothstep(.16,.42,r))*(1.+.7*(1.-smoothstep(-.35,.15,d.y)));
 vec3 w=mix(vec3(.66,.64,.62),vec3(.60,.40,.36),smoothstep(.55,1.05,length(vU*2.-1.))*.75);
 vec3 c=mix(ir,w,smoothstep(.458-blur,.458+blur,r));c*=mix(1.,.30,smoothstep(.33,.435,r)*(1.-smoothstep(.435,.51,r)));
 c=mix(vec3(.006),c,smoothstep(.17-blur,.17+blur,r));
 c*=mix(1.,.42,smoothstep(.02,.62,vU.y*2.-1.));
 // 눈꺼풀 아래 부드러운 그늘과 각막의 둥근 반사면
 diffuseColor.rgb=c;gR=.16;gA=mix(.37,1.,vA);
 gN=d*.20*(1.-smoothstep(.20,.60,r));
}else if(vK==2){
 diffuseColor.rgb=vU.x>.5?vec3(.30,.075,.065):vec3(.74,.71,.65);gR=.35;gA=vU.x>.5?.35:.62;
}else if(vK<=5){
 vec3 c=textureGrad(tKit,vU,dux,duy).rgb;
 if(vK==3){vec2 q=decuv(vU,vec4(.555,.565,.885,.915));if(inb(q)&&vU.x>.45){vec4 e=textureGrad(tDec,vec2(q.x,mix(.20,1.,q.y)),dux/vec2(.33,.4375),duy/vec2(.33,.4375));c=c*(1.-e.a)+e.rgb;gSh=-e.a;}
  q=decuv(vU,vec4(.17,.615,.27,.675));if(inb(q)){vec4 e=textureGrad(tDec,q*vec2(.5,.2),dux*vec2(5.,3.3),duy*vec2(5.,3.3));c=c*(1.-e.a)+e.rgb;gSh=-e.a;}}
 else if(vK==4&&vS>.5){vec2 q=decuv(vU,vec4(.575,.065,.685,.140));if(inb(q)){vec4 e=textureGrad(tDec,q*vec2(.5,.2)+vec2(.5,0.),dux*vec2(4.5,2.6),duy*vec2(4.5,2.6));c=c*(1.-e.a)+e.rgb;gSh=-e.a;}}
 if(vC>.3){c=mix(c,uCol,smoothstep(.56-collarWidth,.56+collarWidth,vC));c*=.78+.22*smoothstep(.0,.03+collarWidth,abs(vC-.56));}
 if(uCap>.5&&vK==3&&vS>.5&&vU.y<.43){
  // 한 쪽 소매만 쓰므로 주장 전용 2048² 유니폼 복사본이 필요 없다.
  vec2 p=vU-vec2(.183,.294);
  float aa=max(.0005,.56*uvFoot),y=abs(p.y);
  float band=1.-smoothstep(.024-aa,.024+aa,y);
  float hem=smoothstep(.019-aa,.019+aa,y);
  float mark=(1.-smoothstep(.003-aa,.003+aa,abs(length(p)-.012)))*
      (1.-smoothstep(.005-aa,.005+aa,p.x-abs(p.y)*.72));
  c=mix(c,mix(vec3(1.,.62,.025),vec3(.014,.025,.05),max(hem,mark)),band);
 }
 vec3 n=vK==5?vec3(.5,.5,.8):textureGrad(tKitN,vU,dux,duy).rgb;
 float wv=.62;
 if(uP.w>.9 && uvFoot<.005) wv=textureGrad(tDet,vU*vec2(12.),dux*12.,duy*12.).b;
 gN=(n.xy*2.-1.)*mix(.78,1.32,uP.w);if(vK!=5&&vU.x<.455&&vU.y<.43&&vS<.5||vK==4&&vS<.5)gN.x=-gN.x;
 diffuseColor.rgb=c*mix(.79,1.04,smoothstep(.27,.92,n.b))*(1.+(wv-.62)*(gSh<0.?.06:.29));
 gR=.76+gSh*.29+.125*(wv-.62);gSh=1.+gSh*.8;gA=vA*mix(.68,1.,smoothstep(.3,.83,n.b));
}else if(vK==6){
 vec3 m=textureGrad(tShoe,vU,dux,duy).rgb,n=textureGrad(tShoeN,vU,dux,duy).rgb;
 vec3 c=mix(uBt,uBt2,m.r);c=mix(c,mix(uBt2,vec3(.92),.55),n.b*.8);
 c=mix(c,mix(uBt2*.6,vec3(.05),.35),m.g);if(vU.x>.97)c=mix(vec3(.85),uBt2,.25);
 diffuseColor.rgb=c*m.b;gN=(n.xy*2.-1.)*1.2;gR=mix(.30,.5,max(m.g,n.b));gA=vA;
}else if(vK==7){
 float pm=smoothstep(.45,.62,vU.y),wr=step(vU.x,.16);
 vec3 c=mix(uGl,vec3(.90,.91,.93),pm);c=mix(c,uGl*.25,wr);
 float s=smoothstep(.46,.5,abs(fract(vU.x*9.)-.5));c*=1.-.35*s*(1.-pm);
 diffuseColor.rgb=c;gR=mix(.62,.85,pm);gN=(textureGrad(tDet,vU*8.,dux*8.,duy*8.).rg*2.-1.)*.4;
}else if(vK==8){
 vec4 h=textureGrad(tHair,vU,dux,duy);float w=max(length(dux),length(duy))*1024.;
 float a=h.a*(1.+max(0.,log2(max(w,1.)))*.22);if(a<mix(.42,.16+.56*nz(gl_FragCoord.xy),uP.w*.9))discard;
 vec2 dr=normalize(h.gb*2.-1.+1e-4);float th=.5*atan(dr.y,dr.x);
 float dt=dux.x*duy.y-dux.y*duy.x;vec3 pu=(dpX*duy.y-dpY*dux.y)*sign(dt),pv=(dpY*dux.x-dpX*duy.x)*sign(dt);
 gT=normalize(cos(th)*pu+sin(th)*pv+vec3(1e-7));gH=h.r;
 diffuseColor.rgb=uHair*(.34+1.05*h.r)*mix(.55,1.,vA);gR=.62;gA=vA*mix(.5,1.,h.r);gSh=0.;
}else{
 vec2 u=vK==9?vU*vec2(.25,.5)+uBrow:vU*vec2(.25,.5)+vec2(.5,0.);
 float a=textureGrad(tBrow,u,dux*vec2(.25,.5),duy*vec2(.25,.5)).r*(vK==10?.8:1.);
 float w=max(length(dux),length(duy))*256.;a*=1.+max(0.,log2(max(w,1.)))*.5;
 // 가장자리를 흩뜨려 부드럽게
 if(a<(vK==9?.16+.5*nz(gl_FragCoord.xy):.22+.6*nz(gl_FragCoord.xy)))discard;
 diffuseColor.rgb=vK==9?uHair*1.05+.012:uHair*.3+.008;gR=.8;gA=1.;
}
gA=clamp(gA,0.,1.);
`;
const FN = `
if(vK==8)normal=normalize(vNormal);else if(vK>8&&dot(normal,vViewPosition)<0.)normal=-normal;
if(dot(gN,gN)>1e-6){
 vec3 q0=dpX,q1=dpY;vec3 N=normal;
 vec3 a=cross(q1,N),b=cross(N,q0);vec3 t=a*dux.x+b*duy.x,bt=a*dux.y+b*duy.y;float dd=max(dot(t,t),dot(bt,bt));
 float sc=dd==0.?0.:inversesqrt(dd);normal=normalize(t*(gN.x*sc)+bt*(gN.y*sc)+N);
}
`;
// 살갗은 빛이 스며 그늘 경계가 붉게 번지고, 머리카락은 결을 따라 길게 빛난다
const LP = THREE.ShaderChunk.lights_physical_pars_fragment
  .replace(
    'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
    `if(vK==0){float nl=dot(geometryNormal,directLight.direction);vec3 w=vec3(.42,.17,.10);vec3 q=clamp((nl+w)/(1.+w),0.,1.);
 float bk=pow(clamp(dot(geometryViewDir,-normalize(directLight.direction+geometryNormal*.35)),0.,1.),4.)*.22*(1.-gA*.5);
 reflectedLight.directDiffuse+=directLight.color*(mix(q,vec3(clamp(nl,0.,1.)),.25)+vec3(bk,bk*.28,bk*.14))*BRDF_Lambert(material.diffuseColor);}
else if(vK==8){float nl=clamp(dot(geometryNormal,directLight.direction)*.65+.35,0.,1.);
 reflectedLight.directDiffuse+=directLight.color*nl*nl*BRDF_Lambert(material.diffuseColor);
 vec3 T=gT;vec3 H=normalize(directLight.direction+geometryViewDir);
 T=normalize(T-geometryNormal*dot(T,geometryNormal)+vec3(1.e-6));
 float th=dot(T,H)+(gH-.55)*.30,t2=dot(T,H)+(gH-.5)*.45;
 float s1=pow(sqrt(max(0.,1.-th*th)),90.),s2=pow(sqrt(max(0.,1.-t2*t2)),20.);
 float vis=smoothstep(-.1,.5,dot(geometryNormal,directLight.direction))*gA;
 reflectedLight.directSpecular+=directLight.color*vis*(vec3(.028,.026,.024)*s1+(material.diffuseColor*.38+.005)*s2);}
else reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );`,
  )
  .replace(
    'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );',
    'if(vK!=8)reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material )*(vK==0?1.25:1.);',
  );
export const shaderOK = LP.includes('vK==0') && LP.includes('vK!=8');
const DFLT = {};
function material(u) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 });
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = VP + s.vertexShader.replace('#include <begin_vertex>', VB);
    s.fragmentShader = (FP + s.fragmentShader)
      .replace('#include <map_fragment>', FM)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <normal_fragment_maps>', FN)
      .replace('#include <lights_physical_pars_fragment>', LP)
      .replace(
        '#include <aomap_fragment>',
        `{vec3 ac=vK==0?pow(vec3(gA),vec3(.62,.95,1.05)):vec3(gA);reflectedLight.indirectDiffuse*=ac;reflectedLight.indirectSpecular*=vK==1?.8:gA*gA;
 reflectedLight.directDiffuse*=mix(vec3(1.),ac,.45);reflectedLight.directSpecular*=mix(1.,gA,.5);
 float nv=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
 if(vK>=3&&vK<=5)reflectedLight.indirectDiffuse+=(diffuseColor.rgb+.03)*pow(nv,3.)*.30*gSh*gA*(reflectedLight.indirectDiffuse/(diffuseColor.rgb+.02));
 if(vK==0)reflectedLight.indirectDiffuse*=1.+vec3(.18,.058,.028)*nv*nv;
 if(vK==1){
   reflectedLight.indirectSpecular*=mix(.40,1.,gA);
   // 관중석 윗부분의 하늘이 각막에 비친 작은 반사점. 시점과 눈 표면에 따라 움직인다.
   vec3 envDir=reflect(-normalize(vViewPosition),normal);
   float sky=dot(envDir,vec3(-.376,.564,.736));
   float edge=clamp(uvFoot*.45,.003,.04);
   float glint=smoothstep(.984-edge,.984+edge,sky)*(1.-smoothstep(.018,.105,uvFoot));
   reflectedLight.indirectSpecular+=vec3(.78,.88,1.)*glint*gA;
 }
 // 조명탑을 등진 옷과 머리카락의 가장자리. 기존 법선으로 계산한다.
 if(vK==3||vK==8)reflectedLight.indirectSpecular+=vec3(.068,.090,.124)*nv*nv*nv*max(0.,normal.y+.22)*gA;}`,
      );
  };
  m.customProgramCacheKey = () => 'soccer-body-7';
  return m;
}
const col = (h) => new THREE.Color(h);
// 축구화 색 다섯 벌
const BOOT = [
  ['#f4f5f7', '#1b3f9c'],
  ['#ffd21a', '#15181f'],
  ['#ff5a1f', '#fff2df'],
  ['#1a1d24', '#39e08a'],
  ['#27c2ee', '#f6fbff'],
];
const HALF = D.bones.map((n, i) => (/H_/.test(n) ? [i, D.bones.indexOf(n.replace(/^(\w+?)H_(\w)$/, (_, a, s) => ({ Sho: 'Arm', Elb: 'Fore', Hip: 'Leg', Kne: 'Shin' })[a] + s))] : null)).filter(Boolean);
const V = new THREE.Vector3(),
  Q1 = new THREE.Quaternion(),
  ZZ = new THREE.Vector3(0, 0, 1),
  CLAV = [
    ['ClavL', 'ArmL', [0.66, -0.75, 0], 1, 'ShoH_L'],
    ['ClavR', 'ArmR', [-0.66, -0.75, 0], -1, 'ShoH_R'],
  ].map(([c, a, r, g, h]) => [D.bones.indexOf(c), D.bones.indexOf(a), r, g, D.bones.indexOf(h)]);
let SEED = 1;
/** 몸을 만든다. body 는 뼈와 살이 들어갈 Group.
 * → {bones, J, scale, mesh, tick(dt,sp,head), mood(name,v), setKit, dispose, lod} */
export function buildBody(body, who, { variant, kit, no = 10, name = '', gk = false, low = false } = {}) {
  const { id, k: extra } = pickChar(who, variant),
    C = D.chars[id],
    TP = topo(C.hair, gk),
    J = C.J;
  const bones = D.bones.map((n, i) => {
    const b = new THREE.Bone(),
      p = D.par[i],
      r = J[i];
    b.name = n;
    if (p < 0) b.position.fromArray(r);
    else b.position.set(r[0] - J[p][0], r[1] - J[p][1], r[2] - J[p][2]);
    return b;
  });
  bones.forEach((b, i) => D.par[i] >= 0 && bones[D.par[i]].add(b));
  body.add(bones[0]);
  const sk = new THREE.Skeleton(
    bones,
    J.map((r) => new THREE.Matrix4().makeTranslation(-r[0], -r[1], -r[2])),
  );
  const pos = (C._p ??= new THREE.BufferAttribute(i16(C.p), 3)),
    nor = (C._n ??= new THREE.BufferAttribute(sl(Int8Array, C.nr), 3, true));
  const G = (C['_g' + gk] ??= TP.ix.map((ix, l) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', pos);
    g.setAttribute('normal', nor);
    g.setAttribute('uv', TP.uv);
    g.setAttribute('aux', TP.xa);
    g.setAttribute('skinIndex', TP.j);
    g.setAttribute('skinWeight', TP.w);
    g.setIndex(ix);
    if (!l) {
      g.morphAttributes.position = TP.mor;
      g.morphTargetsRelative = true;
    }
    return g;
  }));
  // 24명을 넘으면 살빛·머리색을 조금 흔든다
  const rn = (s) => {
      const x = sin((extra * 7 + s) * 91.7) * 4375.5;
      return x - Math.floor(x);
    },
    tint = new THREE.Vector3(...C.tint).multiplyScalar(/n|b/.test(C.skin) ? 1.06 : 0.9),
    hc = col(C.hc);
  if (extra) {
    tint.multiplyScalar(0.92 + rn(1) * 0.16);
    hc.offsetHSL(0, 0, (rn(2) - 0.4) * 0.1);
  }
  const bt = BOOT[(C.bt + extra) % 5],
    W = low ? 512 : 0,
    val = (value) => ({ value });
  const u = {
    uW: val(0),
    uT: val(SEED * 3.7),
    uSway: val(new THREE.Vector3()),
    tKit: val(kitTex(kit, low)),
    tKitN: val(T('kitn', false, W)),
    tDec: val(decal(kit, no, name)),
    tSkin: val(T('s_' + C.skin, true, W)),
    tMask: val(T(C.fem ? 'mask_f' : 'mask_m', false, W)),
    tHair: val(T(D.hair[C.hair] ? 'h_' + C.hair : 'h_D', false, W)),
    tBrow: val(T('brow', false)),
    tShoe: val(T('shoe', false)),
    tShoeN: val(T('shoen', false)),
    tDet: val(T('detail', false)),
    uTint: val(tint),
    uHair: val(hc),
    uIris: val(col(C.iris)),
    uBt: val(col(kit.bt2 ? kit.bt : bt[0])),
    uBt2: val(col(kit.bt2 || bt[1])),
    uCol: val(col(kit.cl || kit.t)),
    uGl: val(col(kit.gl || '#e8ff3a')),
    uP: val(new THREE.Vector4(D.hair[C.hair] ? 0.8 : 0.93, C.beard * 0.75, 0, .55)),
    uBrow: val(new THREE.Vector2((C.brow % 6 % 4) * 0.25, C.brow % 6 < 4 ? 0.5 : 0)),
    uGaze: val(new THREE.Vector2()),
    uGloss: val(0.16),
    uCap: val(no === 10 || kit.captain ? 1 : 0),
  };
  const m = new THREE.SkinnedMesh(G[1], material(u));
  m.bind(sk, new THREE.Matrix4());
  m.castShadow = m.receiveShadow = true;
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.4);
  m.morphTargetInfluences = D.mor.map(() => 0);
  m.morphTargetDictionary = Object.fromEntries(D.mor.map((n, i) => [n, i]));
  body.add(m);
  // 화면에 보이는 크기로 단계를 고른다. 경계에서 깜박이지 않게 여유를 둔다
  let lv = 1,
    fix = null;
  const S0 = 1.35 * C.hgt * (1.8 / C.H);
  m.onBeforeRender = (R, sc, cam) => {
    if (fix != null || !cam.isPerspectiveCamera) return;
    V.setFromMatrixPosition(m.matrixWorld);
    V.y += 1.2;
    const d = max(0.3, V.distanceTo(cam.position)),
      s = 2.4 / (d * Math.tan((cam.fov * PI) / 360) * 2), // 화면 높이에서 키가 차지하는 비율
      // 6인치 화면의 골 장면과 다시 보기에도 얼굴 표정과 축구화 스터드를 남긴다.
      a = low ? 0.49 : 0.36,
      b = low ? 0.125 : 0.085,
      h = 0.88;
    const n = s > a * (lv === 0 ? h : 1) ? 0 : s > b * (lv <= 1 ? h : 1) ? 1 : 2;
    if (n !== lv) setLod(n);
  };
  const setLod = (n) => {
    lv = n;
    m.geometry = G[n];
    u.uP.value.w = n === 0 ? 1 : n === 1 ? 0.55 : 0;
  };
  // 머리뼈 기준 두 눈의 중점. 가까이에서만 실제 고개 자세를 반영해 공을 본다.
  const gazeTarget = new THREE.Vector3();
  const eyes = new THREE.Vector3(0,.045,.05);
  const eyePart = D.parts.find(p=>p.pid===1);
  if (eyePart) {
    const offset = D.parts.slice(0,D.parts.indexOf(eyePart)).reduce((n,p)=>n+p.n,0);
    eyes.fromBufferAttribute(pos,offset).add(V.fromBufferAttribute(pos,offset+eyePart.n/2)).multiplyScalar(.5);
    eyes.sub(V.fromArray(J[5]));
  }
  const smooth = x => x*x*(3-2*x);
  // 눈 깜박임과 표정
  let bl = 1 + Math.random() * 4,
    bt0 = 0,
    gz = 0,
    gx = 0,
    gy = 0,
    swv = 0,
    sw = 0;
  const F = m.morphTargetInfluences,
    want = { joy: 0, focus: 0, sad: 0 };
  SEED++;
  return {
    id,
    J,
    bones,
    mesh: m,
    scale: S0,
    setLod(n) {
      fix = n;
      if (n != null) setLod(n);
    },
    get level() {
      return lv;
    },
    mood(n, v = 1) {
      want.joy = want.focus = want.sad = 0;
      if (Object.hasOwn(want,n)) want[n] = cl(v,0,1);
    },
    // 자세를 정한 뒤 부른다. sp 는 몸 크기 기준 속도, turn 은 도는 빠르기
    tick(dt, sp, turn = 0, look = null) {
      // 팔을 들면 빗장뼈가 따라 올라가 어깨가 꺼지지 않는다
      for (const [c, a, r, g, hs] of CLAV) {
        const y = V.fromArray(r).applyQuaternion(bones[a].quaternion).y;
        const k = y > -0.15 ? (y + 0.15) * 0.42 : 0.17 * Math.max(-1, Math.min(0, (y + 0.25) / 0.45));
        Q1.setFromAxisAngle(ZZ, g * k);
        bones[c].quaternion.multiply(Q1);
        bones[a].quaternion.premultiply(Q1.invert());
        // 팔을 내리면 소매 어깨가 부풀지 않게 조금 오므린다
        bones[hs].scale.setScalar(1 - 0.16 * Math.min(1, Math.max(0, -k / 0.17)));
      }
      for (const [h, s] of HALF) {
        const a = bones[s].quaternion,
          q = bones[h].quaternion,
          g = a.w < 0 ? -1 : 1;
        q.set(a.x * g, a.y * g, a.z * g, a.w * g + 1).normalize(); // 절반만 돈다
      }
      // 숨을 고르면 서서히 식는다. 임의로 깜박이지 않도록 시간 상수로 보간한다.
      const exertion = u.uP.value;
      exertion.z += (cl((sp - 1.5) / 5, 0, 1) - exertion.z) * (1 - exp(-dt * (sp > 3 ? 0.48 : 0.10)));
      u.uGloss.value = 0.15 + exertion.z * 0.13;
      u.uT.value += dt;
      u.uW.value = 0.1 + cl(sp / 4.5, 0, 1) * 0.9;
      // 묶은 머리: 달리면 뒤로 뜨고 걸음마다 흔들린다
      const run = cl(sp / 4.5, 0, 1);
      swv += (-turn * 0.02 - sw) * 60 * dt - swv * 5 * dt;
      sw = cl(sw + swv * dt, -0.12, 0.12);
      u.uSway.value.set(sw + sin(u.uT.value * 9) * 0.02 * run, 0.03 * run + sin(u.uT.value * 18) * 0.018 * run, -0.07 * run);
      bl -= dt;
      if (bl <= 0) {
        bl = 2.2 + Math.random() * 3.6;
        bt0 = 0.19;
      }
      // 빨리 감고 잠깐 멈춘 다음 천천히 뜬다. 기기별 화면 주기와 무관하게 보간한다.
      bt0 = max(0, bt0 - dt);
      const blink = smooth(cl(min((.19-bt0)/.058,bt0/.112),0,1));
      const k = 1-exp(-dt*8);
      F[1] += (want.joy - F[1]) * k;
      F[2] += (want.focus - F[2]) * k;
      F[3] += (want.sad - F[3]) * k;
      F[0] = blink * (1 - F[1]*.27 - F[2]*.23 - F[3]*.16);
      // 목적 없는 큰 눈동자 움직임 대신 공을 주시하면서 작은 시선 이동을 더한다.
      gz -= dt;
      if (gz <= 0) {
        gz = .35 + Math.random() * 1.3;
        gx = Math.random() - .5;
        gy = Math.random() - .5;
      }
      let tx = gx*.14, ty = gy*.07;
      if (lv===0 && look && Number.isFinite(look.x+look.y+look.z) && F[1]+F[3]<.75) {
        const target = bones[5].worldToLocal(gazeTarget.copy(look)).sub(eyes);
        // 등 뒤의 공을 억지로 쳐다보지 않는다. 옆눈과 아래쪽 시선을 눈꺼풀 안으로 제한한다.
        const dist = max(.1,target.length());
        const w = smooth(cl((target.z/dist+.3)*2.5,0,1)) * (1-F[1]-F[3]);
        tx += w*(cl(target.x/dist,-.32,.32)-tx*.83);
        ty += w*(cl(target.y/dist,-.24,.21)-ty*.83);
      }
      const g = u.uGaze.value, follow = 1-exp(-dt*28);
      g.x += (tx - g.x) * follow;
      g.y += (ty - g.y) * follow;
    },
    setKit(K, no, name) {
      u.tKit.value = kitTex(K, low);
      u.uCap.value = no === 10 || K.captain ? 1 : 0;
      decal(K, no, name, u.tDec.value);
      u.uCol.value.set(K.cl || K.t);
      u.uGl.value.set(K.gl || '#e8ff3a');
      u.uBt.value.set(K.bt2 ? K.bt : bt[0]);
      u.uBt2.value.set(K.bt2 || bt[1]);
    },
    dispose() {
      m.material.dispose();
      u.tDec.value.dispose();
      sk.dispose();
    },
  };
}
