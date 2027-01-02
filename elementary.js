// Each pair changes the information needed for the answer. No football trivia or counting.
// One lazy pool per grade. Sentences double as short, complete speech practice prompts.
import { teamEnglish, practiceEnglish } from './teamEnglish.js';
import { dialogues } from './dialogues.js';
import { AGES } from './career.js';

const words = s => s.split('|');
const names = words('Mina|Sam|Leo|Amy|Ben|Sara|Jake|Ella|Max|Lucy|Tom|Jane');
const colors = words('red|blue|white|green|yellow|pink|black|purple|brown|orange');
const things = words('hat|book|bag|cup|pen|key|sock|box|shoe|toy|shirt|coat|bike|kite|dress|watch|flag|towel|cap|jacket');
const tiny = words('key|coin|pen|ring|card|bell|pin|star|stone|shell|watch|sticker');
const places = words('in my bag|on my bed|under my desk|by the door|on the floor|in a box|on a chair|under a book|in my hand|in my pocket|by the window|under a hat');
const food = words('milk|rice|bread|fish|grapes|apples|eggs|soup|pizza|pears|cake|tea|corn|oranges|cheese|juice|bananas|carrots|chicken|beans');
const moves = words('run|sing|dance|swim|jump|draw|skate|ski|cook|read|climb|paint|ride a bike|play the piano|play tennis|play chess');
const activities = words('paint a picture|ride my bike|take a walk|make a cake|feed my cat|help my dad|clean my room|play the drums|fly my kite|read a story|visit my aunt|write a letter|water the plants|watch a movie|go swimming|play tennis|do my homework|meet my friends|walk my dog|practice the piano');
const days = words('Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday');
const sites = words('the zoo|the library|the park|the beach|the museum|the pool|the market|the cinema|the station|the bakery|the lake|the garden|the farm|the playground|the river|the bridge');
const lessons = words('art|math|music|science|dance|English|cooking|swimming|piano|tennis|chess|drama');
const cap = s => s[0].toUpperCase() + s.slice(1);
const cache = new Map();
export function gradePool(age) {
  if (cache.has(age)) return cache.get(age);
  const out = [];
  // Seeded at authoring time so the ID saved on the phone stays stable.
  let seed = 109;
  const rand = n => Math.floor(((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * n);
  function card(skill, step, text, answer, domain, speak, ko, why, contrast, say) {
    const options = [answer];
    if (contrast && contrast !== answer) options.push(contrast);
    const rest = domain.filter(x => !options.includes(x));
    while (options.length < 4) options.push(...rest.splice(rand(rest.length), 1));
    out.push([text, ...options, why, step > 1 ? 1 : 0,
      { type: say ? 'listen' : skill, skill, step, speak, ko, ...(say ? {say} : {}) }]);
  }
  function pair(list, make) {
    for (let i = 0; i < list.length; i++) for (let j = i+1; j < list.length; j++) {
      const [a,b] = rand(8)<4 ? [list[i],list[j]] : [list[j],list[i]];
      make(a,b,rand(16)<8);
    }
  }
  const pick = a => a[rand(a.length)];
  const two = a => {
    const first = pick(a);
    return [first,pick(a.filter(x => x !== first))];
  };
  if (age === 'low') {
    for (const item of things) for (const color of colors) {
      const other = pick(things.filter(x=>x!==item));
      const second = pick(colors.filter(x=>x!==color));
      const first = rand(16)<8;
      const answer = first ? item : other;
      const target = first ? color : second;
      card('colors',0,`My ${item} is ${color}. My ${other} is ${second}. What is ${target}?`,answer,things,
        `My ${answer} is ${target}.`,'어느 물건이 이 색일까요?',`${target} 색으로 말한 물건은 ${answer}예요.`,first?other:item);
    }
    pair(food,(a,b,first)=>{
      const yes = first?a:b, no = first?b:a;
      card('likes',0,`I like ${a} but not ${b}. What do I ${first?'like':'dislike'}?`,yes,food,
        first?`I like ${a} but not ${b}.`:`I do not like ${b}.`,
        first?'좋아하는 음식은 무엇일까요?':'싫어하는 음식은 무엇일까요?', 'but not 다음은 좋아하지 않는 음식이에요.',no);
    });
    for (const item of tiny) for (const place of places) {
      const other = pick(tiny.filter(x=>x!==item)), next = pick(places.filter(x=>x!==place));
      const first = rand(16)<8, target = first?item:other;
      card('where',1,`My ${item} is ${place}. My ${other} is ${next}. Where is my ${target}?`,
        first?place:next,places,`My ${target} is ${first?place:next}.`,'물건이 어디 있는지 찾아보세요.',
        `Where는 장소를 물어요. ${target}이 있는 곳은 ${first?place:next}예요.`,first?next:place);
    }
    pair(moves,(a,b,first)=>{
      const [x,y]=two(names), who=first?x:y, action=first?a:b;
      card('can',1,`${x} can ${a}. ${y} can ${b}. Who can ${action}?`,who,names,
        `${who} can ${action}.`,'누가 이 동작을 할 수 있나요?','can 뒤에는 할 수 있는 동작이 와요.',first?y:x);
    });
    pair(things,(a,b,first)=>{
      const [x,y]=two(names), who=first?x:y, thing=first?a:b;
      card('whose',2,`${x} has a ${a}. ${y} has a ${b}. Whose ${thing} is it?`,who+'’s',names.map(n=>n+'’s'),
        `It is ${who}’s ${thing}.`,'누구의 물건인가요?','Whose는 누구의 것인지 물어요. 이름 뒤에 ’s를 붙여요.',(first?y:x)+'’s');
    });
    pair(colors,(a,b,first)=>{
      const thing=pick(things), color=first?a:b;
      card('choice',1,`Which ${thing} do I want, ${a} or ${b}?`,color,colors,`I want the ${color} ${thing}.`,
        '원하는 색을 들어 보세요.','not 뒤에 나온 색은 원하지 않아요.',first?b:a,
        `Not the ${first?b:a} one. The ${color} one, please.`);
    });
    pair(tiny,(a,b,first)=>{
      const [x,y]=two(places);
      card('listenWhere',2,`Where is the ${first?a:b}? Listen for the ${a} and the ${b}.`,
        first?x:y,places,`The ${first?a:b} is ${first?x:y}.`,'물건이 있는 곳을 들어 보세요.','해당 물건 바로 뒤에 나온 장소를 골라요.',first?y:x,
        `The ${a} is ${x}. The ${b} is ${y}.`);
    });
  }
  if (age === 'mid') {
    pair(activities,(a,b,first)=>{
      const target = first?a:b;
      card('routine',0,`I ${a} before school and ${b} after school. What do I do ${first?'first':'last'}?`,cap(target),activities.map(cap),
        `I ${target} ${first?'before':'after'} school.`,'어떤 일을 먼저 또는 나중에 할까요?','before school은 학교 가기 전, after school은 학교가 끝난 뒤예요.',cap(first?b:a));
    });
    pair(sites,(a,b,first)=>{
      const [x,y]=two(names), who=first?x:y, where=first?a:b;
      card('travel',0,`${x} is walking to ${a}. ${y} is going to ${b}. Who is going to ${where}?`,
        who,names,`${who} is going to ${where}.`,'누가 그곳으로 가고 있나요?','to 뒤에서 각자 가는 곳을 확인해요.',first?y:x);
    });
    for (const day of days) for (const activity of activities) {
      const other = pick(days.filter(d=>d!==day)), alt = pick(activities.filter(x=>x!==activity));
      const first = rand(16)<8, target = first?activity:alt, when = first?day:other;
      card('week',1,`I ${activity} on ${day} and ${alt} on ${other}. When do I ${target}?`,
        when,days,`I ${target} on ${when}.`,'언제 하는 일인지 요일을 골라요.','요일 앞에 on을 붙여요. 활동과 연결된 요일을 찾아요.',first?other:day);
    }
    pair(food,(a,b,first)=>{
      const [x,y]=two(names), who=first?x:y;
      card('order',1,`${x} wants some ${a}. ${y} would like some ${b}. What would ${who} like?`,first?a:b,food,
        `${who} would like some ${first?a:b}.`,'주문에서 원하는 메뉴를 찾아요.','would like는 원한다는 정중한 표현으로 want와 비슷해요.',first?b:a);
    });
    pair(moves,(a,b,first)=>{
      const [x,y]=two(names);
      card('ability',2,`${x} can ${a} but cannot ${b}. ${y} can do both. Who can ${b}?`,y,names,
        `${y} can ${b}.`,'두 동작을 모두 할 수 있는 사람의 말에 주목해요.','both는 둘 다라는 뜻이에요. cannot은 할 수 없다는 뜻이에요.',x);
    });
    pair(lessons,(a,b,first)=>{
      const [x,y]=two(days);
      card('class',2,`I have ${a} and ${b} this week. When is my ${first?a:b} class?`,first?x:y,days,
        `My ${first?a:b} class is on ${first?x:y}.`,'수업이 있는 요일을 들어 보세요.','수업 이름 다음에 나오는 요일을 찾아요.',first?y:x,
        `I have ${a} on ${x} and ${b} on ${y}.`);
    });
    pair(things,(a,b,first)=>{
      const [x,y]=two(names), who=first?x:y;
      card('borrow',2,`${x} lent a ${a} to ${y}. ${y} lent a ${b} to ${x}. What did ${who} borrow?`,first?b:a,things,
        `${who} borrowed a ${first?b:a}.`,'누가 무엇을 빌렸나요?','lent는 빌려줬다는 뜻이에요. to 뒤의 사람이 물건을 빌렸어요.',first?a:b);
    });
  }
  if (age === 'high') {
    pair(sites,(a,b,first)=>{
      const when = first?'yesterday':'tomorrow';
      card('tense',0,`I visited ${a} yesterday. I will visit ${b} tomorrow. Where ${first?'did':'will'} I go ${when}?`,
        first?a:b,sites,first?`I went to ${a} yesterday.`:`I will go to ${b} tomorrow.`,'어제 간 곳과 내일 갈 곳을 구별해요.',
        'did는 과거를, will은 미래를 나타내요.',first?b:a);
    });
    pair(activities,(a,b,first)=>{
      card('sequence',0,`Before I ${a}, I have to ${b}. Which activity comes ${first?'first':'last'}?`,
        cap(first?b:a),activities.map(cap),first?`I have to ${b} first.`:`I will ${a} last.`,'두 일의 순서를 생각해요.',
        'Before 바로 뒤에 나온 일보다 주절의 일이 먼저예요.',cap(first?a:b));
    });
    const traits = words('tall|fast|relay|library|team|taste');
    for (const trait of traits) for (const x of names) for (const y of names) {
      if (x===y) continue;
      const z=pick(names.filter(n=>n!==x&&n!==y)), mode=rand(15)%3;
      const who=[x,y,z][mode];
      const people=[x,y,z,pick(names.filter(n=>![x,y,z].includes(n)))];
      if (trait==='relay') {
        const order=['first','second','last'][mode];
        card('arrival',1,`${y} arrived after ${x} but before ${z}. Who arrived ${order}?`,who,people,
          `${who} arrived ${order}.`,'도착 순서를 알아보세요.',`after는 뒤, before는 앞이에요. ${x}, ${y}, ${z} 순서로 왔어요.`);
        continue;
      }
      if (trait==='library') {
        const item=pick(things), u=mode===0?x:z;
        card('return',1,`${x} lent a ${item} to ${y}, who passed it on to ${z}. Who ${mode===0?'first lent':'now has'} the ${item}?`,u,people,
          mode===0?`${x} first lent the ${item}.`:`${z} has the ${item} now.`,'물건이 움직인 순서를 따라가요.',
          `passed it on은 이어서 건넸다는 뜻이에요. ${x}, ${y}, ${z} 차례예요.`);
        continue;
      }
      if (trait==='team') {
        const team=pick(colors);
        card('either',2,`Either ${x} or ${y} will lead the ${team} team. ${x} is away. Who will lead?`,y,people,
          `${y} will lead the ${team} team.`,'두 사람 중 누가 이끌 수 있을까요?','either A or B는 둘 중 하나예요. 자리에 없는 사람을 제외해요.');
        continue;
      }
      if (trait==='taste') {
        const [a,b]=two(food);
        card('preference',0,`${x} prefers ${a} to ${b}. ${y} likes ${b} better than ${a}. Who prefers ${mode===0?a:b}?`,
          mode===0?x:y,people,mode===0?`${x} prefers ${a}.`:`${y} prefers ${b}.`,'두 친구가 더 좋아하는 음식을 비교해요.',
          'prefer A to B와 like A better than B는 모두 A를 더 좋아한다는 뜻이에요.');
        continue;
      }
      const suffix=mode===0?`the ${trait}est`:mode===1?'in the middle':'';
      const inverse={tall:'shortest',fast:'slowest'};
      const label=mode===2?'the '+inverse[trait]:suffix;
      card('compare',1,`${x} is ${trait}er than ${y}. ${y} is ${trait}er than ${z}. Who is ${label}?`,
        who,people,`${who} is ${label}.`,'세 친구를 비교해 순서를 정해요.',
        `${trait}er than의 기준으로 ${x}, ${y}, ${z} 순서예요.`,mode===0?y:x);
    }
    pair(lessons,(a,b,first)=>{
      const [x,y]=two(days);
      card('changes',1,`My ${a} and ${b} classes have switched days. When is ${first?a:b} now?`,first?y:x,days,
        `My ${first?a:b} class is now on ${first?y:x}.`,'원래 시간표를 듣고 서로 바뀐 요일을 찾아요.',
        'switched days는 두 수업의 요일이 서로 바뀌었다는 뜻이에요.',first?x:y,
        `Originally, ${a} was on ${x} and ${b} was on ${y}.`);
    });
    pair(food,(a,b,first)=>{
      const [x,y]=two(names);
      card('choice',2,`${x} and ${y} each chose a different item, ${a} or ${b}. ${x} didn’t choose ${a}. What did ${first?x:y} choose?`,
        first?b:a,food,`${first?x:y} chose ${first?b:a}.`,'각자 다른 음식을 골랐어요.','didn’t choose는 고르지 않았다는 뜻이에요. 남은 음식을 생각해요.',first?a:b);
    });
    for (const place of sites) for (const activity of activities) {
      const first=rand(16)<8;
      card('condition',2,`Unless it rains, I’ll visit ${place}. If it rains, I’ll ${activity} instead. It’s ${first?'rainy':'sunny'}. What’s my plan?`,
        first?cap(activity):'Visit '+place,[...activities.map(cap),...sites.map(s=>'Visit '+s)],
        first?`I will ${activity}.`:`I will visit ${place}.`,'날씨에 따라 달라지는 계획을 찾아요.',
        'Unless it rains는 비가 오지 않으면이라는 뜻이에요.',first?'Visit '+place:cap(activity));
    }
    pair(things,(a,b,first)=>{
      const [x,y]=two(names);
      card('exchange',2,`${x} gave a ${a} to ${y} in exchange for a ${b}. What did ${first?x:y} receive?`,
        first?b:a,things,`${first?x:y} received a ${first?b:a}.`,'물건을 맞바꾸고 각자 받은 것을 골라요.',
        'in exchange for는 다른 물건을 대가로 받았다는 뜻이에요.',first?a:b);
    });
  }
  const exchanges=dialogues[age];
  for (const [prompt,answer,why] of exchanges) {
    card('dialogue',0,prompt,answer,exchanges.map(d=>d[1]),answer,'대화에 어울리는 대답을 골라요.',why);
  }
  teamEnglish(age,card);
  practiceEnglish(age,card);
  cache.set(age,out);
  return out;
}

// A compact list of bank indices survives reloads. Rotate skills globally (also through
// chains/penalties) and only repeat a prompt early as a spaced review of an error.
const state = new Map();
function history(age, size, key) {
  if (!state.has(age)) {
    let ids;
    try { ids = JSON.parse(globalThis.localStorage?.getItem(key)); } catch {}
    if (!Array.isArray(ids)) ids=[];
    ids=ids.filter(i=>Number.isInteger(i)&&i>=0&&i<size).slice(-size);
    state.set(age,{ used: new Set(ids), recent:ids.slice(-30) });
  }
  return state.get(age);
}
export function gradeQuestion({age, progress, seen, miss, kind='shot'}) {
  const p=gradePool(age), key='english-soccer.grade.v1.'+age;
  const {used,recent}=history(age,p.length,key);
  const seenSet=seen instanceof Set?seen:new Set(seen||[]);
  const chain=kind==='chain2'?0.16:kind==='chain3'?0.32:0;
  const {from,to}=AGES[age];
  const target=Math.max(0,Math.min(1,((progress??from)-from)/(to-from)+chain));
  if (used.size>=p.length) {
    used.clear();
    for (const i of recent) used.add(i);
  }
  const groups=new Map(), review=[];
  const lastSkills=recent.slice(-4).map(i=>p[i][7].skill);
  for (let i=0;i<p.length;i++) {
    const q=p[i], info=q[7];
    if (miss?.[q[0]]>0 && !recent.includes(i)) review.push(i);
    if (used.has(i)||seenSet.has(q[0])) continue;
    if (!groups.has(info.skill)) groups.set(info.skill,[]);
    groups.get(info.skill).push(i);
  }
  const choose=a=>a[Math.floor(Math.random()*a.length)];
  let id;
  if (review.length && kind==='shot' && Math.random()<0.15) id=choose(review);
  if (id===undefined && groups.size) {
    // Small pools get a chance every cycle without making a single large template dominate.
    const choices=[];
    for (const [skill,ids] of groups) {
      const step=p[ids[0]][7].step, gap=Math.abs(step/2-target);
      const weight=Math.sqrt(ids.length)/(1+8*gap*gap);
      choices.push({skill,ids,weight});
    }
    let fresh=choices;
    for (let n=lastSkills.length; n>0; n--) {
      const other=choices.filter(c=>!lastSkills.slice(-n).includes(c.skill));
      if(other.length>=2 || n===1 && other.length) { fresh=other;break; }
    }
    // Reserve a different activity between the remaining items in the largest group.
    // Without this guard a long career can end with dozens of identical templates.
    const remaining=choices.reduce((n,c)=>n+c.ids.length,0);
    const largest=choices.reduce((a,b)=>a.ids.length>b.ids.length?a:b);
    if (largest.ids.length*2>=remaining && largest.skill!==lastSkills.at(-1)) fresh=[largest];
    let r=Math.random()*fresh.reduce((sum,c)=>sum+c.weight,0);
    const options=(fresh.find(c=>(r-=c.weight)<0)??fresh[0]).ids;
    const spoken=new Set(recent.map(i=>p[i][7].speak));
    const unused=options.filter(i=>!spoken.has(p[i][7].speak));
    id=choose(unused.length?unused:options);
  }
  if (id===undefined) id=p.findIndex((_,i)=>!used.has(i));
  used.delete(id);
  used.add(id);
  recent.push(id);
  if (recent.length>30) recent.shift();
  try { globalThis.localStorage?.setItem(key,JSON.stringify([...used])); } catch {}
  const q=p[id];
  return [...q.slice(0,6),chain?1:q[6],{...q[7],kind,age}];
}
