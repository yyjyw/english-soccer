// 말한 문장의 낱말과 순서를 비교한다. 음소별 발음 점수나 목소리 크기는 쓰지 않는다.
// 브라우저 SpeechRecognition은 음성을 서버로 보낼 수 있어 사용하지 않는다.
const expansions = new Map(Object.entries({
  "i'm":"i am", "we're":"we are", "you're":"you are", "they're":"they are",
  "he's":"he is", "she's":"she is", "it's":"it is", "that's":"that is",
  "i'll":"i will", "we'll":"we will", "you'll":"you will", "i've":"i have",
  "we've":"we have", "can't":"can not", "cannot":"can not", "won't":"will not",
  "don't":"do not", "doesn't":"does not", "didn't":"did not", "isn't":"is not",
  "aren't":"are not", "wouldn't":"would not", "couldn't":"could not", "wasn't":"was not",
  "i'd":"i would", "let's":"let us", "ok":"okay", "oclock":"o'clock",
  "sarah":"sara", "meena":"mina", "practise":"practice",
  "0":"zero", "1":"one", "2":"two", "3":"three", "4":"four", "5":"five",
  "6":"six", "7":"seven", "8":"eight", "9":"nine", "10":"ten", "11":"eleven", "12":"twelve",
}));
function words(s, expected = []) {
  // 음성 인식기가 대화의 가격, 시각, 철자를 기호나 숫자로 바꾼 경우도 허용한다.
  const normalized = String(s ?? '').slice(0,512).toLowerCase().replace(/[’‘]/g,"'")
    .replace(/\$(\d+)(?:\.00)?\b/g,'$1 dollars')
    .replace(/\b(\d+):00\b/g,"$1 o'clock")
    .replace(/\b(\d+):30\b/g,"half past $1")
    .replace(/\bs[,. -]+a[,. -]+m\b/g,"sam");
  const tokens = normalized.match(/\p{L}+(?:'\p{L}+)?|\d+/gu) || [];
  return tokens.flatMap(t => {
    if (expansions.has(t)) return expansions.get(t).split(' ');
    // "Mina’s going"의 ’s는 동사지만 "Mina’s hat"의 ’s는 소유격이다.
    // 제시문에 실제로 등장한 주어 + 동사 조합만 풀어 쓴다.
    const pair = t.match(/^([a-z]+)'(s|d|ll)$/);
    if (pair) {
      const subject = expansions.get(pair[1]) || pair[1];
      const verb = {s:'is', d:'would', ll:'will'}[pair[2]];
      if (expected.some((word,i)=>word===subject && expected[i+1]===verb)) return [subject,verb];
      return [subject+"'"+pair[2]];
    }
    // 일부 인식기는 인명 소유격의 아포스트로피를 생략한다.
    if (t.endsWith('s')) {
      const root = t.slice(0,-1);
      const possessive = (expansions.get(root) || root)+"'s";
      if (expected.includes(possessive)) return [possessive];
    }
    return [t];
  });
}

export function speechPower(target, heard) {
  const a = words(target), b = words(heard, a);
  if (!a.length || !b.length) return 0;
  if (a.join(' ') === b.join(' ')) return 2;
  // 짧은 말은 모두 일치해야 한다. 부정어를 잃거나 덧붙인 경우에는 다시 도전한다.
  const limit = Math.floor(a.length / 3);
  if (!limit || Math.abs(a.length-b.length)>limit || a.includes('not') !== b.includes('not')) return 0;
  // 단어 단위 편집 거리. 같은 단어만 여러 번 외치거나 순서를 뒤집으면 보상이 없다.
  const row = Array.from({length:b.length+1},(_,j)=>j);
  for (let i=1;i<=a.length;i++) {
    let prev = row[0];
    row[0] = i;
    for (let j=1;j<=b.length;j++) {
      const old = row[j];
      row[j] = Math.min(row[j-1]+1, old+1, prev+(a[i-1] === b[j-1] ? 0 : 1));
      prev = old;
    }
  }
  return row[b.length] <= limit ? 1 : 0;
}

// 제시문에 있는 낱말 번호만 반환한다. 인식한 문장은 화면이나 저장소에 남기지 않는다.
export function speechFocus(target, heard) {
  const a = words(target), b = words(heard, a);
  const parts = target.trim().split(/\s+/);
  const owners = parts.flatMap((s,i) => words(s).map(()=>i));
  if (owners.length !== a.length) return [];
  // 가장 긴 공통 부분 수열로 같은 낱말이 여러 번 나와도 위치를 구분한다.
  const dp = Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for(let i=a.length-1;i>=0;i--) for(let j=b.length-1;j>=0;j--)
    dp[i][j]=a[i]===b[j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
  const missed = new Set();
  for(let i=0,j=0;i<a.length;){
    if(a[i]===b[j]){i++;j++;}
    else if(j<b.length && dp[i][j+1]>dp[i+1][j])j++;
    else missed.add(owners[i++]);
  }
  return [...missed];
}

let serial = 0, pending = null;
export function canSpeak() {
  try { return globalThis.window?.LocalMic?.available() === true; }
  catch { return false; }
}

export function cancelListening() {
  pending?.('cancelled');
}

export function listen(englishText, onStart = () => {}, onFocus = null, onLoading = null) {
  cancelListening();
  if (!canSpeak() || !words(englishText).length) return Promise.resolve({status:'unavailable',power:0});
  const id = ++serial;
  return new Promise(resolve => {
    const mic = window.LocalMic;
    function finish(status, power = 0) {
      if (pending !== finish) return;
      pending = null;
      clearTimeout(timer);
      window.removeEventListener('localmic', receive);
      window.removeEventListener('pagehide', cancelListening);
      try { mic.cancel(id); } catch {}
      resolve({status, power});
    }
    function receive({detail}) {
      if (detail?.id !== id) return;
      switch(detail.status) {
        case 'loading': onLoading?.(); return;
        case 'ready':
          onStart();
          return;
        case 'result': {
          const power = speechPower(englishText, detail.text);
          if (onFocus && power < 2) onFocus(speechFocus(englishText, detail.text));
          finish(['miss','partial','match'][power], power);
          return;
        }
        case 'audio': case 'model': case 'cancelled': case 'unavailable': case 'denied': case 'miss': case 'timeout':
          finish(detail.status);
          return;
        default: finish('error');
      }
    }
    pending = finish;
    // 권한 선택 시간을 포함하는 웹 안전장치. 실제 듣기는 앱에서 14초 안에 종료한다.
    const timer = setTimeout(()=>finish('timeout'), 45000);
    window.addEventListener('localmic', receive);
    window.addEventListener('pagehide', cancelListening);
    try { mic.start(id); } catch { finish('error'); }
  });
}
