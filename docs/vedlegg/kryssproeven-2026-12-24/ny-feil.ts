import { readFileSync } from 'node:fs';
import * as o from './oversett.ts';
/** Korte forløp der den lille rettingen gir feil krav og dagens kjerne riktig, og omvendt. `KILDER=<mappa> node ny-feil.ts <arbeidsmappe>` */
const S=process.argv[2];
const n:any={forloep:new Set(),rekker:0,rettet:new Set(),i0:new Set()}; const eks:any[]=[];const grunn:any={};
for (const [k,sp] of [['k4v','vederlag'],['k4f','frist']]) { const F=new Map(JSON.parse(readFileSync(`${S}/${k}.json`,'utf8')).map((f:any)=>[f.id,f]));
 for (const d of [0,1,2,3]) { const a=JSON.parse(readFileSync(`${S}/r/av-A-${k}-${d}.json`,'utf8')).ut, e=JSON.parse(readFileSync(`${S}/r/e2-A-${k}-${d}.json`,'utf8')).ut;
  a.forEach((x:any,i:number)=>{ const f:any=F.get(x.id); const m=o.modellen(f.brev); x.rekker.forEach((r:any,j:number)=>{ const s=e[i].rekker[j]; const ok=(q:any)=>q.lest&&q.lest[sp].krav===m[sp].krav; if(ok(r)&&!ok(s)){n.forloep.add(k+x.id);n.rekker++; if(j===0)n.i0.add(k+x.id); if(j===0&&eks.length<4)eks.push(f.rekker[j].map((q:string)=>q+'→'+f.brev.find((b:any)=>b.navn===q).gjelder).join(' ')+` av ${r.avvist??'godtatt'} e2 ${s.avvist??'godtatt'}`);} if(!ok(r)&&ok(s))n.rettet.add(k+x.id);});});}}
console.log({nyFeil:n.forloep.size,rekker:n.rekker,iRiktigRekkefoelge:n.i0.size,rettet:n.rettet.size},eks);
