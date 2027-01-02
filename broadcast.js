// The display clock and the 60 Hz simulation are independent. Preserve elapsed
// time even when a phone changes refresh rate or alternates 8 and 9 ms frames.
export function frameDelta(ms, idle) {
  if (!(ms>0) || (idle && ms<30)) return 0;
  return Math.min(.05,ms/1000);
}

// Rotate the touch stick into pitch coordinates using the actual camera's right
// vector, including during a turn. Screen down points back toward the lens.
export function relativeStick(x,z,rx,rz) {
  const len=Math.hypot(rx,rz);
  if(len<.0001)return [x,z];
  return [(rx*x-rz*z)/len,(rz*x+rx*z)/len];
}

const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
export function driveFrame(out,aspect,b,speed,sign,openPitch=false) {
  const air=clamp(b.y-.4,0,5);
  const pace=clamp(Math.hypot(speed.x,speed.z)/22,0,1);
  const d=(openPitch?15.2:11.2)+3.6*pace+air*.72+(aspect<1?3:0);
  const yaw=clamp(-b.z*.013,-.37,.37);
  const ux=sign*Math.cos(yaw),uz=Math.sin(yaw);
  const x=b.x+clamp(speed.x*.18,-3.2,3.2);
  const z=b.z+clamp(speed.z*.18,-3.2,3.2);
  const back=clamp((-b.x*sign-20)/12,0,1);
  // Track just outside the runner’s shoulder so the boots and ball stay apart.
  out.px=x-d*ux-uz*1.95;
  out.pz=z-d*uz+ux*1.95;
  out.py=(openPitch?8.8:6.2)+pace*1.6+air*.9+back*6.4;
  out.x=x+ux*(openPitch?4:2.5);
  out.y=.8+air*.65;
  out.z=z+uz*(openPitch?4:2.5);
  out.fov=aspect<1?64:42+pace*4+back*6;
  out.lag=.18;
  return out;
}

// Treat the receiver's changing position as a suggested composition, with
// bounded pan/zoom speeds. Ball motion itself never passes through this filter.
export function composition(){
  let dx=0,dz=0,fov=0,mode,angle=0;
  return (f,b,m,dt,reset=false)=>{
    const tx=f.x-b.x,tz=f.z-b.z;
    if(reset||m!==mode){
      dx=tx;dz=tz;angle=fov=f.fov;mode=m;
    }else{
      const limit=dt*9;
      dx+=clamp(tx-dx,-limit,limit);
      dz+=clamp(tz-dz,-limit,limit);
      // Zoom out quickly for a long pass. Wait for a stable target to zoom in.
      angle+=(f.fov-angle)*(1-Math.exp(-dt*6));
      fov+=clamp(Math.max(angle,f.fov)-fov,-dt*8,dt*32);
    }
    f.x+=dx-tx;f.px+=dx-tx;
    f.z+=dz-tz;f.pz+=dz-tz;
    f.fov=fov;
    return f;
  };
}
