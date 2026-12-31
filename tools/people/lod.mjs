import {MeshoptSimplifier as S} from './dl/meshopt/package/meshopt_simplifier.js';import fs from 'fs';await S.ready;
const J=JSON.parse(fs.readFileSync('lod_in.json'));const out={};
for(const p of J){const V=new Float32Array(p.v),A=new Float32Array(p.a),I=new Uint32Array(p.i);const r=[];
for(const t of p.lod){let n=t*3;if(n>=I.length){r.push([...I]);continue}let [x,e]=S.simplifyWithAttributes(I,V,3,A,5,p.w,null,n,p.err??.5,p.name.startsWith('hair')?['Permissive']:[]);
if(x.length>n*1.35){[x,e]=S.simplifySloppy?S.simplifySloppy(I,V,3,null,n,1):[x,e]}
r.push([...x]);console.log(p.name,t,x.length/3,e.toFixed(4))}out[p.name]=r}
fs.writeFileSync('lod_out.json',JSON.stringify(out));
