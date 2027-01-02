// Everyday English around a team. Every clue is in the question or audio.
export function teamEnglish(age,card) {
  const names=['Amy','Ben','Mina','Leo','Max','Jane','Sam','Lucy','Ella','Tom','Sara','Jake'];
  const gear=['shirt','hat','team bag','jacket','towel','water bottle','cap','flag','team scarf','ball'];
  const colors=['red','yellow','green','blue','white','black','purple','orange'];
  const places=['at the gate','by the bus','in the gym','near the shop','by the tree','at the park','in the hall','on the field','by the bench','near the door'];
  const jobs=['fill the bottles','carry the flags','pack the bags','bring the towels','clean the bench','wash the shirts','bring the snacks','set up the cones','check the list','collect the balls'];
  const weekdays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const events=['team photo','practice','team lunch','bus ride','team meeting','warm-up','team dinner','game'];
  const acts=['run','stretch','walk','jump','rest','dance','clap','turn around'];
  const upper=s=>s[0].toUpperCase()+s.slice(1);
  const other=(list,i,j)=>list[(i+1+j%(list.length-1))%list.length];
  const each=(xs,ys,f)=>xs.forEach((x,i)=>ys.forEach((y,j)=>f(x,y,i,j,(i*13+j*7+i*j)%5<2)));
  if(age==='low'){
    each(names,colors,(a,c,i,j,first)=>{
      const b=other(names,i,j),d=other(colors,j,i),who=first?a:b,color=first?c:d;
      card('teamShirt',0,`${a} is in ${c}. ${b} is in ${d}. Who is in ${color}?`,who,names,
        `${who} is in ${color}.`,'누가 그 색 옷을 입었나요?','in과 색을 함께 쓰면 그 색 옷을 입었다는 뜻이에요.',first?b:a);
    });
    each(names,gear,(a,x,i,j,first)=>{
      const b=other(names,i,j),y=other(gear,j,i),who=first?a:b,what=first?x:y;
      card('teamKit',1,`${a} and ${b} are getting ready. What does ${who} need?`,what,gear,
        `${who} needs a ${what}.`,'경기에 필요한 물건을 들어요.','needs 다음에 필요한 물건이 나와요.',first?y:x,
        `${a} needs a ${x}. ${b} needs a ${y}.`);
    });
    each(acts,names,(x,a,i,j,first)=>{
      const y=other(acts,i,j),act=first?x:y;
      card('coach',2,`${a}, ${x} and then ${y}. What should you do ${first?'first':'last'}?`,act,acts,
        `I should ${act} ${first?'first':'last'}.`,'코치가 알려 준 순서를 찾아요.','then은 그다음, first는 처음, last는 마지막이에요.',first?y:x);
    });
  }else if(age==='mid'){
    each(places,events,(x,a,i,j,first)=>{
      const y=other(places,i,j),place=first?x:y;
      card('meet',1,`We meet ${x} before the ${a} and ${y} after it. Where do we meet ${first?'before':'after'} the ${a}?`,place,places,
        `We meet ${place}.`,'행사 전과 후에 만날 장소를 구분해요.','before는 전, after는 후예요.',first?y:x);
    });
    each(names,jobs,(a,x,i,j,first)=>{
      const b=other(names,i,j),y=other(jobs,j,i),who=first?a:b,task=first?x:y;
      card('helper',0,`${a} and ${b} are helping the team. What will ${who} do?`,task,jobs,
        `${who} will ${task}.`,'누가 어떤 일을 맡았는지 들어요.','will 뒤에는 앞으로 할 일이 나와요.',first?y:x,
        `${a} will ${x}. ${b} will ${y}.`);
    });
    each(events,weekdays,(a,x,i,j,first)=>{
      const y=other(weekdays,j,i);
      card('reschedule',2,`The coach moved our ${a} from ${x} to ${y}. What day ${first?'was it originally':'is it now'}?`,
        first?x:y,weekdays,`It ${first?'was on '+x:'is on '+y}.`,'처음 정한 날과 바뀐 날을 구분해요.','from 다음은 원래 날짜, to 다음은 바뀐 날짜예요.',first?y:x);
    });
  }else if(age==='high'){
    each(names,jobs,(a,x,i,j,first)=>{
      const b=other(names,i,j),y=other(jobs,j,i);
      card('swap',1,`${a} was going to ${x} and ${b} was going to ${y}. They traded jobs. Who will ${first?x:y} now?`,
        first?b:a,names,`${first?b:a} will ${first?x:y}.`,'역할을 맞바꾼 뒤의 일을 찾아요.','traded jobs는 맡은 일을 서로 바꾸었다는 뜻이에요.',first?a:b);
    });
    each(places,events,(x,a,i,j,first)=>{
      const y=other(places,i,j),place=first?x:y;
      card('directions',2,`For the ${a}, we agreed to meet ${x} unless it snowed. In that case, we would meet ${y}. It ${first?'stayed dry':'snowed all morning'}. Where did we meet?`,
        place,places,`We met ${place}.`,'날씨에 따라 달라지는 약속 장소를 골라요.','unless it snowed는 눈이 오지 않는 한이라는 뜻이에요.',first?y:x);
    });
    each(names,gear,(a,x,i,j,first)=>{
      const b=other(names,i,j),c=other(names,i,j+1),who=first?a:c;
      card('relay',0,`${[a,b,c].sort().join(', ').replace(/, ([^,]+)$/,', and $1')} are practicing. Who ${first?'first brought':'ended up with'} the ${x}?`,who,names,
        first?`${a} brought the ${x}.`:`${c} got the ${x} in the end.`,'물건이 누구에게서 누구에게로 갔는지 들어요.','ended up with는 마지막에 갖게 되었다는 뜻이에요.',b,
        `${a} brought a ${x} and gave it to ${b}. Later, ${b} handed it to ${c}.`);
    });
  }
}

// Keep this block after the original bank. Saved progress is indexed by card position.
// The requested information changes with each instruction, including which part
// of a correction, route or sequence the player needs to listen for.
export function practiceEnglish(age, card) {
  const colors=['red','yellow','green','blue','white','black','purple','orange'];
  const items=['bag','shirt','towel','ball','bottle','flag','jacket','cap','box','scarf'];
  const people=['Amy','Ben','Mina','Leo','Max','Jane','Sam','Lucy','Ella','Tom','Sara','Jake'];
  const events=['team photo','warm-up','team meeting','practice','team picnic','game','team lunch','bus ride'];
  const places=['the gate','the field','the gym','the shop','the bus stop','the park','the bridge','the school','the playground','the library','the pool','the station'];
  const rotate=(xs,i,j)=>xs[(i+1+j%(xs.length-1))%xs.length];
  const each=(xs,ys,fn)=>xs.forEach((x,i)=>ys.forEach((y,j)=>fn(x,y,i,j,(i+j)%2===0)));
  const commands=['run left','run right','run back','run forward','stop','jump','sit down','stand up'];
  const signals=['a clap','a whistle','a bell','a drum','the word go','the word blue','the word red','the word team'];
  if(age==='low'){
    const spots=['on the bench','by the door','under the chair','on the table','by the tree','in the car','on the grass','by the bus'];
    each(items,colors,(thing,color,i,j,first)=>{
      const other=rotate(items,i,j),alt=rotate(colors,j,i);
      const target=`The ${color} ${thing}`,second=`The ${alt} ${other}`;
      const spot=spots[(i+3*j)%spots.length],next=rotate(spots,(i+3*j)%spots.length,i);
      card('findKit',0,`Find the ${color} ${thing}. Where is it?`,spot,spots,
        `It is ${spot}.`,'색과 물건을 함께 듣고 장소를 찾아요.','on은 위에, by는 옆에, under는 아래에 있다는 뜻이에요.',next,
        first?`${target} is ${spot}. ${second} is ${next}.`:`${second} is ${next}. ${target} is ${spot}.`);
    });
    each(signals,commands,(signal,action,i,j,first)=>{
      const alt=rotate(signals,i,j);
      card('cue',1,`When should I ${action}? ${signal[0].toUpperCase()+signal.slice(1)} or ${alt}?`,first?signal:alt,signals,
        `I ${action} when I hear ${first?signal:alt}.`,'어떤 소리를 들으면 움직일까요?',
        'hear 다음에 들리는 신호에 맞춰 동작을 연결해요.',first?alt:signal,
        `When you hear ${signal}, ${first?action:rotate(commands,j,i)}. When you hear ${alt}, ${first?rotate(commands,j,i):action}.`);
    });
    each(people,commands,(name,act,i,j,first)=>{
      const other=rotate(people,i,j),alt=rotate(commands,j,i);
      card('call',2,`Who should ${act}, ${name} or ${other}?`,first?name:other,people,
        `${first?name:other}, please ${act}.`,'이름을 부른 뒤에 어떤 부탁을 하나요?',
        'please 뒤에 나오는 동작을 그 앞에 부른 이름과 연결해요.',first?other:name,
        `${name}, please ${first?act:alt}. ${other}, please ${first?alt:act}.`);
    });
  } else if(age==='mid'){
    each(events,places,(event,place,i,j,first)=>{
      const next=rotate(places,j,i);
      card('correctPlace',0,`For our ${event}, should we go to ${place} or ${next}?`,
        first?place:next,places,`We should go to ${first?place:next}.`,'바뀐 목적지를 들어요.',
        'instead는 앞에서 취소한 장소 대신 가야 할 곳을 알려 줘요.',first?next:place,
        `Don't go to ${first?next:place}. Come to ${first?place:next} instead.`);
    });
    each(people,items,(name,item,i,j,first)=>{
      const other=rotate(people,i,j),alt=rotate(items,j,i);
      card('offer',1,`Who offered to carry the ${item}, ${name} or ${other}?`,
        first?name:other,people,`I can carry the ${item} for you.`,'누가 대신 들어 주겠다고 했나요?',
        '이름 다음에 오는 제안을 듣고 물건을 연결해요.',first?other:name,
        `${name} said, “I can carry the ${first?item:alt}.” ${other} said, “I'll take the ${first?alt:item}.”`);
    });
    const clocks=['nine','ten','eleven','twelve'].flatMap(t=>[t+' o’clock','half past '+t]);
    each(events,clocks,(event,time,i,j,first)=>{
      const newer=rotate(clocks,j,i);
      card('timeChange',2,`Our ${event} was set for ${time}. When does it start now?`,
        newer,clocks,`It starts at ${newer}.`,'원래 시각에서 언제로 바뀌었나요?',
        '새로운 시작 시각과 이전 시각을 구분해요.',time,
        first?`It starts at ${newer} now, not ${time}.`:`We changed the start time from ${time} to ${newer}.`);
    });
  } else if(age==='high'){
    each(events,places,(event,place,i,j,first)=>{
      const other=rotate(places,j,i),third=rotate(places,j,i+1);
      card('route',0,`On the way to our ${event}, which stop comes right ${first?'after':'before'} ${place}?`,
        first?third:other,places,`Our stop is ${first?third:other}.`,'바로 앞이나 뒤에 들르는 곳을 찾아요.',
        'right before는 바로 전, right after는 바로 다음이에요.',first?other:third,
        `We stop at ${other} first. From there we go to ${place}, then to ${third}.`);
    });
    each(people,items,(name,item,i,j,first)=>{
      const other=rotate(people,i,j),alt=rotate(items,j,i);
      card('missingGear',1,`${name} and ${other} are getting ready. Who still needs to pack a ${item}?`,
        first?name:other,people,`${first?name:other} still needs a ${item}.`,'아직 챙겨야 할 물건을 찾아요.',
        'everything except는 뒤에 나오는 것만 빼고 모두라는 뜻이에요.',first?other:name,
        `${name} packed everything except a ${first?item:alt}. ${other} forgot only a ${first?alt:item}.`);
    });
    const jobs=['lead the group','pick up the cones','carry the bags','take photos','hand out water','check the list','pack the snacks','put up the flags'];
    each(people,jobs,(name,job,i,j,first)=>{
      const other=rotate(people,i,j);
      card('backup',2,`Will ${name} or ${other} ${job}? Listen for the final plan.`,
        first?other:name,people,`${first?other:name} will ${job}.`,'약속을 지킬 수 있는지에 따라 역할이 달라져요.',
        'take over는 다른 사람의 일을 넘겨받는다는 뜻이에요.',first?name:other,
        `${name} will ${job}. If ${name} is late, ${other} will take over. ${name} is ${first?'running late':'already here'}.`);
    });
  }
}
