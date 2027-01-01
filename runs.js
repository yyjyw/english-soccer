// An audible request in live play. Only a completed pass from the original
// ball carrier to the named receiver can earn a first-touch strike.
const calls = [
  n=>['Pass to number '+n+'!', n+'번에게 패스해요!'],
  n=>['Number '+n+' is open!',n+'번이 비어 있어요!'],
  n=>['Find number '+n+'!',n+'번을 찾아요!'],
  n=>['Give it to number '+n+'!',n+'번에게 공을 줘요!'],
  n=>['Number '+n+' needs the ball!',n+'번이 공을 기다려요!'],
];
export function updateCall(g,S,dir,no,project,w,h) {
  const now=S.T, owner=S.ball.owner, p=S.P[owner];
  // A buffered one-touch shot may enter ask in the same physics step as reception.
  if(S.phase==='ask')return;
  if(S.phase!=='play'||S.sp||S.ball.shot||p?.t===1){
    g.run=null;
    return;
  }
  const point=q=>{
    const xy=project(q);
    return xy&&xy[0]>48&&xy[0]<w-48&&xy[1]>54&&xy[1]<h-68?xy:null;
  };
  let r=g.run;
  if(r){
    const target=S.P[r.k];
    if(now>=r.until||target.off||(!r.ready&&owner!=null&&owner!==r.from&&owner!==r.k)
       ||(r.ready&&owner!==r.k)){
      g.run=null;
      return;
    }
    if(!r.ready&&owner===r.k){
      if(S.pass?.from!==r.from||S.pass.to!==r.k){g.run=null;return;}
      r.ready=true;
      r.until=now+4;
      return {...r,won:true,point:point(target)};
    }
    return {...r,point:now>=r.show?point(target):null};
  }
  if(!p?.i||now<(g.nextCall??3)||p.x*dir>35)return;
  g.nextCall=now+.35;
  let best,score=-Infinity;
  for(const q of S.P){
    if(q.t||!q.i||q===p||q.off||q.stun>0)continue;
    const forward=(q.x-p.x)*dir, distance=Math.hypot(q.x-p.x,q.z-p.z);
    if(forward<-2||distance<4||distance>25||!point(q))continue;
    let space=9;
    for(const d of S.P)if(d.t&&!d.off)space=Math.min(space,Math.hypot(d.x-q.x,d.z-q.z));
    const value=forward*.65+space-Math.abs(distance-13)*.35-(q.k===g.prevReceiver?6:0);
    if(value>score){score=value;best=q;}
  }
  if(!best)return;
  const number=no(best.k), index=g.callIndex??0;
  const [en,ko]=calls[index%calls.length](number);
  g.callIndex=index+1;
  g.prevReceiver=best.k;
  g.nextCall=now+19;
  g.run={from:p.k,k:best.k,no:number,until:now+7,show:now+1.2};
  return {...g.run,en,ko,start:true};
}
export function consumeCall(g,S,k,t,how){
  const r=g.run;
  g.run=null;
  if(!r||t!==0||how!=='shot'||k!==r.k||r.until<=S.T)return false;
  return !!(r.ready||(S.ball.owner===k&&S.pass?.from===r.from&&S.pass.to===k));
}
