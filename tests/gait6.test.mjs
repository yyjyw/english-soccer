import { createAnimator } from '../anim.js';
import { PEOPLE } from '../players.js';
import test from 'node:test';
import assert from 'node:assert/strict';

// Reconstruct toe *on the rendered skeleton*, not the controller's IK target.
function toe(a,J,root,k){
  const p=J[0].map((x,i)=>x+a.h[i]);
  const b=14+4*k;
  let q=[0,0,0,1];
  for(const joint of [0,b,b+1,b+2]){
    const [x,y,z,w]=q,[i,j,h,m]=a.q.subarray(4*joint,4*joint+4);
    q=[w*i+x*m+y*h-z*j,w*j+y*m+z*i-x*h,w*h+z*m+x*j-y*i,w*m-x*i-y*j-z*h];
    const [u,v,t,r]=q;
    const [dx,dy,dz]=J[joint?joint+1:b].map((x,index)=>x-J[joint][index]);
    const ax=2*(v*dz-t*dy),ay=2*(t*dx-u*dz),az=2*(u*dy-v*dx);
    p[0]+=dx+r*ax+v*az-t*ay;
    p[1]+=dy+r*ay+t*ax-u*az;
    p[2]+=dz+r*az+u*ay-v*ax;
  }
  const c=Math.cos(root.rotation.y),s=Math.sin(root.rotation.y);
  return [root.position.x+1.35*(p[0]*c+p[2]*s),1.35*p[1],root.position.z+1.35*(p[2]*c-p[0]*s)];
}
function measure(id,speed,turn,hz=60){
 const J=PEOPLE.chars[id].J.slice(0,22),root={position:{x:0,z:0},rotation:{y:0}};
 const a=createAnimator({joints:J,root,seed:0.3});
 let segments=0,total=0,max=0,vert=0,peak=0;
 const old=[null,null];
 for(let i=0;i<5*hz;i++){
   const f=root.rotation.y=turn*i/hz;
   root.position.x+=speed*Math.sin(f)/hz;
   root.position.z+=speed*Math.cos(f)/hz;
   a.update(1/hz,speed,f);
   for(let k=0;k<2;k++){
     // Under 35 mm clearance on both frames. Deliberately ignore the IK contact
     // flag so shortening the controller's lock interval cannot game this metric.
     const p=toe(a,J,root,k),on=p[1] < 1.35*J[17][1]+0.035,o=old[k];
     if(i>hz&&on&&o?.on){
       const slip=Math.hypot(p[0]-o.p[0],p[2]-o.p[2])*hz;
       total+=slip;
       max=Math.max(max,slip);
       segments++;
       vert+=Math.abs(p[1]-J[17][1]*1.35);
     }
     if(o){
       const velocity=Math.hypot(...p.map((u,i)=>u-o.p[i]))*hz;

       peak=Math.max(peak,velocity);
     }
     old[k]={p,on};
   }
 }
 return [segments,total/segments,max,vert/segments,peak];
}
// 5.0 baseline, same joints, seed, warm-up, velocities and paths.
for (const [hz,baseline,coverage] of [[30,0.299,654],[60,0.339,1417],[120,0.416,3068]]) {
  test(`발끝이 잔디를 디딜 때 직선과 좌우 회전의 수평 미끄럼, ${hz} Hz`, t=>{
    let sum=0,num=0;
    for(const speed of [4,6,8,10.4]) for(const turn of [0,1.5,-1.5]){
      const [n,v,max,clearance,peak]=measure('minho',speed,turn,hz);
      assert.ok(n>0 && max<5 && clearance<0.025 && peak<28);
      sum+=v*n;
      num+=n;
    }
    t.diagnostic(`수평 미끄럼 ${(sum/num).toFixed(3)} m/s, 접지 표본 ${num}`);
    assert.ok(num>0.9*coverage);
    assert.ok(sum/num<0.55*baseline);
  });
}
test('일정 속도에서 규칙상의 선수보다 몸이 앞서지 않고 정지 후 남은 회전을 지운다',()=>{
  for(const hz of [30,60,120]){
    const J=PEOPLE.chars.minho.J.slice(0,22),root={position:{x:0,z:0},rotation:{y:0}};
    const a=createAnimator({joints:J,root,seed:0.3});
    for(let i=0;i<hz;i++){
      root.position.z+=9/hz;
      a.update(1/hz,9,0);
      assert.ok(Math.hypot(...a.lag)<1e-6);
    }
    for(let i=0;i<hz;i++){
      root.rotation.y=1.4*i/hz;
      root.position.z+=9/hz*Math.cos(root.rotation.y);
      root.position.x+=9/hz*Math.sin(root.rotation.y);
      a.update(1/hz,9,root.rotation.y);
      for (let j=0;j<a.q.length;j+=4) assert.ok(Math.abs(1-Math.hypot(...a.q.slice(j,j+4)))<1e-4);
    }
    a.reset();
    a.update(1/hz,0,0);
    assert.equal(a.speed,0);
    assert.equal(a.loco.w,0);
  }
});

// Reference data collected with the same measurement against 57f2217.
test('24개 체형에서 접지 표본의 88% 이상을 유지하면서 미끄럼이 개선된다',t=>{
  const ref={
    bruno: [0.34947, 1446],
    arthur: [0.34067, 1421],
    robin: [0.34025, 1420],
    leo: [0.34121, 1422],
    luna: [0.38751, 1447],
    rocky: [0.3415, 1427],
    oscar: [0.33187, 1409],
    jay: [0.33693, 1415],
    mia: [0.38845, 1449],
    victor: [0.34054, 1420],
    theo: [0.36005, 1462],
    minho: [0.33913, 1417],
    dante: [0.34657, 1440],
    finn: [0.3435, 1425],
    kofi: [0.36077, 1462],
    hugo: [0.33781, 1416],
    sora: [0.37665, 1433],
    nari: [0.37619, 1431],
    zoe: [0.38692, 1446],
    ravi: [0.34523, 1433],
    emil: [0.34066, 1421],
    tariq: [0.34666, 1440],
    ella: [0.38763, 1447],
    joon: [0.33232, 1411],
  };
  let before=0,after=0,nBefore=0,nAfter=0;
  for(const id of Object.keys(PEOPLE.chars)){
    let count=0,sum=0;
    for(const speed of [4,6,8,10.4])for(const turn of [0,1.5,-1.5]){
      const [samples,slip]=measure(id,speed,turn);
      sum+=samples*slip; count+=samples;
    }
    const [old,n]=ref[id];
    assert.ok(count>.88*n&&sum/count<.6*old,id);
    before+=old*n; nBefore+=n;
    after+=sum; nAfter+=count;
  }
  t.diagnostic('60 Hz · '+nBefore+' → '+nAfter+' samples · '+(before/nBefore).toFixed(4)+' → '+(after/nAfter).toFixed(4)+' m/s');
});
