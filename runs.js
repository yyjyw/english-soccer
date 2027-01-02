// An audible request in live play. Only a completed pass from the original
// ball carrier to the named receiver can earn a first-touch strike.
const calls = [
  n=>['Pass to number '+n+'!', n+'번에게 패스해요!'],
  n=>['Number '+n+' is open!',n+'번이 비어 있어요!'],
  n=>['Find number '+n+'!',n+'번을 찾아요!'],
  n=>['Give it to number '+n+'!',n+'번에게 공을 줘요!'],
  n=>['Number '+n+' needs the ball!',n+'번이 공을 기다려요!'],
];
// 공격 방향을 기준으로 위치를 판단한다. 중계 카메라의 회전과 무관하다.
export function fieldCall(age,n,index,forward,distance,wide,space){
  if(!age)return calls[index%calls.length](n);
  const name='Number '+n, ko=n+'번';
  const short=distance<12;
  const low=[
    forward>4?[name+' is ahead!',ko+'이 앞에 있어요!']:['Look for number '+n+'!',ko+'을 찾아요!'],
    short?['A short pass to number '+n+'!',ko+'에게 짧게 패스해요!']:['Pass to number '+n+'!',ko+'에게 패스해요!'],
    ['Over to you, number '+n+'!',ko+'에게 넘겨요!'],
    [name+' is ready!',ko+'이 준비됐어요!'],
    ['The ball goes to number '+n+'!',ko+'에게 보내요!'],
  ];
  const mid=[
    wide?['Find number '+n+' out wide!',ko+'을 옆쪽에서 찾아요!']:['Find number '+n+' in the middle!','가운데 있는 '+ko+'을 찾아요!'],
    forward>4?[name+' is further up the field!',ko+'이 더 앞쪽에 있어요!']:['Play it across to number '+n+'!',ko+'에게 옆으로 보내요!'],
    short?['Keep it short. Find number '+n+'!',ko+'에게 짧게 연결해요!']:['Send it over to number '+n+'!',ko+'에게 공을 넘겨요!'],
    space>4?[name+' has room to move!',ko+'이 움직일 공간이 있어요!']:['Can you reach number '+n+'?',ko+'에게 보낼 수 있나요?'],
    ['Give number '+n+' a chance!',ko+'에게 기회를 줘요!'],
  ];
  const high=[
    space>4?['Pass to number '+n+' before the gap closes!', '틈이 닫히기 전에 '+ko+'에게 패스해요!']:['Look for a way to reach number '+n+'!',ko+'에게 보낼 길을 찾아요!'],
    wide?['Use the space out wide. Find number '+n+'!', '옆 공간을 활용해 '+ko+'을 찾아요!']:['Bring it through the middle to number '+n+'!', '가운데로 공을 보내 '+ko+'에게 연결해요!'],
    forward>4?['Move the ball forward to number '+n+'!',ko+'에게 공을 보내 전진해요!']:['Keep the ball moving. Find number '+n+'!', '계속 공을 돌려 '+ko+'을 찾아요!'],
    short?['A quick pass to number '+n+' will do!',ko+'에게 빠르게 패스하면 돼요!']:['Can you get it all the way to number '+n+'?',ko+'까지 공을 보낼 수 있나요?'],
    ['Set up a shot for number '+n+'!',ko+'이 슛할 기회를 만들어 봐요!'],
  ];
  return (age==='low'?low:age==='mid'?mid:high)[index%5];
}
export function updateCall(g,S,dir,no,project,w,h,age) {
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
  let best,room,score=-Infinity;
  for(const q of S.P){
    if(q.t||!q.i||q===p||q.off||q.stun>0)continue;
    const forward=(q.x-p.x)*dir, distance=Math.hypot(q.x-p.x,q.z-p.z);
    if(forward<-2||distance<4||distance>25||!point(q))continue;
    let space=9;
    let lane=4;
    for(const d of S.P)if(d.t&&!d.off){
      space=Math.min(space,Math.hypot(d.x-q.x,d.z-q.z));
      const dx=q.x-p.x,dz=q.z-p.z;
      const u=((d.x-p.x)*dx+(d.z-p.z)*dz)/(distance*distance);
      if(u>.05&&u<.98)lane=Math.min(lane,Math.hypot(d.x-p.x-u*dx,d.z-p.z-u*dz));
    }
    if(age&&(lane<1.5||space<1.8))continue;
    const value=forward*.65+space-Math.abs(distance-13)*.35-(q.k===g.prevReceiver?6:0);
    if(value>score){score=value;best=q;room=space;}
  }
  if(!best)return;
  const number=no(best.k), index=g.callIndex??0;
  const [en,ko]=fieldCall(age,number,index,(best.x-p.x)*dir,
    Math.hypot(best.x-p.x,best.z-p.z),Math.abs(best.z)>10,room);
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
