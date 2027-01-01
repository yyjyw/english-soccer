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
      card('relay',0,`Who ${first?'first brought':'ended up with'} the ${x} at practice with ${b} and ${c}?`,who,names,
        first?`${a} brought the ${x}.`:`${c} got the ${x} in the end.`,'물건이 누구에게서 누구에게로 갔는지 들어요.','ended up with는 마지막에 갖게 되었다는 뜻이에요.',b,
        `${a} brought a ${x} and gave it to ${b}. Later, ${b} handed it to ${c}.`);
    });
  }
}
