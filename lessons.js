// 축구 기술 수업 스무 개: 보기(bot 이 보여 준다) → 따라 하기(목표를 채운다) → 경기에서 쓰면 보상.
// 화면은 만지지 않는다. sim.js 의 실제 상태 S 와 이벤트만 보고 판정하므로 경기 중에도 같은 눈으로 본다.
import { F, N, dir, corner, foul } from './sim.js';
const { hypot: hyp, abs, max, min } = Math,
  far = (a, b) => hyp(a.x - b.x, a.z - b.z),
  LONG = 1e9;

/* ── 지켜보는 눈 ──
   매 걸음 뒤 see(S, events, dt, M) 를 부르면 이번 걸음에 일어난 일을 알려 준다. M 은 watch() 로 만든 기억이다.
   got: 이어진 패스 {from,to,kind,through,sp,x0,z0,x,z,dz,adv,ran,open,t}, prev: 바로 앞의 got, won: 공을 뺏음 {k,x,how}, lost: 공을 잃음 */
export const watch = (t = 0) => ({
  t,
  T: 0,
  pass: null,
  last: null,
  ctrl: null,
  sp: null,
  side: null,
  run: 0,
  dash: 0,
  px: 0,
  pz: 0,
  k: null,
  win: null,
  line: 0,
  hold: 0,
});
export function see(S, events, dt, M) {
  const t = M.t,
    s = dir(S, t),
    b = S.ball,
    o = b.owner == null ? null : S.P[b.owner],
    w = { s, o, got: null, prev: null, won: null, lost: false, ev: events, me: S.P[t * N + S.ctrl[t]], M };
  M.T += dt;
  const arrive = (q) => {
    const p = M.pass;
    M.pass = null;
    if (!p || q.t !== t || q.k === p.from) return;
    let open = 99;
    for (const r of S.P) if (r.t !== t && r.i && !r.off) open = min(open, far(r, q));
    w.prev = M.last;
    w.got = {
      ...p,
      by: q.k,
      x: q.x,
      z: q.z,
      dz: abs(q.z - p.z0),
      adv: (q.x - p.x0) * s,
      ran: hyp(q.x - p.rx, q.z - p.rz),
      open,
      T: M.T,
    };
    M.last = w.got;
  };
  for (const e of events) {
    if ((e.e === 'pass' || e.e === 'cross') && e.t === t) {
      const f = S.P[e.k],
        q = S.P[e.to];
      if (M.pass && e.k !== M.pass.from) arrive(f);
      M.pass = {
        from: e.k,
        to: e.to,
        kind: e.e,
        through: !!e.through,
        one: !!e.one,
        sp: M.sp,
        x0: f.x,
        z0: f.z,
        rx: q.x,
        rz: q.z,
        T0: M.T,
      };
    } else if (['tackle', 'duel', 'cut'].includes(e.e)) {
      if (e.t === t) w.won = { k: e.k, x: b.x * s, how: e.e, sl: !!e.sl, mine: e.k === M.ctrl };
      else w.lost = true;
    } else if (['throw', 'corner', 'goalkick', 'foul', 'var', 'kickoff', 'stolen'].includes(e.e)) {
      M.pass = M.last = M.win = null;
      if (e.e === 'stolen' || (e.e !== 'corner' && e.e !== 'foul') || e.t !== t) w.lost = true;
    } else if (e.e === 'catch' && e.t !== t) w.lost = true;
  }
  if (o) {
    if (o.t !== t) M.pass = M.last = null;
    else if (M.pass && o.k !== M.pass.from) arrive(o);
    // 처음부터 공이 있던 쪽은 뺏은 것이 아니다
    if (M.side != null && M.side !== o.t && o.t !== t) w.lost = true;
    M.side = o.t;
  }
  // 한 선수가 공을 몰고 간 거리와 질주한 거리
  if (o && o.t === t && o.i && o.k === M.k && S.phase === 'play' && !S.sp) {
    const d = min(1, hyp(o.x - M.px, o.z - M.pz));
    M.run += d;
    M.dash = o.run ? M.dash + d : 0;
  } else M.run = M.dash = 0;
  M.k = o ? o.k : null;
  if (o) ((M.px = o.x), (M.pz = o.z));
  if (w.won) M.win = { x: w.won.x, T: M.T };
  else if (w.lost) M.win = null;
  M.sp = S.sp?.type || null;
  return w;
}
const shotBy = (w, how) => w.ev.some((e) => e.e === 'shot' && e.t === w.M.t && e.kind !== 'weak' && how.includes(e.how));
/* 기술 판정. S 와 see() 의 결과 w 를 보고, 이번 걸음에 그 기술이 이루어졌으면 true */
export const DID = {
  pass: (S, w) => !!w.got && w.got.kind === 'pass' && !w.got.sp,
  dribble: (S, w) => w.M.run >= 12 && ((w.M.run = 0), true),
  shoot: (S, w) => shotBy(w, ['shot', 'far']),
  tackle: (S, w) => !!w.won && w.won.how === 'tackle' && !w.won.sl && w.won.mine,
  sprint: (S, w) => w.M.dash >= 10 && ((w.M.dash = 0), true),
  offball: (S, w) => !!w.got && !w.got.sp && w.got.ran >= 4,
  onetwo: (S, w) => !!w.got && !!w.prev && w.got.from === w.prev.by && w.got.by === w.prev.from && w.got.T - w.prev.T < 6,
  space: (S, w) => !!w.got && !w.got.sp && w.got.open >= 5,
  skill: (S, w) => w.ev.some((e) => (e.e === 'skill' && e.t === w.M.t && e.n > 0) || (e.e === 'fooled' && e.t !== w.M.t)),
  through: (S, w) => !!w.got && w.got.through && w.got.adv >= 4,
  wide: (S, w) => !!w.got && !w.got.sp && w.got.dz >= 14,
  cross: (S, w) => !!w.got && w.got.kind === 'cross' && w.got.sp !== 'corner',
  header: (S, w) => shotBy(w, ['head']),
  corner: (S, w) => !!w.got && w.got.sp === 'corner',
  freekick: (S, w) => shotBy(w, ['fk']),
  slide: (S, w) => !!w.won && w.won.sl && w.won.mine,
  press: (S, w) => !!w.won && w.won.x > 0,
  // 상대가 공을 가졌을 때, 내 선수가 동료 두 명과 나란히(앞뒤 1.8m 안) 2초 서 있기
  line: (S, w, pals = 2, sec = 2) => {
    const { M, me, o, s } = w,
      ok =
        S.phase === 'play' &&
        o &&
        o.t !== M.t &&
        me &&
        me.x * s < o.x * s - 3 &&
        S.P.filter((p) => p.t === M.t && p.i && p !== me && !p.off && abs(p.x - me.x) < 1.8 && abs(p.z - me.z) > 2).length >=
          pals;
    if (!ok) M.line = 0;
    else if (M.T - (M.line ||= M.T) >= sec) return ((M.line = 0), true);
    return false;
  },
  rebound: (S, w) => w.ev.some((e) => e.e === 'rebound' && e.t === w.M.t),
  // 우리 진영에서 뺏은 공을 8초 안에 상대 골문 22m 앞까지 가져가기
  counter: (S, w) => {
    const { M, o, s } = w,
      q = M.win;
    if (!q || q.x > 0 || !o || o.t !== M.t || M.T - q.T > 8 || o.x * s < F.L - 22) return false;
    M.win = null;
    return true;
  },
};

/* 진짜 경기에서는 기회가 드문 두 기술을 조금 너그럽게 본다 */
const IN_MATCH = {
  // 한 명과 나란히 1초
  line: (S, w) => DID.line(S, w, 1, 1),
  // 바로 차는 슛뿐 아니라 프리킥 패스를 이은 것도 센다
  freekick: (S, w) => shotBy(w, ['fk', 'pen']) || (!!w.got && w.got.sp === 'free'),
};
/* ── 장면 놓기 ──
   자리는 [상대 골라인까지 남은 거리(m), 옆 위치 z(m), 특징]. 특징: hold 공이 올 때까지 제자리, still 움직이지 않음
   ball: 'me' 내가 가짐, 'foe' 첫 상대가 가짐. kind: 'corner' | 'fk' | 'loose' 는 특별한 시작 */
// 내가 맡는 선수는 늘 주장 자리(9번 칸)다
const ME = N - 2,
  MATES = [...new Set([N - 1, N - 3, N - 5, N - 4, N - 6, 1])].filter((i) => i > 0 && i !== ME);
export function setScene(S, sc, t = 0) {
  const s = dir(S, t),
    b = S.ball,
    put = (p, [d, z, how]) => {
      p.off = 0;
      p.x = p.tx = (F.L - min(d, 2 * F.L - 1)) * s;
      p.z = p.tz = max(-F.W + 1, min(F.W - 1, z)) * s;
      p.face = ((p.t === t ? s : -s) * Math.PI) / 2;
      if (how === 'hold') p.fix = LONG;
      if (how === 'still') p.stun = LONG;
      return p;
    };
  let n = [0, 0];
  for (const p of S.P) {
    Object.assign(p, {
      vx: 0,
      vz: 0,
      wx: 0,
      wz: 0,
      cool: 0,
      stun: 0,
      lunge: 0,
      slide: 0,
      sk: 0,
      dash: 0,
      no: 0,
      think: 0.6,
      hold: 0,
      boost: 0,
      safe: 0,
      fix: 0,
      jam: 0,
      rn: 0,
      yel: 0,
      fc: 0,
      sta: 1,
    });
    p.act = p.dive = p.go = p.buf = null;
    p.job = 'shape';
    if (!p.i) put(p, [p.t === t ? 2 * F.L - 2 : 1.5, 0]);
    else {
      // 이번 장면에 나오지 않는 선수는 옆줄 밖에서 응원한다
      p.off = LONG;
      p.x = (n[p.t]++ * 1.6 + 3) * (p.t ? 1 : -1);
      p.z = -(F.W + 1.6);
      p.face = 0;
    }
  }
  const me = put(S.P[t * N + ME], sc.me),
    mates = (sc.mates || []).map((v, i) => put(S.P[t * N + MATES[i]], v)),
    foes = (sc.foes || []).map((v, i) => put(S.P[(1 - t) * N + i + 1], v));
  Object.assign(b, {
    vx: 0,
    vy: 0,
    vz: 0,
    y: 0.35,
    shot: null,
    to: null,
    cross: false,
    thru: false,
    miss: null,
    free: 0,
    curve: 0,
    owner: null,
  });
  Object.assign(S, {
    phase: 'play',
    ask: null,
    var: null,
    sp: null,
    loft: null,
    pass: null,
    reb: 0,
    t: 1,
    calm: true,
    wait: false,
    had: null,
  });
  S.run = [0, 0];
  S.hold = [0, 0];
  S.ctrl[t] = ME;
  S.ctrl[1 - t] = 1;
  const give = (p) => {
    b.owner = p.k;
    b.last = p.t;
    b.x = p.x + Math.sin(p.face) * 0.6;
    b.z = p.z;
    S.had = p.t;
  };
  if (sc.kind === 'corner') corner(S, t, 1);
  else if (sc.kind === 'fk') {
    b.x = me.x;
    b.z = me.z;
    foul(S, foes[0], me);
    foes[0].yel = foes[0].fc = 0;
  } else if (sc.kind === 'loose') {
    // 골키퍼가 막 쳐 낸 공
    b.x = (F.L - 7) * s;
    b.z = me.z;
    b.vx = -1.5 * s;
    b.last = 1 - t;
    S.reb = 2.4;
    S.rebT = t;
  } else give(sc.ball === 'foe' ? foes[0] : sc.ball === 'mate' ? mates[0] : me);
  S.events.length = 0;
  return S;
}

/* ── 보기 동작(bot) 도우미. c: { me 조종 선수, s 공격 방향, b 공, T 장면 시간, foe 가까운 상대, mate 첫 동료, has 내가 공을 가졌나 } ── */
const to = (p, x, z, more) => {
  const dx = x - p.x,
    dz = z - p.z,
    d = hyp(dx, dz) || 1;
  return d < 0.3 ? { x: 0, z: 0, ...more } : { x: dx / d, z: dz / d, ...more };
};
// 동료에게 패스. after 초 뒤에 누른다
const give = (c, more, after = 0.7) => (c.has && c.T > after ? to(c.me, c.mate.x, c.mate.z, more || { b: 1 }) : {});
const chase = (c, r, key, more) => {
  const o = c.o && c.o.t !== c.me.t ? c.o : c.b;
  return far(c.me, o) < r ? to(c.me, o.x, o.z, { [key]: 1 }) : to(c.me, o.x, o.z, more);
};

const L = (id, ko, en, ico, key, what, coach, scene, need, goal, time, bonus, quiz, bot) => ({
  id,
  ko,
  en,
  ico,
  key,
  what,
  coach,
  scene,
  need,
  goal,
  time,
  bonus,
  quiz,
  bot,
});
// 문제는 다른 문제와 같은 모양: [문제, 정답, 오답, 오답, 오답, 풀이, 어려움, { ko }]
const Q = (q, a, x, y, z, why, ko, hard = 0) => [q, a, x, y, z, why, hard, { ko }];

/* key: 쓰는 단추(a 슛·태클, b 패스, b2 길게 누른 패스, c 질주, e 개인기·슬라이딩, move 방향)
   need: 따라 하기에서 성공할 횟수, time: 한 장면의 시간(초), bonus: 경기 중 보상 { need 이만큼 하면, pt 훈련 점수, fire 불꽃 게이지 } */
// prettier-ignore
export const LESSONS = [
  L('pass', '짧은 패스', 'Short pass', '↗', ['b'], '동료 쪽으로 방향을 잡고 패스 단추를 짧게 눌러요.',
    [['Look at your friend.', '친구를 봐요.'], ['Pass!', '패스!'], ['Good job!', '잘했어요!']],
    { me: [30, 0], mates: [[24, 8, 'hold'], [24, -8, 'hold']], foes: [] }, 2, ['Pass two times.', '패스를 두 번 이어 보세요.'], 12, { need: 5, pt: 3, fire: 0.15 },
    [Q('___ the ball to me!', 'Pass', 'Eat', 'Sleep', 'Read', 'Pass는 공을 건네다.', '나에게 공을 ___!'), Q('I have the ___.', 'ball', 'bell', 'bed', 'bag', 'b-a-l-l, ball(공).', '나는 ___을 가지고 있어.')],
    (c) => give(c)),
  L('dribble', '드리블', 'Dribble', '〰', ['move'], '공을 가지고 방향을 잡으면 공을 몰고 가요. 손을 떼지 말고 쭉 밀어 보세요.',
    [['Go, go, go!', '가요, 가요!'], ['Go left. Go right.', '왼쪽으로, 오른쪽으로.'], ['Keep the ball close.', '공을 가까이 둬요.']],
    { me: [48, 0], mates: [], foes: [[38, 3, 'still'], [31, -3, 'still']] }, 1, ['Run with the ball.', '공을 몰고 12미터를 가 보세요.'], 14, { need: 3, pt: 3, fire: 0.15 },
    [Q('Run ___ the ball.', 'with', 'eat', 'blue', 'ten', '공과 함께는 with the ball.', '공을 ___ 달려요.'), Q('Not right! Go ___!', 'left', 'lift', 'leaf', 'late', 'right의 반대는 left(왼쪽).', '오른쪽 말고 ___으로 가!')],
    (c) => (c.has ? to(c.me, c.me.x + 6 * c.s, Math.sin(c.T * 1.4) * 3) : {})),
  L('shoot', '슛', 'Shoot', '◎', ['a'], '골대 가까이에서 슛 단추를 눌러요. 문제를 맞히면 힘찬 슛이 나가요.',
    [['Look at the goal.', '골대를 봐요.'], ['Shoot!', '슛!'], ['Nice shot!', '멋진 슛이에요!']],
    { me: [13, 1], mates: [], foes: [] }, 1, ['Shoot at the goal.', '문제를 맞히고 슛해 보세요.'], 12, { need: 2, pt: 3, fire: 0.15 },
    [Q('Look at the goal and ___!', 'shoot', 'sheep', 'shoe', 'ship', 'sh-oo-t, shoot(슛하다).', '골대를 보고 ___!'), Q('Kick the ball ___ the goal.', 'into', 'under', 'yellow', 'three', '골대 안으로는 into the goal.', '공을 골대 ___ 차요.')],
    (c) => (c.has && c.T > 0.8 ? { x: c.s, z: 0, a: 1 } : { x: c.has ? c.s * 0.5 : 0, z: 0 })),
  L('tackle', '태클', 'Tackle', '⚑', ['a'], '공을 가진 상대의 앞으로 다가가 태클 단추를 눌러요. 뒤에서 하면 반칙이 될 수 있어요.',
    [['Get close.', '가까이 가요.'], ['Get the ball!', '공을 뺏어요!'], ['From the front, not from behind.', '뒤가 아니라 앞에서요.']],
    { me: [50, 0], mates: [], foes: [[42, 0, 'still']], ball: 'foe' }, 1, ['Win the ball.', '앞에서 태클해 공을 뺏어 보세요.'], 12, { need: 2, pt: 3, fire: 0.15 },
    [Q('Stop him! Get the ___!', 'ball', 'hat', 'milk', 'bus', '뺏는 것은 공(ball).', '막아! ___을 뺏어!'), Q('Stay ___ to him.', 'close', 'cold', 'clean', 'cute', '가까이는 close.', '그에게 ___ 붙어 있어.')],
    (c) => chase(c, 2.2, 'a')),
  L('sprint', '질주', 'Sprint', '»', ['c', 'move'], '질주 단추를 누른 채 달리면 빨라져요. 힘이 떨어지면 잠깐 쉬어 가요.',
    [['Run fast!', '빨리 달려요!'], ['Faster! Faster!', '더 빨리, 더 빨리!'], ['Now slow down.', '이제 천천히 가요.']],
    { me: [50, 0], mates: [], foes: [] }, 1, ['Sprint with the ball.', '공을 몰고 10미터를 질주해 보세요.'], 12, { need: 3, pt: 3, fire: 0.15 },
    [Q('Run ___! Do not be slow.', 'fast', 'first', 'food', 'full', 'slow(느린)의 반대는 fast(빠르게).', '___ 달려! 느리면 안 돼.'), Q('He runs very fast. He is a fast ___.', 'runner', 'reader', 'singer', 'cook', '달리는 사람은 runner.', '그는 아주 빨리 달려요. 빠른 ___예요.')],
    (c) => (c.has ? { x: c.s, z: 0, c: 1 } : {})),

  L('offball', '달리며 받기', 'Run onto the pass', '⇢', ['b', 'move'], '패스한 뒤 받을 친구를 움직여요. 서서 기다리지 말고 달리며 받아요.',
    [['Pass and move.', '패스하고 움직여요.'], ['Don’t wait. Run!', '기다리지 말고 달려요!'], ['Come to the ball.', '공 쪽으로 와요.']],
    { me: [44, -7], mates: [[36, 8, 'hold']], foes: [] }, 1, ['Move and get the ball.', '패스한 뒤 받는 친구를 앞으로 달리게 하세요.'], 14, { need: 3, pt: 3, fire: 0.15 },
    [Q('Don’t wait. ___ to the ball!', 'Come', 'Comes', 'Came', 'Coming', 'Don’t와 짝이 되는 명령문은 동사 그대로 Come.', '기다리지 마. 공 쪽으로 ___!'), Q('I ___ run and catch the ball.', 'can', 'am', 'is', 'has', '할 수 있다는 can.', '나는 달려서 공을 받을 ___.')],
    (c) => (c.has ? give(c) : { x: c.s, z: 0, c: 1 })),
  L('onetwo', '원투패스', 'One-two pass', '⇄', ['c', 'b'], '질주를 누른 채 짧게 패스해요. 친구가 받으면 방향을 놓고 다시 패스해요.',
    [['Give and go!', '주고 달려요!'], ['Give it back to me!', '다시 나에게 줘요!'], ['One, two!', '하나, 둘!']],
    { me: [34, -4], mates: [[28, 5, 'hold']], foes: [[29, -3, 'still']] }, 1, ['Pass and get it back.', '패스를 주고 바로 돌려받으세요.'], 14, { need: 1, pt: 3, fire: 0.2 },
    [Q('I pass to you. You pass ___ to me.', 'back', 'bag', 'black', 'bank', '다시 돌려주는 것은 pass back.', '내가 너에게 주면 너는 나에게 ___ 줘.'), Q('We ___ passing the ball now.', 'are', 'is', 'am', 'be', 'We 뒤에는 are, 지금 하는 일은 are passing.', '우리는 지금 공을 주고받고 있어.')],
    (c) => (c.has && c.T > 0.45 ? (c.S.pass?.runner != null ? { b: 1 } : to(c.me, c.pal.x, c.pal.z, { c: 1, b: 1 })) : {})),
  L('space', '빈 곳 찾기', 'Find space', '◌', ['b'], '상대가 가까이 없는 친구를 찾아 패스해요. 비어 있을수록 다음이 쉬워져요.',
    [['Look around.', '둘러봐요.'], ['Who is open?', '누가 비어 있나요?'], ['Find the space.', '빈 곳을 찾아요.']],
    { me: [36, 0], mates: [[27, -10, 'hold'], [27, 9, 'hold']], foes: [[26, 7.5, 'still'], [30, 2, 'still']] }, 1, ['Pass to an open friend.', '둘레 5미터 안에 상대가 없는 친구에게 패스하세요.'], 12, { need: 4, pt: 3, fire: 0.15 },
    [Q('Nobody is near him. He is ___.', 'open', 'angry', 'heavy', 'closed', '가까이 막는 사람이 없으면 open.', '그의 곁에 아무도 없어. 그는 ___.'), Q('There ___ a big space on the left.', 'is', 'are', 'am', 'be', 'a big space는 하나라서 is.', '왼쪽에 넓은 빈 곳이 있어.')],
    (c) => {
      const q = c.S.P.filter((p) => p.t === c.me.t && p.i && !p.off && p !== c.me).sort((a, b) => c.room(b) - c.room(a))[0];
      return c.has && c.T > 0.8 ? to(c.me, q.x, q.z, { b: 1 }) : {};
    }),
  L('skill', '개인기', 'Skill move', '↻', ['e', 'move'], '상대 바로 앞까지 간 다음, 옆으로 방향을 잡고 개인기 단추를 눌러요.',
    [['Get close to him.', '상대에게 가까이 가요.'], ['Now turn!', '지금 돌아요!'], ['Go past him.', '제치고 나가요.']],
    { me: [34, 0], mates: [], foes: [[28, 0, 'hold']] }, 1, ['Go past the defender.', '앞을 막은 상대를 개인기로 제쳐 보세요.'], 12, { need: 2, pt: 3, fire: 0.2 },
    [Q('Listen. “Turn right and go!” Where do you turn?', 'right', 'left', 'back', 'down', 'Turn right는 오른쪽으로 돌아라.', '“오른쪽으로 돌아서 가!” 어느 쪽으로 도나요?'), Q('That was a great ___! You went past him.', 'move', 'mouth', 'month', 'moon', '멋진 동작은 a great move.', '정말 멋진 ___이었어! 그를 제쳤어.')],
    (c) => (c.has && c.near < 2.2 ? { x: 0.5 * c.s, z: 1, e: 1 } : { x: c.has ? 0.6 * c.s : 0, z: 0 })),
  L('through', '스루패스', 'Through ball', '⇗', ['b2'], '패스 단추를 길게 누르면 친구가 달려갈 앞쪽 빈 곳으로 공을 보내요.',
    [['Look for the gap.', '틈을 찾아요.'], ['Pass it into the space.', '빈 곳으로 패스해요.'], ['He is running behind them!', '뒤로 달려가고 있어요!']],
    { me: [44, -4], mates: [[34, 3]], foes: [[33, -5, 'still'], [32, 11, 'still']] }, 1, ['Pass into the space ahead.', '달리는 친구의 앞쪽으로 스루패스를 넣어 보세요.'], 13, { need: 1, pt: 3, fire: 0.2 },
    [Q('Pass the ball ___ two defenders.', 'between', 'because', 'before', 'behave', '둘 사이는 between.', '수비수 두 명 ___로 패스해.'), Q('He ___ behind the defender and got the ball.', 'ran', 'run', 'runs', 'running', 'got처럼 지난 일이므로 ran.', '그는 수비수 뒤로 달려가 공을 받았어.')],
    (c) => (c.has ? give(c, { b2: 1 }, 0.5) : { x: c.s, z: 0, c: 1 })),

  L('wide', '넓게 쓰기', 'Switch the play', '↔', ['b'], '한쪽이 막히면 반대쪽 친구에게 길게 패스해요.',
    [['Use the whole field.', '운동장을 넓게 써요.'], ['Look at the other side.', '반대쪽을 봐요.'], ['Switch it!', '방향을 바꿔요!']],
    { me: [34, -13], mates: [[31, 8, 'hold']], foes: [[29, -14, 'still'], [28, -9, 'still']] }, 1, ['Pass to the other side.', '반대쪽 친구에게 14미터 넘게 패스하세요.'], 13, { need: 2, pt: 3, fire: 0.15 },
    [Q('This side is crowded. Play it to the ___ side.', 'other', 'same', 'every', 'both', '반대쪽은 the other side.', '이쪽은 붐벼. ___쪽으로 보내.'), Q('The left side is ___ than the right side.', 'wider', 'wide', 'widest', 'more wide', 'than 앞에는 비교급 wider.', '왼쪽이 오른쪽보다 더 넓어.')],
    (c) => (c.has ? give(c) : {})),
  L('cross', '크로스', 'Cross', '⤴', ['b'], '옆줄 가까이로 간 다음 골문 앞 친구에게 패스하면 공이 높이 떠요.',
    [['Go wide.', '옆으로 넓게 가요.'], ['Cross the ball!', '크로스를 올려요!'], ['Wait in the box.', '골문 앞에서 기다려요.']],
    { me: [11, 16], mates: [[7.5, 0, 'hold']], foes: [] }, 1, ['Cross to your friend.', '옆에서 골문 앞 친구에게 띄워 주세요.'], 13, { need: 1, pt: 3, fire: 0.2 },
    [Q('I ___ cross the ball. Wait in the box!', 'will', 'did', 'was', 'have', '앞으로 할 일은 will.', '내가 크로스를 올릴게. 골문 앞에서 기다려!'), Q('A cross comes from the ___ of the field.', 'side', 'sky', 'bottom', 'inside', '크로스는 옆(side)에서 올린다.', '크로스는 운동장 ___에서 와.')],
    (c) => (c.has ? give(c, null, 0.6) : {})),
  L('header', '헤딩', 'Header', '⌒', ['b', 'a'], '크로스가 골문 앞 친구에게 닿으면 문제가 나와요. 맞히면 머리로 슛해요.',
    [['Jump!', '뛰어요!'], ['Use your head.', '머리를 써요.'], ['Keep your eyes on the ball.', '공에서 눈을 떼지 말아요.']],
    { me: [11, -16], mates: [[7, 0, 'hold']], foes: [] }, 1, ['Score with your head.', '크로스를 올리고 헤딩슛을 해 보세요.'], 14, { need: 1, pt: 4, fire: 0.25 },
    [Q('Jump high and use your ___.', 'head', 'hand', 'heart', 'hat', '헤딩은 머리(head)로.', '높이 뛰어올라 ___를 써.'), Q('I scored ___ I jumped early.', 'because', 'but', 'or', 'until', '골을 넣은 이유를 말하므로 because.', '일찍 뛰었기 ___ 골을 넣었어.')],
    (c) => (c.has ? give(c, null, 0.6) : {})),
  L('corner', '코너킥', 'Corner kick', '⌐', ['b'], '코너에서 패스 단추를 누르면 골문 앞으로 공을 띄워요.',
    [['First, look at your friends.', '먼저 친구들을 봐요.'], ['Then kick it high.', '그다음 높이 차요.'], ['Get into the box!', '골문 앞으로 가요!']],
    { kind: 'corner', me: [9, 2], mates: [[8, -3], [10, 4], [14, 0]], foes: [[6, 8]] }, 1, ['Send the corner to a friend.', '코너킥을 친구에게 이어 주세요.'], 16, { need: 1, pt: 4, fire: 0.25 },
    [Q('First, look up. ___, kick the ball into the box.', 'Then', 'Than', 'Them', 'There', '차례를 말할 때 First 다음은 Then.', '먼저 고개를 들어. ___ 골문 앞으로 차.'), Q('The ball went out near the goal. It is a ___ kick.', 'corner', 'kitchen', 'color', 'country', '구석에서 차는 것은 corner kick.', '공이 골대 옆으로 나갔어. ___킥이야.')],
    (c) => (c.has && c.S.phase === 'play' && c.T > 1 ? { b: 1 } : {})),
  L('freekick', '프리킥', 'Free kick', '⌓', ['a'], '골대와 가까운 프리킥은 바로 슛할 수 있어요. 구석을 노려요.',
    [['Take a deep breath.', '숨을 깊게 쉬어요.'], ['Aim for the corner.', '구석을 노려요.'], ['Don’t rush.', '서두르지 말아요.']],
    { kind: 'fk', me: [20, 3], mates: [[14, -8]], foes: [[19, 4.5], [14, 1], [14, -1.5]] }, 1, ['Shoot from the free kick.', '문제를 맞히고 프리킥을 차 보세요.'], 18, { need: 1, pt: 4, fire: 0.25 },
    [Q('You ___ stay calm before a free kick.', 'should', 'did', 'are', 'has', '조언할 때는 should.', '프리킥 앞에서는 침착해야 해.'), Q('“Aim for the corner.” What does “aim for” mean?', 'try to hit', 'run away from', 'forget about', 'stand on', 'aim for는 ~을 노리다.', '“aim for”의 뜻은 무엇인가요?')],
    (c) => (c.has && c.S.phase === 'play' && c.T > 1 ? { z: 1, x: 0, a: 1 } : {})),

  L('slide', '슬라이딩 태클', 'Slide tackle', '⟋', ['e'], '조금 멀 때는 개인기 단추로 미끄러져 공을 건드려요. 옆이나 앞에서만 해요.',
    [['Go for the ball, not the player.', '선수가 아니라 공을 노려요.'], ['Not from behind!', '뒤에서는 안 돼요!'], ['Get up quickly.', '빨리 일어나요.']],
    { me: [50, 6], mates: [], foes: [[42, 0, 'still']], ball: 'foe' }, 1, ['Win the ball with a slide.', '앞이나 옆에서 슬라이딩으로 공을 뺏으세요.'], 13, { need: 1, pt: 4, fire: 0.2 },
    [Q('Have you ever ___ a slide tackle?', 'tried', 'try', 'trying', 'tries', 'Have you ever 뒤에는 과거분사 tried.', '슬라이딩 태클을 해 본 적 있니?', 1), Q('A good tackle touches the ball, not the ___.', 'player', 'grass', 'air', 'boot', '좋은 태클은 선수가 아니라 공을 건드린다.', '좋은 태클은 ___가 아니라 공을 건드려.')],
    (c) => chase(c, 3.6, 'e')),
  L('press', '앞에서 압박하기', 'High press', '⟱', ['a', 'c', 'move'], '상대 진영에서 공을 가진 선수에게 빨리 다가가 뺏어요.',
    [['Press them early.', '일찍 압박해요.'], ['Don’t let him turn.', '돌아서지 못하게 해요.'], ['Win it back together!', '함께 되찾아요!']],
    { me: [22, 3], mates: [[24, -6]], foes: [[13, 0]], ball: 'foe' }, 1, ['Win the ball in their half.', '상대 진영에서 공을 뺏어 보세요.'], 13, { need: 2, pt: 4, fire: 0.25 },
    [Q('If we press together, we ___ win the ball.', 'will', 'did', 'were', 'have', 'If 뒤가 현재이면 앞일은 will.', '함께 압박하면 공을 뺏을 거야.', 1), Q('Press him ___ he turns around.', 'before', 'after', 'than', 'during', '돌아서기 전에는 before he turns.', '그가 돌아서기 ___ 압박해.', 1)],
    (c) => chase(c, 2.1, 'a', { c: 1 })),
  L('line', '수비 라인 맞추기', 'Hold the line', '≡', ['move'], '수비수들과 앞뒤를 나란히 맞춰 서요. 줄이 맞으면 빈틈이 줄어요.',
    [['Stay in line.', '줄을 맞춰요.'], ['Step up together.', '함께 앞으로 나와요.'], ['Close the gap.', '틈을 막아요.']],
    { me: [48, 0], mates: [[56, -9, 'still'], [56, 9, 'still'], [56, -16, 'still']], foes: [[40, 0, 'still']], ball: 'foe' }, 1, ['Stand in line for two seconds.', '동료들과 나란히 2초 동안 서 있으세요.'], 14, { need: 1, pt: 4, fire: 0.2 },
    [Q('The player ___ is running behind you is fast.', 'who', 'where', 'what', 'whose', '사람을 꾸미는 관계대명사 who.', '네 뒤로 달리는 선수는 빨라.', 1), Q('“Stay in line” means “stand ___.”', 'side by side', 'far away', 'upside down', 'one by one', '줄을 맞춰 나란히: side by side.', '“Stay in line”은 “___ 서라”는 뜻이야.', 1)],
    (c) => {
      const q = c.S.P.filter((p) => p.t === c.me.t && p.i && !p.off && p !== c.me);
      return to(c.me, q[0].x, 0);
    }),
  L('rebound', '흐른 공 차기', 'Rebound', '⤺', ['a', 'move'], '골키퍼가 쳐 낸 공에 먼저 다가가 슛 단추를 눌러요. 문제 없이 바로 차요.',
    [['Follow the ball.', '공을 따라가요.'], ['It’s loose!', '공이 흘렀어요!'], ['Be the first one there.', '가장 먼저 닿아요.']],
    { kind: 'loose', me: [13, 2], mates: [], foes: [] }, 1, ['Hit the loose ball.', '흘러나온 공을 바로 차 보세요.'], 6, { need: 1, pt: 4, fire: 0.25 },
    [Q('The keeper stopped the shot, ___ the ball is still loose.', 'but', 'so that', 'because', 'if', '앞뒤가 반대되는 내용이라 but.', '골키퍼가 막았___ 공이 아직 흘러 있어.', 1), Q('A “rebound” is a ball that ___.', 'comes back', 'goes flat', 'never moves', 'gets lost', 'rebound는 맞고 되돌아온 공.', '“rebound”는 ___ 공이야.', 1)],
    (c) => (far(c.me, c.b) < 2.4 ? { x: c.s, z: 0, a: 1 } : to(c.me, c.b.x, c.b.z, { c: 1 }))),
  L('counter', '역습', 'Counterattack', '⚡', ['a', 'c', 'b'], '우리 진영에서 공을 뺏으면 상대가 돌아오기 전에 앞으로 빠르게 나가요.',
    [['Win it and go!', '뺏고 바로 가요!'], ['Go forward quickly.', '빨리 앞으로 가요.'], ['Don’t stop now!', '지금 멈추지 말아요!']],
    { me: [47, 0], mates: [[30, 9]], foes: [[43, 0, 'still']], ball: 'foe' }, 1, ['Win the ball and attack fast.', '공을 뺏고 8초 안에 상대 골문 22미터 앞까지 가세요.'], 16, { need: 1, pt: 5, fire: 0.3 },
    [Q('___ we win the ball, we go forward.', 'As soon as', 'As well as', 'As tall as', 'As much as', '~하자마자는 as soon as.', '공을 뺏___ 앞으로 나가.', 1), Q('They were still running back when we ___.', 'scored', 'score', 'scoring', 'to score', '지난 일이므로 scored.', '우리가 골을 넣었을 때 그들은 아직 돌아오는 중이었어.', 1)],
    (c) => (c.has ? { x: c.s, z: 0, c: 1 } : chase(c, 2.2, 'a'))),
];
export const LESSON = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
/* 단추 이름. 화면이 전화기 단추 그림이나 자판 글자로 바꿔 써도 된다 */
export const KEY_KO = { a: '슛·태클', b: '패스', b2: '패스 길게', c: '질주', e: '개인기', move: '방향' };

/* ── 수업 하나 ──
   const run = startLesson(S, 'pass'); 그다음 매 걸음 step(S, dt, I) 뒤에 run.update(S, 이번 이벤트, dt, I).
   I 는 우리 팀이 이번에 누른 입력(I[0]). 넣으면 그 기술의 단추를 직접 눌러야 성공이 된다.
   돌려주는 값: { state:'go'|'good'|'again'|'done', have, need, say }. good·again 이면 잠시 뒤 장면을 스스로 다시 놓는다.
   S 는 수업 전용으로 새로 만든 newMatch 를 쓴다(끝나면 버린다). 슛 문제(S.phase==='ask')는 화면이 lesson.quiz 로 내고 resolveAsk 를 부른다 */
const AGAIN = [
  ['Almost! One more time.', '거의 됐어요! 한 번 더 해 봐요.'],
  ['Good try! Let’s do it again.', '좋은 시도예요! 다시 해 봐요.'],
  ['Take your time.', '천천히 해도 괜찮아요.'],
];
export function startLesson(S, id, t = 0) {
  const l = LESSON[id];
  if (!l) throw Error('없는 수업: ' + id);
  const run = {
    lesson: l,
    t,
    have: 0,
    need: l.need,
    tries: 0,
    T: 0,
    M: watch(t),
    wait: 0,
    state: 'go',
    keys: null,
    still: [],
    reset(S) {
      setScene(S, l.scene, t);
      run.still = S.P.filter((p) => !p.off && p.stun > LONG / 2);
      run.M = watch(t);
      run.M.side = S.ball.owner == null ? null : S.P[S.ball.owner].t;
      run.M.ctrl = t * N + S.ctrl[t];
      run.M.sp = S.sp?.type || null;
      run.T = 0;
      run.wait = 0;
      run.state = 'go';
      run.keys = null;
    },
    /* 이번 걸음을 보고 판정한다: 'ok' 성공, 'fail' 다시, null 계속 */
    check(S, events, dt = 1 / 60) {
      const w = see(S, events, dt, run.M),
        ok = DID[id](S, w);
      run.M.ctrl = t * N + S.ctrl[t];
      // still 로 놓인 선수는 공을 빼앗긴 뒤에도 그 자리에 있는다
      for (const p of run.still) p.stun = LONG;
      // 공이 오기 시작한 친구는 풀어 준다
      const b = S.ball;
      for (const k of [b.to, b.owner]) if (k != null && S.P[k].fix > LONG / 2) S.P[k].fix = 0;
      if (ok) return 'ok';
      const mine = l.scene.ball !== 'foe',
        weak = events.some((e) => e.e === 'shot' && e.t === t && e.kind === 'weak');
      return weak || events.some((e) => e.e === 'goal') || (w.lost && (mine || id === 'counter')) || run.T > l.time
        ? 'fail'
        : null;
    },
    update(S, events, dt, I = null) {
      const say = (x) => ({ state: run.state, have: run.have, need: run.need, say: x });
      if (run.state === 'done') return say(null);
      if (run.wait > 0) {
        run.wait -= dt;
        if (run.wait <= 0) run.reset(S);
        return say(null);
      }
      // 문제를 푸는 동안에는 시간이 가지 않는다
      if (S.phase !== 'ask') run.T += dt;
      if (I) {
        run.keys ??= {};
        for (const k of ['a', 'b', 'b2', 'c', 'e']) if (I[k]) run.keys[k] = 1;
        if (hyp(I.x || 0, I.z || 0) > 0.3) run.keys.move = 1;
      }
      const r = run.check(S, events, dt);
      // 쉬움에서는 선수가 스스로 움직여 되기도 한다. 배우는 단추를 직접 눌렀을 때만 성공으로 친다
      if (r === 'ok' && run.keys && !run.keys[l.key[0]]) {
        run.state = 'again';
        run.wait = 0.9;
        return say(['Now you try it.', `이번에는 직접 해 봐요. 쓸 단추: ${KEY_KO[l.key[0]]}`]);
      }
      if (r === 'ok') {
        run.have++;
        run.state = run.have >= run.need ? 'done' : 'good';
        run.wait = 1.1;
        return say(run.state === 'done' ? ['You did it!', '해냈어요!'] : l.coach[Math.min(run.have, l.coach.length - 1)]);
      }
      if (r === 'fail') {
        run.state = 'again';
        run.wait = events.some((e) => e.e === 'shot') ? 1.8 : 0.9;
        return say(AGAIN[run.tries++ % AGAIN.length]);
      }
      return say(null);
    },
  };
  run.reset(S);
  return run;
}
/* 보기: 매 걸음 step 에 넣을 우리 팀 입력을 돌려준다. 문제 화면이 나오면 resolveAsk(S,'good') 로 넘어가면 된다 */
export function demoInput(S, run) {
  const t = run.t,
    me = S.P[t * N + S.ctrl[t]],
    b = S.ball,
    on = (p) => p.i && !p.off,
    foes = S.P.filter((p) => p.t !== t && on(p)),
    pals = S.P.filter((p) => p.t === t && on(p) && p !== me),
    room = (p) => min(30, ...foes.map((q) => far(q, p))),
    has = b.owner === me.k;
  if (has !== run.had) ((run.had = has), (run.since = run.T));
  const last = run.M.last,
    I = run.lesson.bot({
      S,
      me,
      b,
      s: dir(S, t),
      T: run.T - (run.since || 0),
      has,
      o: b.owner == null ? null : S.P[b.owner],
      foe: foes[0],
      near: room(me),
      mate: pals[0] || me,
      pal: last && last.by === me.k ? S.P[last.from] : pals[0] || me,
      room,
    });
  return { x: 0, z: 0, ...I };
}

/* ── 경기 중 보상 ──
   const tr = createTracker('pass'); 경기에서 매 걸음 tr.update(S, 이벤트, dt). 기술을 쓸 때마다 { count, need, done, first } 를,
   아니면 null 을 준다. done 이 처음 되는 순간 bonus 의 pt 와 fire 를 준다. tr.count 는 finishMatch 의 result.skill 로 넣는다 */
export const bonusText = (id) => {
  const l = LESSON[id],
    n = l.bonus.need;
  return id === 'freekick'
    ? `프리킥을 동료에게 잇거나 슛하면 훈련 점수 ${l.bonus.pt}점`
    : `이번 경기에서 「${l.ko}」 ${n}번 성공하면 훈련 점수 ${l.bonus.pt}점`;
};
export function createTracker(id, t = 0) {
  const l = LESSON[id],
    M = watch(t),
    tr = {
      id,
      count: 0,
      need: l.bonus.need,
      done: false,
      update(S, events, dt) {
        const hit = (IN_MATCH[id] || DID[id])(S, see(S, events, dt, M));
        M.ctrl = t * N + S.ctrl[t];
        if (!hit) return null;
        tr.count++;
        const now = !tr.done && tr.count >= tr.need;
        tr.done ||= now;
        return {
          count: tr.count,
          need: tr.need,
          done: tr.done,
          first: tr.count === 1,
          bonus: now ? { ...l.bonus } : null,
          say: [l.coach[1][0], l.coach[1][1]],
        };
      },
    };
  return tr;
}
