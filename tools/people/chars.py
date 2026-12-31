# 선수 24명의 생김새. 실제 인물과 관계없이 숫자로 지어냈다
import random
BASE={'head/head-age':-.35,'eyes/eye-scale':.08,'eyes/eye-bag':-.4,'head/head-fat':.05,'neck/neck-scale-horiz':-.05,'mouth/mouth-scale-horiz':.12,'mouth/mouth-angles':.45,'eyebrows/eyebrows-trans':.45,'mouth/mouth-dimples':.3,'chin/chin-prominent':-.15,'nose/nose-scale-depth':-.12}
C='caucasian';A='asian';N='african'
def c(g,race,hair,skin,tint,hc,iris,brow,hgt,mus,wgt,seed,beard=0,bt=0,mods={},child=.10,name=''):
    r=random.Random(seed);m=dict(BASE)
    for k,s in {'nose/nose-hump':.25,'nose/nose-width2':.3,'nose/nose-scale-vert':.25,'nose/nose-point-width':.35,'nose/nose-curve':.3,'mouth/mouth-scale-horiz':.3,'mouth/mouth-lowerlip-height':.35,'mouth/mouth-upperlip-height':.35,'chin/chin-width':.45,'chin/chin-height':.3,'chin/chin-prominent':.3,'chin/chin-bones':.35,'cheek/cheek-volume':.35,'cheek/cheek-bones':.35,'eyes/eye-trans':.25,'eyes/eye-corner1':.35,'eyes/eye-corner2':.3,'eyes/eye-height2':.2,'forehead/forehead-scale-vert':.3,'ears/ear-scale':.3,'ears/ear-wing':.25,'eyebrows/eyebrows-angle':.35,'eyebrows/eyebrows-trans':.3,'head/head-scale-horiz':.2,'head/head-scale-vert':.2,'jaw':0}.items():
        if s:m[k]=m.get(k,0)+max(-1,min(1,r.gauss(0,s)))
    if g=='female':
        for k,v in {'eyes/eye-scale':-.42,'eyes/eye-height2':-.45,'eyes/eye-height1':-.3,'eyes/eye-height3':-.3}.items():m[k]=m.get(k,0)*.4+v
    m.update(mods)
    return dict(h=dict(g=g,race=race,child=child,muscle=mus,weight=wgt,height=.5,prop=.75),mods=m,hair=hair,skin=skin,tint=tint,hc=hc,iris=iris,brow=brow,hgt=hgt,beard=beard,bt=bt)
M,F='male','female'
CHARS={
 'bruno': c(M,{N:.8,C:.2},'Z','mn',(1.12,1.08,1.05),'#120e0c','#3a1d10',0,1.05,.74,.52,1,.35,0),
 'arthur':c(M,{C:1},'D','mc',(1,1,1),'#5a4030','#5d7f8c',7,1.02,.70,.45,2,.0,1),
 'robin': c(M,{C:.6,A:.4},'A','mb',(1.12,1.08,1.04),'#1b1412','#4a2a18',1,.99,.62,.40,3,.15,2),
 'leo':   c(M,{C:1},'B','mc',(.98,.95,.92),'#8a5f3a','#5b7a4a',0,1.00,.68,.42,4,0,3),
 'luna':  c(F,{C:1},'P','fc',(.97,.92,.90),'#a9713d','#4f86a8',10,.95,.60,.40,5,0,4),
 'rocky': c(M,{C:.75,N:.25},'Z','mc2',(.97,.94,.92),'#2a1c14','#4b2c1a',8,1.06,.80,.56,6,.55,1),
 'oscar': c(M,{A:1},'E','ma',(1,1,1),'#15110f','#2c1710',4,1.00,.64,.40,7,0,0),
 'jay':   c(M,{A:1},'A','ma',(1.02,1.0,.98),'#1c1512','#33190f',0,.98,.62,.40,8,0,2),
 'mia':   c(F,{N:.85,C:.15},'Q','fn',(1.15,1.12,1.1),'#17100d','#3a1c10',2,.96,.64,.42,9,0,3),
 'victor':c(M,{C:1},'B','mc2',(1.04,1.03,1.03),'#c79a5a','#4d88b8',3,1.04,.72,.46,10,0,0),
 'theo':  c(M,{N:1},'F','mn',(1.0,1.0,1.0),'#0f0c0b','#2c150c',0,1.01,.70,.42,11,0,4),
 'minho': c(M,{A:1},'B','ma',(.98,.96,.94),'#2b1d16','#2f180f',4,1.01,.60,.38,12,0,1),
 'dante': c(M,{C:.5,N:.5},'A','mb',(.98,.95,.92),'#17110e','#4a2b17',1,1.00,.66,.42,13,.3,0),
 'finn':  c(M,{C:1},'E','mc',(1.03,1.01,1.0),'#a8512a','#5d8a5a',3,.97,.60,.38,14,0,2),
 'kofi':  c(M,{N:1},'Z','mn',(.92,.92,.94),'#0d0a09','#26120a',8,1.03,.76,.46,15,0,3),
 'hugo':  c(M,{C:.8,A:.2},'E','mc2',(.95,.91,.88),'#33231a','#553318',9,1.02,.72,.50,16,.4,4),
 'sora':  c(F,{A:1},'S','fa',(1,.99,.98),'#1a1311','#2e170e',5,.94,.56,.38,17,0,1),
 'nari':  c(F,{A:1},'P','fa',(.98,.95,.92),'#2a1a12','#38200f',4,.96,.62,.40,18,0,0),
 'zoe':   c(F,{C:.5,N:.5},'P','fb',(1.05,1.03,1.0),'#231712','#4f3018',10,.97,.64,.42,19,0,2),
 'ravi':  c(M,{C:.6,A:.2,N:.2},'E','mb',(1.03,1.0,.96),'#130f0d','#3b2113',9,1.00,.64,.41,20,.2,3),
 'emil':  c(M,{C:1},'D','mc',(1.04,1.03,1.03),'#d3b27a','#7699ad',7,1.05,.68,.40,21,0,4),
 'tariq': c(M,{N:.6,C:.4},'F','mb',(.88,.85,.84),'#120e0c','#331a0e',0,1.02,.70,.43,22,.25,1),
 'ella':  c(F,{C:1},'Q','fc',(.99,.96,.94),'#6b3a22','#5a7d52',2,.98,.64,.40,23,0,0),
 'joon':  c(M,{A:.8,C:.2},'B','ma',(1.04,1.02,1.0),'#241812','#2f190f',1,1.03,.70,.44,24,0,2),
}
