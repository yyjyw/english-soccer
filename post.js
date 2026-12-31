// 마무리 화면: HDR 톤매핑, 빛 번짐, 가벼운 심도, 색 보정, 안티앨리어싱(FXAA), 선명도
import * as THREE from 'three';
const { max } = Math;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
// ACES 근사. 후처리를 끈 low 단계의 three.js ACES 와 같은 식이라 단계가 바뀌어도 색이 튀지 않는다
const ACES = `vec3 fit(vec3 x){vec3 p=x*(x+.0245786)-.000090537,q=x*(.983729*x+.4329510)+.238081;return p/q;}
vec3 aces(vec3 c){c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*(c/.6);c=fit(c);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}`;
export function makePost(R, opt = {}) {
  const HF = THREE.HalfFloatType,
    Q = { samples: 4, bloom: 5, from: 2, dof: true, ...opt };
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, ...o });
  let A = null,
    B = [],
    D = null,
    w = 4,
    h = 4;
  const L = rt({ type: THREE.UnsignedByteType });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
    sc = new THREE.Scene(),
    cm = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  q.frustumCulled = false;
  sc.add(q);
  sc.matrixWorldAutoUpdate = false;
  const mat = (fs, u, o = {}) =>
    new THREE.ShaderMaterial({
      uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])),
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: VS,
      fragmentShader: 'varying vec2 u;\n' + fs,
      ...o,
    });
  const v2 = () => new THREE.Vector2();
  // 밝은 곳만 고른다. 작은 점이 깜박이지 않게 밝기로 나누어 평균한다
  const pre = mat(
    `uniform sampler2D t;uniform vec2 p;void main(){vec3 s=vec3(0.);float k=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.)*p;vec3 c=min(max(texture2D(t,u+o).rgb,0.),vec3(24.));float l=max(c.r,max(c.g,c.b)),g=1./(1.+l);s+=c*g;k+=g;}s/=k;float l=max(s.r,max(s.g,s.b)),x=clamp(l-.75,0.,.7);x=x*x/1.4;gl_FragColor=vec4(s*max(x,l-1.1)/max(l,1e-4),1.);}`,
    { t: null, p: v2() },
  );
  const down = mat(
    `uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+vec2(p.x,-p.y)).rgb+texture2D(t,u+vec2(-p.x,p.y)).rgb;gl_FragColor=vec4(c/8.,1.);}`,
    { t: null, p: v2() },
  );
  const up = mat(
    `uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=texture2D(t,u+vec2(p.x*2.,0.)).rgb+texture2D(t,u-vec2(p.x*2.,0.)).rgb+texture2D(t,u+vec2(0.,p.y*2.)).rgb+texture2D(t,u-vec2(0.,p.y*2.)).rgb;c+=2.*(texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+vec2(p.x,-p.y)).rgb+texture2D(t,u+vec2(-p.x,p.y)).rgb);gl_FragColor=vec4(c/12.*k,1.);}`,
    { t: null, p: v2(), k: 1 },
    { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true },
  );
  // 심도: 초점에서 먼 곳만 반 해상도에서 둥글게 번지게 한다. 앞사람의 색이 뒤로 새지 않게 한다
  const COC = `uniform float nr,fr,fo,am;float lin(float d){return nr*fr/(fr-d*(fr-nr));}float coc(float z){return clamp((abs(z-fo)-fo*.16)/(z+fo*.35)*am,0.,1.);}`;
  const dof = mat(
    `uniform sampler2D t,d;uniform vec2 p;${COC}void main(){float z=lin(texture2D(d,u).r),c=coc(z);vec3 s=min(texture2D(t,u).rgb,vec3(12.));float k=1.;float a=0.;for(int i=1;i<=20;i++){float r=sqrt(float(i)/20.);a+=2.39996;vec2 o=vec2(cos(a),sin(a))*r;float R=max(c,.35)*7.;vec2 v=u+o*p*R;float z1=lin(texture2D(d,v).r),c1=coc(z1),g=z1>z?max(c,.02):c1;g=smoothstep(0.,1.,g*8./(r*R+.5)*.5);s+=min(texture2D(t,v).rgb,vec3(12.))*g;k+=g;}gl_FragColor=vec4(s/k,c);}`,
    { t: null, d: null, p: v2(), nr: 0.3, fr: 400, fo: 10, am: 1 },
  );
  const fin = mat(
    `uniform sampler2D t,b,f;uniform float e,v,bl,df,ru,fl,sat,asp;uniform vec2 rc,dp;${ACES}
void main(){vec3 c=texture2D(t,u).rgb;
if(ru>.004){vec2 r=(u-rc);float m=dot(r*vec2(asp,1.),r*vec2(asp,1.));m=smoothstep(.015,.4,m)*ru;float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);vec3 s=c;for(int i=1;i<=7;i++){vec2 q=u-r*m*.16*(float(i)-n)/7.;s+=min(texture2D(t,q).rgb,vec3(8.));}c=s/8.;}
if(df>.004){vec4 g=(texture2D(f,u+dp)+texture2D(f,u-dp)+texture2D(f,u+vec2(dp.x,-dp.y))+texture2D(f,u+vec2(-dp.x,dp.y)))*.25;c=mix(c,g.rgb,smoothstep(.06,.45,g.a));}
c=max(c,0.)+texture2D(b,u).rgb*bl;vec2 g=u-.5;c*=1.-v*smoothstep(.22,.95,dot(g,g)*2.);c*=1.+fl*vec3(5.,4.2,3.);
c=aces(c*e);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);
c=mix(c,c*c*(3.-2.*c),.16);c=mix(c*vec3(.93,.99,1.09),c*vec3(1.035,1.005,.955),smoothstep(.04,.55,l));
c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(.41667))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;
gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`,
    {
      t: null,
      b: null,
      f: null,
      e: 1,
      v: 0.3,
      bl: 0.2,
      df: 0,
      ru: 0,
      fl: 0,
      sat: 1.1,
      asp: 1,
      rc: new THREE.Vector2(0.5, 0.5),
      dp: v2(),
    },
  );
  // FXAA(가장자리 방향을 따라 끝까지 찾는 방식) 뒤에 가장자리 테가 생기지 않는 선명도
  const aa = mat(
    `uniform sampler2D t;uniform vec2 p;uniform float sh;float Y(vec2 q){return texture2D(t,q).a;}
void main(){vec4 m4=texture2D(t,u);vec3 n3=texture2D(t,u+vec2(0.,p.y)).rgb,s3=texture2D(t,u-vec2(0.,p.y)).rgb,e3=texture2D(t,u+vec2(p.x,0.)).rgb,w3=texture2D(t,u-vec2(p.x,0.)).rgb;const vec3 W=vec3(.299,.587,.114);
float M=m4.a,N=dot(n3,W),S=dot(s3,W),E=dot(e3,W),O=dot(w3,W),hi=max(M,max(max(N,S),max(E,O))),lo=min(M,min(min(N,S),min(E,O))),rg=hi-lo;vec3 c=m4.rgb;
if(rg>max(.035,hi*.11)){float NE=Y(u+p),SW=Y(u-p),SE=Y(u+vec2(p.x,-p.y)),NW=Y(u+vec2(-p.x,p.y));
float eh=abs(NW+SW-2.*O)+2.*abs(N+S-2.*M)+abs(NE+SE-2.*E),ev=abs(NW+NE-2.*N)+2.*abs(O+E-2.*M)+abs(SW+SE-2.*S);bool hz=eh>=ev;
float l1=hz?S:O,l2=hz?N:E,g1=abs(l1-M),g2=abs(l2-M),st=hz?p.y:p.x,gs=.25*max(g1,g2),av;if(g1>=g2){st=-st;av=.5*(l1+M);}else av=.5*(l2+M);
vec2 q=u,o=hz?vec2(p.x,0.):vec2(0.,p.y);if(hz)q.y+=st*.5;else q.x+=st*.5;vec2 a=q-o,b=q+o;float da=0.,db=0.;bool fa=false,fb=false;
for(int i=0;i<7;i++){float k=i<3?1.:i<5?2.:4.;if(!fa){da=Y(a)-av;fa=abs(da)>=gs;if(!fa)a-=o*k;}if(!fb){db=Y(b)-av;fb=abs(db)>=gs;if(!fb)b+=o*k;}if(fa&&fb)break;}
float x=hz?u.x-a.x:u.y-a.y,y=hz?b.x-u.x:b.y-u.y,mn=min(x,y),f=-mn/(x+y)+.5;bool ok=((x<y?da:db)<0.)!=(M<av);f=ok?f:0.;
float sb=clamp(abs((2.*(N+S+E+O)+NE+NW+SE+SW)/12.-M)/rg,0.,1.);sb=sb*sb*(3.-2.*sb);f=max(f,sb*sb*.55);vec2 z=u;if(hz)z.y+=f*st;else z.x+=f*st;c=texture2D(t,z).rgb;}
vec3 mi=min(c,min(min(n3,s3),min(e3,w3))),mx=max(c,max(max(n3,s3),max(e3,w3)));vec3 am=sqrt(clamp(min(mi,1.-mx)/max(mx,vec3(.001)),0.,1.));vec3 k=-am*sh;c=(c+(n3+s3+e3+w3)*k)/(1.+4.*k);gl_FragColor=vec4(clamp(c,0.,1.),1.);}`,
    { t: L.texture, p: v2(), sh: 0.12 },
  );
  const draw = (m, t) => {
    q.material = m;
    R.setRenderTarget(t);
    R.render(sc, cm);
  };
  const build = () => {
    A?.dispose();
    A?.depthTexture?.dispose();
    B.forEach((t) => t.dispose());
    D?.dispose();
    A = rt({ samples: Q.samples, depthBuffer: true });
    if (Q.dof) A.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    B = Array.from({ length: Q.bloom }, () => rt());
    D = Q.dof ? rt() : null;
  };
  const fit = () => {
    A.setSize(w, h);
    L.setSize(w, h);
    let k = Q.from;
    for (const t of B) {
      t.setSize(max(2, (w / k) | 0), max(2, (h / k) | 0));
      k *= 2;
    }
    D?.setSize(max(2, w >> 1), max(2, h >> 1));
  };
  build();
  return {
    q: Q,
    set(o) {
      if (Object.keys(o).every((k) => Q[k] === o[k])) return;
      Object.assign(Q, o);
      build();
      fit();
    },
    size(a, b) {
      w = max(4, a | 0);
      h = max(4, b | 0);
      fit();
    },
    // o: 노출 ex, 초점 거리 focus, 심도 dof(0~1), 몰아치는 번짐 rush(0~1)와 중심 rc, 번쩍임 flash
    render(s, c, { ex = 1, focus = 12, dof: am = 0, rush = 0, rc = null, flash = 0 } = {}) {
      const tm = R.toneMapping,
        ac = R.autoClear;
      R.setRenderTarget(A);
      R.render(s, c);
      R.toneMapping = THREE.NoToneMapping;
      R.autoClear = false;
      if (B.length) {
        pre.uniforms.t.value = A.texture;
        pre.uniforms.p.value.set(1 / w, 1 / h);
        draw(pre, B[0]);
        for (let i = 1; i < B.length; i++) {
          down.uniforms.t.value = B[i - 1].texture;
          down.uniforms.p.value.set(1 / B[i - 1].width, 1 / B[i - 1].height);
          draw(down, B[i]);
        }
        for (let i = B.length - 1; i > 0; i--) {
          up.uniforms.t.value = B[i].texture;
          up.uniforms.p.value.set(0.5 / B[i].width, 0.5 / B[i].height);
          up.uniforms.k.value = 0.85;
          draw(up, B[i - 1]);
        }
      }
      const f = fin.uniforms,
        on = D && am > 0.004;
      if (on) {
        const d = dof.uniforms;
        d.t.value = A.texture;
        d.d.value = A.depthTexture;
        d.p.value.set(1 / D.width, 1 / D.height);
        d.nr.value = c.near;
        d.fr.value = c.far;
        d.fo.value = focus;
        d.am.value = am;
        draw(dof, D);
      }
      f.t.value = A.texture;
      f.b.value = B[0]?.texture ?? null;
      f.bl.value = B.length ? 0.17 : 0;
      f.f.value = on ? D.texture : null;
      f.df.value = on ? 1 : 0;
      f.dp.value.set(1.4 / w, 1.4 / h);
      f.e.value = ex;
      f.ru.value = rush;
      f.fl.value = flash;
      f.asp.value = w / h;
      rc ? f.rc.value.copy(rc) : f.rc.value.set(0.5, 0.5);
      draw(fin, L);
      aa.uniforms.p.value.set(1 / w, 1 / h);
      draw(aa, null);
      R.toneMapping = tm;
      R.autoClear = ac;
    },
    dispose() {
      A.depthTexture?.dispose();
      [A, L, D, ...B].forEach((t) => t?.dispose());
      [pre, down, up, dof, fin, aa].forEach((m) => m.dispose());
      q.geometry.dispose();
    },
  };
}
