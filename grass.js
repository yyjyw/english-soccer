// 잔디: 구운 풀잎 타일 + 계산으로 그리는 흰 선(어느 거리에서도 또렷하다) + 카메라 앞에만 서는 진짜 풀잎
import * as THREE from 'three';
import * as SIM from './sim.js';
const { F, SPOT } = SIM,
  BOX = SIM.BOX || [13, 16],
  SMALL = SIM.SMALL || [4.6, 8.4],
  CR = SIM.CR || 7.5,
  ARC = SIM.ARC || CR,
  PI = Math.PI,
  f = (x) => Number(x).toFixed(4);
export const RUN = 5.9; // 선 밖으로 깔리는 폭
// 고르게 퍼진 구름 무늬(이어붙임). 채널마다 결의 크기가 다르다
function cloudTex(n = 256) {
  let r = 11;
  const R = () => (r = (r * 16807) % 2147483647) / 2147483647,
    d = new Uint8Array(n * n * 4),
    N = [4, 9, 23, 61].map((m) => {
      const a = Float32Array.from({ length: m * m }, R),
        s = (t) => t * t * (3 - 2 * t);
      return (x, y) => {
        x *= m;
        y *= m;
        const i = Math.floor(x),
          j = Math.floor(y),
          u = s(x - i),
          v = s(y - j),
          q = (p, k) => a[(p % m) + (k % m) * m];
        return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
      };
    });
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const q = N.map((g) => g(x / n, y / n) * 255);
      d.set([q[0] * 0.6 + q[1] * 0.4, q[1] * 0.65 + q[2] * 0.35, q[2] * 0.6 + q[3] * 0.4, q[3]], (y * n + x) * 4);
    }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const flat = (r, g, b) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};
// 땅과 풀잎이 함께 쓰는 색·선 계산. TC(uv) 는 쪽마다 다르게 정한다
const COMMON = `
uniform sampler2D tC;uniform float uIce;uniform vec2 uMow;
float bx(float d,float h,float w){return (clamp(d+.5*w,-h,h)-clamp(d-.5*w,-h,h))/w;}
// 흰 선이 그 자리를 덮는 비율. a,b: 화면 한 칸이 땅에서 차지하는 두 방향
float chalk(vec2 p,vec2 a,vec2 b){vec2 q=abs(p);if(q.x>${f(F.L + 0.4)}||q.y>${f(F.W + 0.4)})return 0.;
 float wx=max(length(vec2(a.x,b.x)),.012),wy=max(length(vec2(a.y,b.y)),.012);const float h=.06;float c=0.;
 #define RING(o,r) {vec2 v=q-o;float l=max(length(v),1e-3);v/=l;float w=max(length(vec2(dot(v,a),dot(v,b))),.012);ring=bx(l-r,h,w);}
 float ring;vec2 e=vec2(${f(F.L)},${f(F.W)}),z0=vec2(0.);
 c=max(c,bx(q.y-e.y,h,wy)*bx(q.x,e.x+h,wx));c=max(c,bx(q.x-e.x,h,wx)*bx(q.y,e.y+h,wy));c=max(c,bx(q.x,h,wx)*bx(q.y,e.y,wy));
 c=max(c,bx(q.x-${f(F.L - BOX[0])},h,wx)*bx(q.y,${f(BOX[1])}+h,wy));c=max(c,bx(q.y-${f(BOX[1])},h,wy)*bx(q.x-${f(F.L - BOX[0] / 2)},${f(BOX[0] / 2)},wx));
 c=max(c,bx(q.x-${f(F.L - SMALL[0])},h,wx)*bx(q.y,${f(SMALL[1])}+h,wy));c=max(c,bx(q.y-${f(SMALL[1])},h,wy)*bx(q.x-${f(F.L - SMALL[0] / 2)},${f(SMALL[0] / 2)},wx));
 RING(z0,${f(CR)}) c=max(c,ring);
 RING(vec2(${f(F.L - SPOT)},0.),${f(ARC)}) c=max(c,ring*step(q.x,${f(F.L - BOX[0])}));
 RING(e,1.) c=max(c,ring*step(q.x,e.x)*step(q.y,e.y));
 {float w=max(wx,wy);c=max(c,clamp((.17-length(q))/w+.5,0.,1.));c=max(c,clamp((.13-length(q-vec2(${f(F.L - SPOT)},0.)))/w+.5,0.,1.));}
 return clamp(c,0.,1.);}
// 잔디깎이가 두 방향으로 지나간 자국. 멀어지면 부드럽게 섞인다.
float mowing(float x,float k){return clamp(cos(x*3.14159*uMow.x)/k,-1.,1.)*min(1.,2.2/(1.+k));}
float inside(vec2 p){return step(abs(p.x),${f(F.L + 0.2)})*step(abs(p.y),${f(F.W + 0.2)});}
// x: 깎은 결(-1,1), y: 닳은 정도, z: 큰 얼룩
vec3 turf(vec2 p,float w){vec3 n1=TC(p*.021).rgb,n2=TC(p.yx*.083+.3).rgb;
 float k=3.14159*uMow.x*(w+.05);float band=mix(mowing(p.x,k),mowing(p.y,k),uMow.y)*inside(p);
 vec2 q=abs(p);vec2 m=(q-vec2(${f(F.L - 1.5)},0.))/vec2(2.1,3.0);float wear=exp(-dot(m,m))*.95;m=(q-vec2(${f(F.L - SPOT)},0.))/vec2(.8,.7);wear+=exp(-dot(m,m))*.45;m=q/vec2(1.5,1.3);wear+=exp(-dot(m,m))*.28;m=(q-vec2(0.,${f(F.W - 0.3)}))/vec2(9.,.6);wear+=exp(-dot(m,m))*.16;
 wear*=smoothstep(.25,.72,n2.g*.6+n2.b*.4+wear*.12);return vec3(band,clamp(wear,0.,1.),n1.r*.65+n2.r*.35);}
// 풀잎 끝의 황록빛과 뿌리의 청록빛. 키가 작은 마모 부위에는 흙색이 드러난다.
vec3 green(vec3 t,float h){vec3 c=mix(vec3(.012,.075,.019),vec3(.054,.151,.029),t.z);
 c*=mix(vec3(.88,.95,1.09),vec3(1.14,1.05,.91),h);c=mix(c,vec3(.168,.140,.066),t.y*.62);return c;}
`;
// 경기마다 새로 까는 잔디. 태클의 진행 방향으로 남는 두 줄의 흠집을
// 1채널 텍스처에 누적한다. 흠집이 생기는 프레임에만 GPU에 보낸다.
export function makeWear(low) {
  const density = low ? 4 : 8, width = 80 * density, height = 52 * density,
    data = new Uint8Array(width * height),
    map = new THREE.DataTexture(data, width, height, THREE.RedFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  let used = false;
  function scar(x, z, yaw) {
    if (!Number.isFinite(x + z + yaw)) return;
    const sx = Math.sin(yaw), sz = Math.cos(yaw), X = width / 2 + x * density, Y = height / 2 + z * density;
    for (const side of [-1, 1]) {
      const n = Math.round(density * (1.1 + Math.random() * .65));
      for (let i = 0; i < n; i++) {
        const delta = side * .14 * density + Math.random() * .8 - .4,
          u = Math.floor(X + sx * i + sz * delta), v = Math.floor(Y + sz * i - sx * delta);
        if (u < 0 || u >= width || v < 0 || v >= height) continue;
        const k = u + width * v;
        data[k] = Math.max(data[k], (90 + Math.random() * 165) * (1 - .85 * i / n));
        used = true;
      }
    }
    if (used) map.needsUpdate = true;
  }
  function resetWear() {
    if (!used) return;
    data.fill(0);
    map.needsUpdate = true;
    used = false;
  }
  return { map, scar, resetWear };
}

export function buildGrass(scene, U, { low = false } = {}) {
  const wear = makeWear(low);
  const GR = {
      tC: { value: cloudTex(low ? 128 : 256) },
      tWear: { value: wear.map },
      tA: { value: flat(102, 102, 102) },
      tN: { value: flat(128, 128, 128) },
      uIce: { value: 0 },
      uMow: { value: new THREE.Vector2(0.25, 0.36) },
      uLed: { value: new THREE.Color(0.2, 0.3, 0.6) },
      uTime: U.time,
    },
    ld = new THREE.TextureLoader(),
    get = (n, key) =>
      new Promise((ok) =>
        ld.load(
          new URL('./assets/arena/' + n, import.meta.url).href,
          (t) => {
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.anisotropy = low ? 4 : 12;
            t.colorSpace = THREE.NoColorSpace;
            GR[key].value = t;
            ok(true);
          },
          undefined,
          () => ok(false),
        ),
      );
  const ready = Promise.all([get('grass_c.webp', 'tA'), get('grass_n.webp', 'tN')]);
  const mat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.85, envMapIntensity: 0.22 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, GR);
    s.vertexShader =
      'varying vec3 vW;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader =
      `varying vec3 vW;uniform sampler2D tA,tN,tWear;uniform float uTime;uniform vec3 uLed;vec3 gN;float gLn,gH;\n#define TC(u) texture2D(tC,u)\n${COMMON}\n` +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `vec2 p=vW.xz,dx=dFdx(p),dy=dFdy(p);float fw=max(length(dx),length(dy)),dist=length(vViewPosition);
  vec3 t=turf(p,fw);vec3 vd=normalize(cameraPosition-vW);
  float scuff=texture2D(tWear,p/vec2(80.,52.)+.5).r;
  t.y=max(t.y,scuff);
  vec2 u1=p*.667,u2=mat2(.8,-.6,.6,.8)*p*.41+.37;vec3 a1=texture2D(tA,u1).rgb,m1=texture2D(tN,u1).rgb;
  ${
    low
      ? 'vec3 a=a1,m=m1;'
      : 'float mx=smoothstep(.38,.62,texture2D(tC,p*.19).g);vec3 a=mix(a1,texture2D(tA,u2).rgb,mx),m=m1;{vec3 m2=texture2D(tN,u2).rgb;m2.xy=mat2(.8,.6,-.6,.8)*(m2.xy-.5)+.5;m=mix(m1,m2,mx);}'
  }
  gH=m.z;vec3 nz=texture2D(tC,p*.37+.11).rgb;
  // 깎은 결이 눕는 방향과 시선에 따라 밝기가 달라진다.
  float lean=t.x*(.31+.085*mix(vd.x,vd.z,uMow.y));
  vec3 c=green(t,gH)*(1.+lean)*(.87+.26*nz.g)*(.91+.18*nz.r);
  vec3 bl=a*2.5;bl=mix(vec3(1.),bl*bl*.92+.04,1.-.55*smoothstep(6.,30.,dist));c*=bl;
  // 밀린 흙과 롤러 자국. 먼 화면에서 가는 줄이 깜박이지 않게 한다.
  // 실제로 결이 바뀌는 경계마다 평행한 바퀴 자국과 눕힌 풀의 가는 반사광을 낸다.
  vec2 seam=(.5-abs(fract(p*uMow.x+.5)-.5))/uMow.x;
  vec2 track=abs(seam-.135);
  vec2 roll=1.-smoothstep(vec2(.012),vec2(.064)+fw*.42,track);
  vec2 glint=1.-smoothstep(vec2(.0),vec2(.053)+fw*.42,seam);
  vec2 trace=glint*.09-roll*.15;
  float tracks=mix(trace.x,trace.y,uMow.y)*(1.-smoothstep(.05,.28,fw))*inside(p);
  c*=1.+tracks-.27*scuff;
  // 비스듬한 시선에서 풀 끝이 밝아지는 효과. 머리 위에서 내려다볼 때는 사라진다.
  float grazing=1.-clamp(vd.y,0.,1.);
  c+=vec3(.004,.008,.006)*grazing*grazing*(1.+lean)*(.36+gH);
  float out_=1.-inside(p);c*=1.-.16*out_;
  vec2 edge=abs(p)-vec2(${f(F.L)},${f(F.W)});
  float fence=min(abs(edge.x-3.),abs(edge.y-1.5));
  c*=1.-.42*(1.-smoothstep(.0,.52,fence));
  // 광고판 바깥은 짙은 인조 잔디
  float rim=max(step(${f(F.W + 1.62)},abs(p.y)),step(${f(F.L + 3.1)},abs(p.x)));c=mix(c,vec3(.020,.046,.030)*(.7+.6*gH),rim);
  // 경기장 조명은 가운데가 조금 더 밝다
  c*=1.10-.26*dot(p/vec2(${f(F.L + 6)},${f(F.W + 6)}),p/vec2(${f(F.L + 6)},${f(F.W + 6)}));
  // 안료가 잎을 따라 묻은 선을 한 픽셀보다 약간 넓게 적분해 먼 쪽 선의 계단을 줄인다.
  gLn=chalk(p+(nz.rb-.5)*.019,dx*1.2,dy*1.2);float ln=gLn*mix(1.,smoothstep(.02,.42,gH+.10),(1.-smoothstep(3.,14.,dist))*.75);ln*=.88+.12*nz.b-.22*scuff;
  c=mix(c,vec3(.74,.78,.74)*(.80+.30*gH),ln*.95);
  c=mix(c,vec3(.42,.70,.86)*(.8+.3*nz.r),uIce);diffuseColor.rgb=c;gN=vec3((m.x-.5)*2.2,1.,(m.y-.5)*2.2);gN.xz*=(1.-smoothstep(18.,60.,dist))*(1.-.85*uIce)*(1.-.4*gLn);gN.xz+=vec2(1.-uMow.y,uMow.y)*t.x*.044;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.84,.70,gH),.08,uIce);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(gN),0.)).xyz);')
        // 광고판 불빛이 잔디에 번진다
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
  {float ez=${f(F.W + 1.5)}-abs(vW.z),ex=${f(F.L + 3)}-abs(vW.x);float g=exp(-abs(ez)*.85)*step(0.,ez)+.8*exp(-abs(ex)*.75)*step(0.,ex);totalEmissiveRadiance+=(diffuseColor.rgb*2.2+.012)*uLed*g;}`,
        );
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry((F.L + RUN) * 2, (F.W + RUN) * 2).rotateX(-PI / 2), mat);
  ground.receiveShadow = true;
  scene.add(ground);
  // ── 가까운 화면에만 서는 풀잎 ──
  let blades = null;
  if (!low) {
    const S = 8.4,
      NB = 32000,
      g = new THREE.InstancedBufferGeometry(),
      sd = new Float32Array(NB * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.78, 0.5, 0, 0.78, 0.5, 0, 0, 1, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 4]);
    for (let i = 0; i < sd.length; i++) sd[i] = Math.random();
    g.setAttribute('sd', new THREE.InstancedBufferAttribute(sd, 4));
    g.instanceCount = NB;
    const uC = { value: new THREE.Vector2() },
      bm = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.7, envMapIntensity: 0.22, side: THREE.DoubleSide });
    bm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, GR, { uC });
      s.vertexShader =
        `attribute vec4 sd;uniform sampler2D tWear;uniform vec2 uC;uniform float uTime;varying vec3 vCol;\n#define TC(u) textureLod(tC,u,0.)\n${COMMON}\n` +
        s.vertexShader
          .replace(
            '#include <beginnormal_vertex>',
            `vec2 bp=uC+mod(sd.xy*${f(S)}-uC+${f(S / 2)},${f(S)})-${f(S / 2)};float ba=sd.z*6.2832*7.;vec2 bd=vec2(cos(ba),sin(ba));
   vec3 objectNormal=normalize(vec3(bd.x*.35*(position.y-.2),1.,bd.y*.35*(position.y-.2))+vec3(-bd.y,0.,bd.x)*position.x*.35);`,
          )
          .replace(
            '#include <begin_vertex>',
            `vec3 t=turf(bp,.02);
   t.y=max(t.y,textureLod(tWear,bp/vec2(80.,52.)+.5,0.).r);
   float cd=length(vec3(bp.x,0.,bp.y)-cameraPosition),ed=length(bp-uC)/${f(S / 2)};
   // 먼 풀잎이 한 픽셀보다 작아지면 높이와 색차를 함께 줄여 움직일 때 반짝임을 막는다.
   float detail=1.-smoothstep(3.,11.,cd);
   float hh=(.026+.030*sd.w)*(1.-smoothstep(.72,1.,ed))*(1.-.75*t.y)*(1.-uIce)*detail;
   float y=position.y,wd=.0024+.00062*cd;vec2 side=vec2(-bd.y,bd.x),wnd=vec2(sin(bp.x*2.1+bp.y*1.3+uTime*1.7),cos(bp.y*1.9-bp.x+uTime*1.3))*.12;
   vec2 off=bd*y*y*(.35+.6*fract(sd.w*7.3))*hh+wnd*y*y*hh+vec2(1.-uMow.y,uMow.y)*t.x*.35*y*hh+side*position.x*wd;
   vec3 transformed=vec3(bp.x+off.x,y*hh*(1.-.12*y),bp.y+off.y);
   float ln=chalk(bp,vec2(.012,0.),vec2(0.,.012));vec3 vd=normalize(cameraPosition-transformed);float lean=t.x*(.31+.085*mix(vd.x,vd.z,uMow.y));
   vCol=green(t,y)*(1.+lean)*(.62+.95*y)*(.78+.5*fract(sd.w*13.7));vCol*=mix(vec3(1.),vec3(1.22,1.02,.8),fract(sd.z*31.));if(fract(sd.w*57.)>.965)vCol=vec3(.24,.22,.10)*(.5+.6*y);
   vCol=mix(green(t,.5)*(1.+lean),vCol,detail);
   vCol=mix(vCol,vec3(.74,.78,.74)*(.62+.42*y),ln*.95);vCol*=1.-.16*(1.-inside(bp));if(hh<.002||abs(bp.x)>${f(F.L + 2.8)}||abs(bp.y)>${f(F.W + 1.35)})transformed.y=-.05;`,
          );
      s.fragmentShader =
        'varying vec3 vCol;\n' +
        s.fragmentShader
          .replace('#include <map_fragment>', 'diffuseColor.rgb=vCol;')
          .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    };
    blades = new THREE.Mesh(g, bm);
    blades.frustumCulled = false;
    blades.receiveShadow = true;
    blades.visible = false;
    const v = new THREE.Vector3();
    blades.onBeforeRender = (r, sc, cam) => {
      if (!cam.isPerspectiveCamera) return;
      // 카메라가 보는 쪽 바로 앞에 풀밭을 놓는다
      cam.getWorldDirection(v);
      const l = Math.hypot(v.x, v.z) || 1,
        k = Math.min(S * 0.4 + cam.position.y * 0.9, 7);
      uC.value.set(cam.matrixWorld.elements[12] + (v.x / l) * k, cam.matrixWorld.elements[14] + (v.z / l) * k);
      bm.uniformsNeedUpdate = true;
    };
    scene.add(blades);
  }
  return { ground, blades, uniforms: GR, ready, scar: wear.scar, resetWear: wear.resetWear };
}
