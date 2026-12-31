/* 초등 저학년 문제. 한 줄에 하나: 문제 | 정답 | 오답 | 오답 | 오답 | 풀이 | ko:문제 뜻 | say:듣기 글 | pic:그림
   "# 쓰임 유형" 줄 아래에 있는 문제는 그 쓰임(shot, chain2, chain3, var, pen, keeper)으로 나온다. */
export const K = `
# shot pic
Look! The ___ is sleeping. | cat | dog | bird | fish | 그림은 고양이(cat)예요. | ko:봐! ___가 자고 있어. | pic:e 🐱💤
Look! The ___ can swim. | fish | cow | lion | hen | 물고기(fish)가 헤엄쳐요. | ko:봐! ___는 헤엄칠 수 있어. | pic:e 🐟🌊
My ___ says “Woof!” | dog | duck | cat | cow | 멍멍(Woof) 하는 것은 개(dog). | ko:내 ___는 멍멍 해요. | pic:e 🐶
The ___ is in the tree. | bird | horse | fish | pig | 나무에 있는 것은 새(bird). | ko:___가 나무에 있어요. | pic:e 🌳🐦
This ___ gives us milk. | cow | hen | bee | frog | 우유를 주는 동물은 소(cow). | ko:이 ___는 우리에게 우유를 줘요. | pic:e 🐮🥛
A ___ has a very long nose. | elephant | monkey | rabbit | tiger | 코가 아주 긴 동물은 코끼리(elephant). | ko:___는 코가 아주 길어요. | pic:e 🐘
The ___ likes bananas. | monkey | lion | snake | penguin | 그림은 원숭이(monkey)예요. | ko:___는 바나나를 좋아해요. | pic:e 🐵🍌
I eat a red ___. | apple | banana | carrot | lemon | 빨간 과일, 사과(apple). | ko:나는 빨간 ___를 먹어요. | pic:e 🍎
I like yellow ___. | bananas | apples | grapes | tomatoes | 노란 과일, 바나나(bananas). | ko:나는 노란 ___를 좋아해요. | pic:e 🍌
Look at the sky. It is ___. | sunny | rainy | snowy | windy | 해가 떴으니 sunny. | ko:하늘을 봐. 날씨가 ___. | pic:e ☀️
Take an umbrella. It is ___. | rainy | sunny | hot | dry | 비가 오면 rainy. | ko:우산을 가져가. 날씨가 ___. | pic:e 🌧️☔
Let's make a snowman. It is ___. | snowy | sunny | rainy | hot | 눈이 오면 snowy. | ko:눈사람을 만들자. ___. | pic:e ⛄❄️
He is ___. He has a big smile. | happy | sad | angry | tired | 활짝 웃으니 happy(행복한). | ko:그는 ___. 활짝 웃고 있어요. | pic:e 😄
She is crying. She is ___. | sad | happy | full | fast | 울고 있으니 sad(슬픈). | ko:그녀는 울고 있어요. ___. | pic:e 😢
I go to school by ___. | bus | bike | train | plane | 그림은 버스(bus)예요. | ko:나는 ___로 학교에 가요. | pic:e 🚌🏫
We fly in a ___. | plane | car | ship | bus | 하늘을 나는 것은 비행기(plane). | ko:우리는 ___를 타고 날아요. | pic:e ✈️☁️
I read a ___ every night. | book | ball | bed | box | 읽는 것은 책(book). | ko:나는 매일 밤 ___을 읽어요. | pic:e 📖🌙
What time is it? Look at the clock. | three o'clock | two o'clock | twelve o'clock | five o'clock | 짧은 바늘이 3에 있으니 three o'clock. | ko:몇 시인가요? 시계를 보세요. | pic:clock 3 0
Look at the clock. It is time for lunch! What time is it? | twelve o'clock | six o'clock | one o'clock | eleven o'clock | 두 바늘이 모두 12에 있어요. | ko:점심시간이에요! 몇 시인가요? | pic:clock 12 0
The clock says ___ o'clock. | seven | eight | six | nine | 짧은 바늘이 7에 있어요. | ko:시계가 ___시를 가리켜요. | pic:clock 7 0
How many balls do you see? | four | three | five | six | 하나, 둘, 셋, 넷. four! | ko:공이 몇 개 보이나요? | pic:balls 4
Count the soccer balls. | six | five | seven | four | 세어 보면 여섯 개(six). | ko:축구공을 세어 보세요. | pic:balls 6
There are ___ balls on the grass. | three | two | four | five | 공이 세 개(three) 있어요. | ko:잔디 위에 공이 ___ 개 있어요. | pic:balls 3
Can you count? I have ___ balls. | seven | eight | six | nine | 공이 일곱 개(seven) 있어요. | ko:셀 수 있나요? 나는 공이 ___ 개 있어요. | pic:balls 7
What color is this shirt? | blue | red | green | yellow | 파란색은 blue. | ko:이 셔츠는 무슨 색인가요? | pic:shirt blue 5
Look at my new shirt. It is ___. | green | blue | red | white | 초록색은 green. | ko:내 새 셔츠를 봐. ___이야. | pic:shirt green 8
What number is on the shirt? | nine | six | eight | ten | 등번호는 9, nine이에요. | ko:셔츠에 몇 번이 있나요? | pic:shirt red 9
This player is number ___. | eleven | one | twelve | seven | 11은 eleven. | ko:이 선수는 ___번이에요. | pic:shirt yellow 11
The team has ___ shirts. | red | blue | black | green | 빨간색은 red. | ko:그 팀 셔츠는 ___이에요. | pic:shirt red 7
The ball is ___ the box. | in | on | under | behind | 상자 안에 있으니 in. | ko:공이 상자 ___ 있어요. | pic:pos in
Look! The ball is ___ the box. | on | in | under | behind | 상자 위에 있으니 on. | ko:봐! 공이 상자 ___ 있어요. | pic:pos on
Where is the ball? It is ___ the table. | under | on | in | behind | 탁자 아래에 있으니 under. | ko:공이 어디 있나요? 탁자 ___ 있어요. | pic:pos under
The ball is ___ the two boxes. | between | under | in | on | 두 상자 사이는 between. | ko:공이 두 상자 ___ 있어요. | pic:pos between
The score is 2 to 0. The red team is ___. | winning | losing | sleeping | eating | 2 대 0으로 앞서니 이기는 중(winning). | ko:점수는 2 대 0. 빨간 팀이 ___ 있어요. | pic:score 2 0
Red has one goal. Blue has ___ goals. | four | one | three | five | 파란 팀 점수는 4, four. | ko:빨간 팀은 1골, 파란 팀은 ___골. | pic:score 1 4
We wear these on our feet. They are ___. | shoes | hats | gloves | bags | 발에 신는 것은 신발(shoes). | ko:발에 신어요. ___이에요. | pic:e 👟
I wear a ___ on my head. | cap | sock | shoe | belt | 머리에 쓰는 것은 모자(cap). | ko:나는 머리에 ___를 써요. | pic:e 🧢
She likes ice ___. | cream | cake | bread | milk | 아이스크림은 ice cream. | ko:그녀는 아이스___을 좋아해요. | pic:e 🍦
It is night. I see the ___. | moon | sun | rainbow | bus | 밤에 보이는 것은 달(moon). | ko:밤이에요. ___이 보여요. | pic:e 🌙⭐
Happy birthday! This is a birthday ___. | cake | egg | cup | desk | 생일 케이크는 birthday cake. | ko:생일 축하해! 생일 ___야. | pic:e 🎂
I drink ___ in the morning. | milk | water | tea | juice | 그림은 우유(milk)예요. | ko:나는 아침에 ___를 마셔요. | pic:e 🥛
The rabbit eats a ___. | carrot | banana | fish | pizza | 그림은 당근(carrot)이에요. | ko:토끼가 ___을 먹어요. | pic:e 🐰🥕
# shot phonics
This pet says “Meow.” It is a ___. | cat | cap | cut | cot | c-a-t, cat이에요. | ko:야옹 하는 동물, ___예요. | pic:e 🐱
It is pink and says “Oink.” It is a ___. | pig | pin | big | peg | p-i-g, pig예요. | ko:꿀꿀 하는 분홍 동물, ___예요. | pic:e 🐷
It is hot and yellow. It is the ___. | sun | son | sit | run | s-u-n, sun(해)이에요. | ko:뜨겁고 노란 것, ___예요. | pic:e ☀️
I sleep in my ___. | bed | bad | bid | red | b-e-d, bed(침대)예요. | ko:나는 ___에서 자요. | pic:e 🛏️
Put the toy in the ___. | box | fox | bus | mix | b-o-x, box(상자)예요. | ko:장난감을 ___에 넣어요. | pic:e 📦
Look! It is a red ___. | fox | box | fix | six | f-o-x, fox(여우)예요. | ko:봐! 빨간 ___예요. | pic:e 🦊
I write with a ___. | pen | pan | pin | ten | p-e-n, pen이에요. | ko:나는 ___으로 써요. | pic:e 🖊️
Quack, quack! It is a ___. | duck | dock | deck | luck | d-u-ck, duck(오리)이에요. | ko:꽥꽥! ___예요. | pic:e 🦆
The ___ is on the sea. | ship | sheep | chip | shop | sh-i-p, ship(배)이에요. | ko:바다 위에 ___가 있어요. | pic:e 🚢🌊
The ___ says “Baa.” | sheep | ship | sleep | cheap | sh-ee-p, sheep(양)이에요. | ko:___이 매애 하고 울어요. | pic:e 🐑
A ___ can jump. It is green. | frog | flag | fog | from | f-r-o-g, frog(개구리)예요. | ko:___는 뛸 수 있어요. 초록색이에요. | pic:e 🐸
Which word starts with the “b” sound? | ball | doll | pen | goal | ball은 b 소리로 시작해요. | ko:“b” 소리로 시작하는 낱말은?
Which word starts with the “s” sound? | sock | clock | rock | lock | sock은 s 소리로 시작해요. | ko:“s” 소리로 시작하는 낱말은?
Which word starts with the “m” sound? | milk | nose | silk | neck | milk는 m 소리로 시작해요. | ko:“m” 소리로 시작하는 낱말은?
Which word starts with the “t” sound? | tiger | lion | duck | puppy | tiger는 t 소리로 시작해요. | ko:“t” 소리로 시작하는 낱말은?
Which word starts with the “sh” sound? | shoe | zoo | two | blue | shoe는 sh 소리로 시작해요. | ko:“sh” 소리로 시작하는 낱말은?
Which word starts with the “ch” sound? | chair | hair | share | pear | chair는 ch 소리로 시작해요. | ko:“ch” 소리로 시작하는 낱말은?
Which word ends with the “t” sound? | foot | food | book | room | foot은 t 소리로 끝나요. | ko:“t” 소리로 끝나는 낱말은?
Which word ends with the “n” sound? | ten | tell | team | bed | ten은 n 소리로 끝나요. | ko:“n” 소리로 끝나는 낱말은?
Which word sounds like “cat” at the end? | hat | cup | car | ham | cat과 hat은 끝소리가 같아요. | ko:끝소리가 “cat”과 같은 낱말은?
Which word sounds like “ball” at the end? | tall | tell | bell | bull | ball과 tall은 끝소리가 같아요. | ko:끝소리가 “ball”과 같은 낱말은?
Which word sounds like “run” at the end? | fun | pin | ran | rug | run과 fun은 끝소리가 같아요. | ko:끝소리가 “run”과 같은 낱말은?
Which word sounds like “kick” at the end? | pick | king | cook | pack | kick과 pick은 끝소리가 같아요. | ko:끝소리가 “kick”과 같은 낱말은?
Which word sounds like “red” at the end? | bed | rod | leg | rid | red와 bed는 끝소리가 같아요. | ko:끝소리가 “red”와 같은 낱말은?
# shot blank
I ___ a student. | am | is | are | be | I에는 am을 써요. | ko:나는 학생이에요.
You ___ my friend. | are | am | is | be | You에는 are를 써요. | ko:너는 내 친구야.
This ___ my ball. | is | are | am | be | 공 하나니까 is. | ko:이것은 내 공이에요.
I have two ___. | balls | ball | a ball | a balls | 둘이면 -s를 붙여 balls. | ko:나는 공이 두 개 있어요.
I ___ soccer. It is fun. | like | likes | liking | am like | I에는 like 그대로 써요. | ko:나는 축구를 좋아해요. 재미있어요.
I can ___ fast. | run | runs | running | to run | can 뒤에는 run 그대로. | ko:나는 빨리 달릴 수 있어요.
My name ___ Mina. | is | am | are | be | My name 뒤에는 is. | ko:내 이름은 미나예요.
This is ___ apple. | an | a | two | am | apple은 모음 소리로 시작해서 an. | ko:이것은 사과 하나예요.
Open the ___, please. | door | tree | spoon | cloud | 여는 것은 문(door). | ko:___을 열어 주세요.
I see with my ___. | eyes | ears | hands | feet | 보는 것은 눈(eyes). | ko:나는 ___으로 봐요.
I hear with my ___. | ears | eyes | legs | arms | 듣는 것은 귀(ears). | ko:나는 ___로 들어요.
One, two, three, ___! | four | five | six | ten | 셋 다음은 넷(four). | ko:하나, 둘, 셋, ___!
Ten, nine, eight, ___! | seven | six | five | nine | 거꾸로 세면 여덟 다음은 일곱(seven). | ko:열, 아홉, 여덟, ___!
The opposite of “up” is ___. | down | in | big | left | 위(up)의 반대는 아래(down). | ko:up(위)의 반대말은?
The opposite of “fast” is ___. | slow | tall | new | hot | 빠른(fast)의 반대는 느린(slow). | ko:fast(빠른)의 반대말은?
The opposite of “left” is ___. | right | down | back | near | 왼쪽(left)의 반대는 오른쪽(right). | ko:left(왼쪽)의 반대말은?
My father is a man. My mother is a ___. | woman | boy | king | baby | 어머니는 여자(woman). | ko:아버지는 남자, 어머니는 ___예요.
I am hungry. I want some ___. | food | shoes | paper | music | 배고프면 음식(food). | ko:나는 배고파요. ___이 필요해요.
It is cold. Put on your ___. | coat | book | plate | chair | 추우면 외투(coat)를 입어요. | ko:추워요. ___를 입어요.
# shot talk
“How are you?” “I'm ___.” | good | six | Tom | here | 기분을 물었으니 I'm good. | ko:“어떻게 지내?” “___.”
“How old are you?” “I'm ___.” | eight | fine | happy | tall | 나이를 물었으니 숫자로 답해요. | ko:“몇 살이니?” “___이야.”
“What's your name?” “I'm ___.” | Jenny | Monday | Pizza | Korea | 이름을 물었으니 이름으로 답해요. | ko:“이름이 뭐니?” “나는 ___.”
“Thank you!” “___” | You're welcome. | I'm sorry. | Good night. | Nice to meet you. | 고맙다는 말에는 You're welcome. | ko:“고마워!” “___”
“Do you like soccer?” “Yes, I ___.” | do | am | is | can | Do로 물으면 do로 답해요. | ko:“축구 좋아하니?” “응.”
“Can you swim?” “No, I ___.” | can't | don't | isn't | am not | Can으로 물으면 can't로 답해요. | ko:“수영할 수 있니?” “아니.”
“What color do you like?” “I like ___.” | blue | pizza | dogs | soccer | 색을 물었으니 blue. | ko:“무슨 색을 좋아하니?” “___을 좋아해.”
“Let's play soccer!” “___” | Sounds good! | It is a cat. | I am seven. | You're welcome. | 같이 하자는 말에 좋아! | ko:“축구하자!” “___”
“Where is my ball?” “It's ___.” | under the bed | three o'clock | very happy | my sister | 어디인지 물었으니 장소로 답해요. | ko:“내 공 어디 있지?” “___ 있어.”
“Good night, Mom.” “___, Leo.” | Good night | Good morning | Excuse me | Hello | 잘 자라는 인사에는 Good night. | ko:“안녕히 주무세요, 엄마.” “___, 레오.”
“Is it a dog?” “No, it ___.” | isn't | doesn't | can't | don't | Is로 물으면 isn't로 답해요. | ko:“그것은 개니?” “아니.”
# shot listen
Listen. What does Ben want? | some water | some milk | a ball | a hat | water(물)라고 했어요. | ko:벤은 무엇을 원하나요? | say:I am Ben. I want some water, please.
Listen. What color is the bag? | yellow | blue | green | red | a yellow bag이라고 했어요. | ko:가방은 무슨 색인가요? | say:Look at my new bag. It is a yellow bag.
Listen. How many cats are there? | two | one | three | ten | two cats라고 했어요. | ko:고양이가 몇 마리인가요? | say:I see two cats and one dog.
Listen. What is on the bed? | a pan | a pen | a pin | a pig | pan(프라이팬)이 침대 위에! | ko:침대 위에 무엇이 있나요? | say:Oh, no! There is a pan on the bed!
Listen. What does Mom say? | Wash your hands. | Close the door. | Open your book. | Go to bed. | Wash your hands는 손을 씻으라는 말. | ko:엄마가 뭐라고 하나요? | say:Dinner is ready! Wash your hands, please.
Listen. How old is Sara? | nine | five | ten | eight | I am nine이라고 했어요. | ko:사라는 몇 살인가요? | say:Hi! My name is Sara. I am nine years old.
Listen. What day is the game? | Friday | Sunday | Monday | Tuesday | on Friday라고 했어요. | ko:경기는 무슨 요일인가요? | say:We have a big game on Friday!
Listen. What animal does Tim have? | a rabbit | a dog | a fish | a bird | a white rabbit이라고 했어요. | ko:팀은 어떤 동물을 기르나요? | say:Tim has a white rabbit. It can jump!
Listen. What is the player's number? | Number thirteen | Number three | Number thirty | Number ten | thirteen은 13이에요. | ko:선수의 등번호는? | say:Look at that player! She is number thirteen!
# shot order
Make a sentence: soccer / I / like | I like soccer. | I soccer like. | Like I soccer. | Soccer like I. | 영어는 누가 + 한다 + 무엇을 순서예요. | ko:나는 축구를 좋아해요.
Make a sentence: is / ball / this / a | This is a ball. | This a is ball. | Is a this ball. | This is ball a. | This is a + 물건 이름. | ko:이것은 공이에요.
Make a sentence: run / can / I | I can run. | I run can. | Can run I. | Run I can. | I can + 하는 일. | ko:나는 달릴 수 있어요.
Make a question: you / are / happy | Are you happy? | You happy are? | Happy are you? | Are happy you? | 물을 때는 Are를 맨 앞에. | ko:너는 행복하니?
Make a sentence: big / a / dog / it is | It is a big dog. | It is big a dog. | It is dog a big. | It is a dog big. | a + 큰(big) + 개(dog) 순서예요. | ko:그것은 큰 개예요.
Make a sentence: have / I / a cat | I have a cat. | I a cat have. | Have a cat I. | A cat I have. | 누가 + 가지다 + 무엇을. | ko:나는 고양이가 있어요.
# shot read
Tom has a red ball. Amy has a blue ball. What color is Amy's ball? | blue | red | green | white | Amy has a blue ball이라고 했어요. | ko:에이미의 공은 무슨 색인가요?
I have a dog. His name is Max. Who is Max? | my dog | my cat | my dad | my friend | 개 이름이 Max예요. | ko:맥스는 누구인가요?
Leo is six. Mia is eight. Who is eight? | Mia | Leo | Max | Tom | Mia is eight라고 했어요. | ko:누가 여덟 살인가요?
The cat is on the bed. The dog is under the bed. Where is the dog? | under the bed | on the bed | in the box | on the chair | 개는 침대 아래(under the bed)에 있어요. | ko:개는 어디에 있나요?
I get up at seven. I go to school at eight. When do I get up? | at seven | at eight | at six | at nine | I get up at seven이라고 했어요. | ko:나는 언제 일어나나요?
Sam likes apples. He does not like bananas. What does Sam like? | apples | bananas | grapes | carrots | Sam likes apples라고 했어요. | ko:샘은 무엇을 좋아하나요?
Jane can swim, but she can't ski. What can Jane do? | swim | ski | cook | fly | Jane can swim이라고 했어요. | ko:제인은 무엇을 할 수 있나요?
# shot soccer
A goalkeeper wears ___ on the hands. | gloves | shoes | socks | hats | 손에 끼는 것은 장갑(gloves). | ko:골키퍼는 손에 ___을 껴요. | pic:e 🧤
We play soccer with a ___. | ball | bat | book | bed | 축구는 공(ball)으로 해요. | ko:우리는 ___으로 축구해요. | pic:e ⚽
Kick the ball into the ___! | goal | bag | cup | hat | 공은 골대(goal)로! | ko:공을 ___ 안으로 차! | pic:goal
The grass is ___. | green | red | purple | pink | 잔디는 초록색(green). | ko:잔디는 ___이에요. | pic:e 🌱
Your friend scores a goal. What do you say? | Great job! | I'm sorry. | Good night. | Excuse me. | 잘했다고 칭찬하는 말, Great job! | ko:친구가 골을 넣었어요. 뭐라고 할까요?
You want the ball. What do you say? | Pass to me! | Sit down! | Go home! | Good bye! | 나에게 패스해! Pass to me! | ko:공을 받고 싶어요. 뭐라고 할까요?
The coach says, “Run!” What do you do? | I go fast. | I sit down. | I eat lunch. | I go to bed. | Run은 달리라는 말이에요. | ko:감독님이 “Run!”이라고 해요. 어떻게 할까요?
The coach says, “Stop!” What do you do? | I don't move. | I run fast. | I kick hard. | I jump high. | Stop은 멈추라는 말이에요. | ko:감독님이 “Stop!”이라고 해요. 어떻게 할까요?
It's your turn. You ___ first! | kick | kicks | kicking | to kick | You에는 kick 그대로. | ko:네 차례야. 네가 먼저 차!
Soccer players run on the ___. | field | bed | table | sea | 축구 경기장은 field. | ko:축구 선수는 ___에서 뛰어요.
# chain2 blank
She ___ my sister. | is | am | are | be | She에는 is. | ko:그녀는 내 여동생이에요.
We ___ a team! | are | is | am | be | We에는 are. | ko:우리는 한 팀이에요!
He ___ fast. | runs | run | running | to run | He에는 -s를 붙여 runs. | ko:그는 빨리 달려요.
They ___ happy. | are | is | am | be | They에는 are. | ko:그들은 행복해요.
I have three ___. | dogs | dog | a dog | dog's | 셋이니까 -s를 붙여 dogs. | ko:나는 개가 세 마리 있어요.
Don't ___! | stop | stops | stopping | to stop | Don't 뒤에는 stop 그대로. | ko:멈추지 마!
“Is she tall?” “Yes, she ___.” | is | does | can | are | Is로 물으면 is로 답해요. | ko:“그녀는 키가 크니?” “응.”
Look at ___! He is fast. | him | he | his | her | 그를 보라고 할 때는 him. | ko:그를 봐! 빨라.
This is ___ ball. I like it. | my | me | I | mine | “나의 공”은 my ball. | ko:이것은 나의 공이에요. 마음에 들어요.
Do you ___ a ball? | have | has | having | are | Do you 뒤에는 have 그대로. | ko:너는 공이 있니?
# chain2 pic
Three and two is ___. | five | six | four | seven | 3 더하기 2는 5, five. | ko:3 더하기 2는? | pic:balls 5
I see ___ stars! | three | two | four | five | 별이 세 개(three). | ko:별이 ___ 개 보여요! | pic:e ⭐⭐⭐
Hurry! It's ___ o'clock. | nine | three | ten | eight | 짧은 바늘이 9에 있어요. | ko:서둘러! ___시야. | pic:clock 9 0
It is a hot day. Drink some ___! | water | bread | rice | soap | 마시는 것은 물(water). | ko:더운 날이에요. ___을 마셔요! | pic:e ☀️💧
The ___ is the king of animals. | lion | mouse | duck | sheep | 동물의 왕은 사자(lion). | ko:동물의 왕은 ___예요. | pic:e 🦁👑
Red and yellow make ___. | orange | blue | black | green | 빨강과 노랑을 섞으면 주황(orange). | ko:빨강과 노랑을 섞으면 ___. | pic:e 🔴🟡
# chain2 phonics
Which one is a color? | red | bed | leg | run | 색 이름은 red(빨강). | ko:색 이름은 어느 것인가요?
Which one is a number? | ten | hen | pen | men | 수는 ten(10). | ko:수는 어느 것인가요?
Which one is an animal? | goat | coat | boat | road | 동물은 goat(염소). | ko:동물은 어느 것인가요?
Which one can you eat? | rice | race | dice | face | 먹는 것은 rice(밥). | ko:먹을 수 있는 것은?
Which word sounds like “goal” at the end? | hole | call | good | girl | goal과 hole은 끝소리가 같아요. | ko:끝소리가 “goal”과 같은 낱말은?
Which word sounds like “win” at the end? | pin | wing | one | men | win과 pin은 끝소리가 같아요. | ko:끝소리가 “win”과 같은 낱말은?
# chain2 talk
“Are you ready?” “Yes, I ___!” | am | do | can | are | Are you로 물으면 I am. | ko:“준비됐니?” “응!”
“What is it?” “It's a ___.” | ball | red | big | fast | a 뒤에는 물건 이름. | ko:“그게 뭐야?” “___이야.” | pic:e ⚽
“Who is she?” “She is my ___.” | mom | ball | house | happy | 누구인지 물었으니 사람으로 답해요. | ko:“그녀는 누구니?” “내 ___야.”
“See you!” “___!” | Bye | Yes | Please | Sorry | 헤어질 때 인사는 Bye! | ko:“또 봐!” “___!”
# chain2 soccer
Use your ___ to kick. | foot | ear | nose | hair | 차는 것은 발(foot). | ko:찰 때는 ___을 써요.
One goal and one goal. We have ___ goals! | two | one | three | four | 1 더하기 1은 2, two. | ko:한 골, 또 한 골. 우리는 ___골!
We lost the ball. Let's get it ___! | back | under | happy | between | 되찾다는 get back. | ko:공을 뺏겼어. ___ 찾아오자!
The game is over. We ___! | won | win's | winning | to win | 이겼다는 won. | ko:경기 끝. 우리가 이겼다!
# chain3 blank
He ___ a new ball. | has | have | having | is have | He에는 has. | ko:그는 새 공이 있어요.
She can ___ high. | jump | jumps | jumping | jumped | can 뒤에는 jump 그대로. | ko:그녀는 높이 뛸 수 있어요.
There ___ two goals. | are | is | am | be | 둘이니까 are. | ko:골대가 두 개 있어요.
I am ___ now. | running | run | runs | ran | 지금 하는 중이면 am running. | ko:나는 지금 달리고 있어요.
We play ___ Sunday. | on | in | at | of | 요일 앞에는 on. | ko:우리는 일요일에 경기해요.
He ___ like rain. | doesn't | don't | isn't | aren't | He에는 doesn't. | ko:그는 비를 안 좋아해요.
These are my ___. | shoes | shoe | a shoe | shoe's | These는 여러 개라서 shoes. | ko:이것들은 내 신발이에요.
Give ___ the ball. | me | I | my | mine | “나에게”는 me. | ko:나에게 공을 줘.
Is he ___ friend? | your | you | yours | you're | “너의 친구”는 your friend. | ko:그는 너의 친구니?
We ___ play now. | can | are | is | has | 할 수 있다는 can. | ko:우리는 이제 놀 수 있어요.
Two ___ are in the zoo. | monkeys | monkey | a monkey | monkey's | 둘이니까 monkeys. | ko:원숭이 두 마리가 동물원에 있어요.
# chain3 pic
It is ___ thirty. | six | seven | five | three | 짧은 바늘이 6을 지났고 긴 바늘은 6에. 6시 30분! | ko:지금은 ___시 30분이에요. | pic:clock 6 30
Look! It is one ___. | thirty | twenty | fifteen | ten | 긴 바늘이 6에 있으면 30분(thirty). | ko:봐! 1시 ___분이야. | pic:clock 1 30
One ball is out. Now I have ___ balls. | seven | eight | nine | six | 8개에서 하나가 나가면 7개. | ko:공 하나가 나갔어요. 이제 ___ 개예요. | pic:balls 8
A horse is big. A mouse is ___. | small | tall | long | huge | big(큰)의 반대는 small(작은). | ko:말은 커요. 쥐는 ___. | pic:e 🐴🐭
Blue scores one more goal. The score is two to ___. | two | one | three | four | 1골에서 하나 더, 2 대 2가 돼요. | ko:파란 팀이 한 골 더! 점수는 2 대 ___. | pic:score 2 1
# chain3 phonics
Which word sounds like “shoot” at the end? | boot | shop | foot | shut | shoot와 boot는 끝소리가 같아요. | ko:끝소리가 “shoot”와 같은 낱말은?
Which word sounds like “pass” at the end? | grass | please | page | nose | pass와 grass는 끝소리가 같아요. | ko:끝소리가 “pass”와 같은 낱말은?
Which word sounds like “play” at the end? | day | plan | key | toy | play와 day는 끝소리가 같아요. | ko:끝소리가 “play”와 같은 낱말은?
Which two words sound the same? | see, sea | sit, seat | son, sing | ship, sheep | see와 sea는 소리가 똑같아요. | ko:소리가 똑같은 두 낱말은?
Which word has a silent “k”? | knee | kick | king | milk | knee의 k는 소리가 나지 않아요. | ko:“k” 소리가 안 나는 낱말은?
# chain3 talk
“Whose ball is this?” “It's ___.” | mine | me | my | I | 나의 것은 mine. | ko:“누구 공이니?” “내 거야.”
“How many?” “___!” | Two | Blue | Tall | Here | 몇 개인지 물었으니 수로 답해요. | ko:“몇 개야?” “___!”
“When do we play?” “___ three.” | At | On | In | To | 시각 앞에는 At. | ko:“언제 경기해?” “3시에.”
“I'm sorry.” “___” | That's okay. | You're welcome. | Good luck. | Thank you. | 미안하다는 말에는 That's okay. | ko:“미안해.” “___”
# chain3 soccer
Goal! Jump for ___! | joy | toy | sad | cry | jump for joy는 기뻐서 뛰다. | ko:골! ___서 뛰어요!
Don't use your ___ in soccer! | hands | feet | head | legs | 축구에서 손(hands)은 안 돼요. | ko:축구에서 ___을 쓰지 마요!
A team has one goalkeeper. Two teams have ___. | two | one | three | four | 한 팀에 한 명씩, 모두 두 명(two). | ko:한 팀에 골키퍼가 한 명. 두 팀이면 ___ 명.
Shoot! Hit it ___! | hard | hands | heavy | head | 세게는 hard. | ko:슛! ___ 차!
# var soccer
You bump into a player. Say sorry! | I'm sorry. | You're welcome. | I'm hungry. | Good morning. | 미안하다고 할 때는 I'm sorry. | ko:다른 선수와 부딪쳤어요. 사과하세요!
A player falls down. You ask, “Are you ___?” | okay | sorry | hungry | seven | 괜찮니? Are you okay? | ko:선수가 넘어졌어요. “너 ___?”
You say sorry. The player smiles and says, “___” | That's okay. | Happy birthday. | I'm eight. | Good night. | 괜찮다는 말은 That's okay. | ko:사과했더니 선수가 웃으며 말해요.
You didn't push. You say, “I didn't ___!” | push | pushes | pushed | pushing | didn't 뒤에는 push 그대로. | ko:밀지 않았어요. “나는 안 밀었어요!”
You didn't touch the ball with your hand. What do you say? | No handball! | No basketball! | No volleyball! | No snowball! | 손에 맞은 반칙은 handball. 아니라고 할 때 No handball! | ko:공이 손에 안 맞았어요. 뭐라고 할까요?
The referee blows the whistle. What do you do? | Stop playing. | Run faster. | Go to sleep. | Eat a snack. | 호루라기가 울리면 멈춰요. | ko:심판이 호루라기를 불어요. 어떻게 할까요?
A player is on the ground. You want to help. What do you say? | Take my hand. | Go away. | Look at me. | Pass the ball. | 내 손을 잡아, Take my hand. | ko:선수가 넘어져 있어요. 돕고 싶어요.
What color is this card? | yellow | red | blue | green | 옐로카드는 노란색(yellow). | ko:이 카드는 무슨 색인가요? | pic:card yellow
This card means “Go out.” What color is it? | red | yellow | green | blue | 퇴장 카드는 빨간색(red). | ko:나가라는 카드예요. 무슨 색인가요? | pic:card red
Who blows the whistle in a game? | the referee | the goalkeeper | the fan | the ball | 경기에서 호루라기는 심판(referee)이 불어요. | ko:경기에서 누가 호루라기를 부나요?
# var blank
Be nice. Don't ___ your friend. | push | help | thank | like | 하면 안 되는 일은 밀기(push). | ko:착하게 해요. 친구를 ___ 마요.
Play ___. Follow the rules. | fair | hair | bear | pair | 정정당당하게는 play fair. | ko:___ 경기해요. 규칙을 지켜요.
Say “___” when you are wrong. | Sorry | Hooray | Hello | Cheers | 잘못했을 때는 Sorry. | ko:잘못했을 때는 “___”라고 해요.
I kicked the ball, ___ his leg. | not | no | don't | isn't | “다리가 아니라”는 not. | ko:나는 공을 찼어요, 그의 다리가 아니라.
Please ___ to me, referee. | listen | listens | listening | listened | 부탁할 때는 listen 그대로. | ko:심판님, 제 말을 들어 주세요.
It ___ my fault. I'm sorry. | was | were | are | am | It에는 was를 써요. | ko:제 잘못이었어요. 죄송해요.
I ___ the ball first. | got | get's | getting | to get | “잡았다”는 got. | ko:제가 공을 먼저 잡았어요.
We are all ___. Let's shake hands. | friends | friend | a friend | friend's | 여럿이니까 friends. | ko:우리는 모두 친구예요. 악수해요.
He can play again. He is ___. | fine | sick | hurt | late | 다시 뛸 수 있으니 괜찮아요(fine). | ko:그는 다시 뛸 수 있어요. ___.
Wait! Look ___ the video, please. | at | in | on | of | “~을 보다”는 look at. | ko:잠깐만요! 영상을 봐 주세요.
# var listen
Listen. What does the referee say? | Play on! | Red card! | Free kick! | Half time! | Play on은 계속하라는 말. | ko:심판이 뭐라고 하나요? | say:No foul! Play on!
Listen. How does the player feel? | sorry | hungry | sleepy | cold | I am so sorry라고 했어요. | ko:선수의 마음은 어떤가요? | say:Oh no. I am so sorry. Are you okay?
Listen. What did the player touch? | the ball | the leg | the shirt | the goal | I touched the ball이라고 했어요. | ko:선수는 무엇을 건드렸나요? | say:I touched the ball! I didn't touch his leg!
Listen. What color is the card? | yellow | red | green | black | a yellow card라고 했어요. | ko:카드는 무슨 색인가요? | say:Be careful, number four. This is a yellow card.
Listen. What do they do? | shake hands | kick the ball | go home | sit down | Let's shake hands: 악수하자. | ko:두 사람은 무엇을 하나요? | say:Good game! Let's shake hands.
# var talk
“Are you hurt?” “No, I'm ___.” | okay | hurt | hurts | badly | 안 다쳤으니 I'm okay. | ko:“다쳤니?” “아니, 나는 ___.”
“Did you push him?” “No, I ___.” | didn't | don't | can't | isn't | Did로 물으면 didn't로 답해요. | ko:“그를 밀었니?” “아니요.”
“Did you see it?” “Yes, I ___.” | did | do | was | see | Did로 물으면 did로 답해요. | ko:“그걸 봤니?” “네.”
“Is it a foul?” “No, it ___.” | isn't | doesn't | don't | can't | Is로 물으면 isn't로 답해요. | ko:“파울인가요?” “아니야.”
“Let's be friends.” “___” | Yes, let's! | No, it isn't. | I'm ten. | It's red. | 좋아, 그러자! | ko:“친구하자.” “___”
# pen soccer
A penalty kick! Look at the ___. | goal | sky | phone | tree | 골대(goal)를 보고 차요. | ko:페널티 킥! ___를 봐요.
Only one ___ can stop the ball now. | goalkeeper | referee | coach | fan | 막는 선수는 골키퍼. | ko:이제 ___만 공을 막을 수 있어요. | pic:goal
Take a deep ___. You can do it! | breath | bread | break | brown | 숨을 깊게 쉬다, take a deep breath. | ko:___을 깊게 쉬어. 할 수 있어!
Ready, set, ___! | go | no | so | do | 준비, 땅! Ready, set, go! | ko:준비, 땅!
Don't be ___. We are with you! | afraid | brave | happy | strong | 겁내지 마, Don't be afraid. | ko:___ 마. 우리가 함께 있어!
Put the ball on the white ___. | spot | bench | card | cap | 페널티 지점은 하얀 점(spot). | ko:공을 하얀 ___에 놓아요.
The goalkeeper jumps left. Kick the ball to the ___! | right | light | night | kite | 왼쪽의 반대인 오른쪽(right)으로! | ko:골키퍼가 왼쪽으로 뛰어. ___으로 차!
You scored! Your team is so ___. | happy | sad | angry | sorry | 골을 넣으면 기뻐요(happy). | ko:골을 넣었어요! 팀은 아주 ___. | pic:e 😄🎉
# keeper listen
Listen. Which way is the ball going? | left | right | up | back | to the left라고 했어요. | ko:공이 어느 쪽으로 가나요? | say:Look out! The ball is going to the left!
Listen. Where do you jump? | right | left | back | nowhere | Jump right라고 했어요. | ko:어느 쪽으로 뛰나요? | say:Goalkeeper! Jump right! Jump right!
Listen. Is the ball high or low? | It is high. | It is low. | It is slow. | It is small. | high ball이라고 했어요. | ko:공이 높나요, 낮나요? | say:Watch out! It is a high ball!
Listen. How many players are coming? | two | three | one | five | Two players라고 했어요. | ko:몇 명이 오나요? | say:Two players are coming! Be ready!
Listen. Who has the ball? | number nine | number five | number one | number four | Number nine이라고 했어요. | ko:누가 공을 가지고 있나요? | say:Number nine has the ball! Watch him!
Listen. What does the goalkeeper do? | He catches the ball. | He kicks the ball. | He drops the ball. | He throws the ball. | He catches the ball이라고 했어요. | ko:골키퍼가 무엇을 하나요? | say:What a save! He catches the ball!
Listen. What must you do? | Stay in the middle. | Go to the left. | Go to the right. | Go home. | Stay in the middle: 가운데 있어. | ko:무엇을 해야 하나요? | say:Don't move! Stay in the middle!
Listen. How is the ball coming? | fast | slowly | on a bus | at night | It is so fast라고 했어요. | ko:공이 어떻게 오나요? | say:Here comes the ball! It is so fast!
# shot blank
I eat ___ in the morning. | breakfast | dinner | bedtime | night | 아침에 먹는 밥은 breakfast. | ko:나는 아침에 ___을 먹어요.
A week has seven ___. | days | day | years | hours | 일주일은 7일(days). | ko:일주일은 ___이에요.
After Monday comes ___. | Tuesday | Sunday | Friday | Saturday | 월요일 다음은 화요일(Tuesday). | ko:월요일 다음은 ___이에요.
My grandmother is my mom's ___. | mother | sister | son | father | 할머니는 엄마의 어머니(mother). | ko:외할머니는 엄마의 ___예요.
# shot soccer
Our team is the red team. We wear red ___. | shirts | grass | balls | goals | 입는 것은 셔츠(shirts). | ko:우리는 빨간 팀이에요. 빨간 ___를 입어요. | pic:shirt red 10
The game is over. We say, “Good ___!” | game | morning | bye bye | night | 경기가 끝나면 Good game!이라고 인사해요. | ko:경기가 끝났어요. “좋은 ___였어!”
You are thirsty after the game. What do you need? | water | a whistle | a goal | socks | 목마르면 물(water)이 필요해요. | ko:경기 뒤에 목이 말라요. 무엇이 필요한가요?
Eleven players are on my team. One is the goalkeeper. How many can't use hands? | ten | eleven | one | nine | 11명 중 골키퍼 1명을 빼면 10명. | ko:손을 쓸 수 없는 선수는 몇 명인가요?
# keeper blank
Use your ___ to catch the ball. | hands | feet | knees | ears | 골키퍼는 손(hands)으로 잡아요. | ko:___으로 공을 잡아요. | pic:e 🧤⚽
The ball is low. Get ___! | down | up | out of | on | 낮은 공이니 아래로(down). | ko:공이 낮아. 몸을 ___!
The ball is high. ___ up! | Jump | Sit | Lie | Sleep | 높은 공이니 뛰어요(Jump). | ko:공이 높아. ___!
Keep your ___ on the ball. | eyes | ears | socks | hair | 공에서 눈(eyes)을 떼지 마요. | ko:공에서 ___을 떼지 마요. | pic:e 👀⚽
Good save! You ___ the ball. | stopped | lost | forgot | ate | 막았으니 stopped. | ko:잘 막았어! 네가 공을 ___.
Not left! Go ___! | right | light | write | night | 왼쪽이 아니면 오른쪽(right). | ko:왼쪽 말고! ___으로 가!
`;
