// 화면 좌표는 CSS 픽셀이다. 카메라 배율에 따라 터치 판정을 조절한다.
export function tapMate(S, project, x, y) {
  const owner = S.P[S.ball.owner];
  if (S.phase !== 'play' || S.sp || !owner || owner.t !== 0 || !owner.i) return null;
  let best = null, distance = Infinity;
  for (const p of S.P) {
    if (p.t || !p.i || p.off || p.stun>0 || p.k===owner.k) continue;
    const foot = project(p.x,0,p.z), head = project(p.x,2.2,p.z);
    if (!foot || !head) continue;
    const height = Math.abs(foot[1]-head[1]);
    const dx = x - (foot[0]+head[0])/2;
    const dy = Math.max(0,Math.abs(y-(foot[1]+head[1])/2)-height*.32);
    const d = Math.hypot(dx,dy);
    if (d < Math.max(17,Math.min(31,height*.44)) && d<distance) {
      distance=d;
      best=p.k;
    }
  }
  return best;
}
export function finishTap(gesture,x,y,now,S) {
  if (!gesture || now-gesture.time>300 || Math.hypot(gesture.x-x,gesture.y-y)>12) return null;
  if (S.phase!=='play' || S.ball.owner!==gesture.owner || S.sp) return null;
  return gesture.targetK;
}
