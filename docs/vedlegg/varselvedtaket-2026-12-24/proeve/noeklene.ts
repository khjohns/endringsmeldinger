import { readFileSync } from 'node:fs';
import { innsigelseneEtterVedtakene as F, V, type Hendelse } from './fasit.ts';
type P = [string, string, string?]; // kravpost, varsel ('K' = kravet selv), grunn
const h=(x:string)=>x;
let d=0; const dag=()=>`2026-10-${String(++d).padStart(2,'0')}`;
const varsel=(id:string,naar?:string):Hendelse=>({art:'varsel',dag:naar??dag(),id});
const krav=(id:string,hj:'34.3.3'|'34.4',p:P[],naar?:string):Hendelse=>({art:'krav',spor:'vederlag',dag:naar??dag(),id,poster:p.map(([i,v,g])=>({id:i,hjemmel:hj,valg:{varsel:v==='K'?id:v},grunn:g}))});
const sv=(brev:string,k:string|null,hj:'34.3.3'|'34.4',s:Record<string,boolean>,lagtTil=false):Hendelse=>({art:'svar',dag:dag(),lagtTil,brev,krav:k,uttalelser:Object.entries(s).map(([p,t])=>k?{hjemmel:hj,post:p,varsel:null,iTide:t}:{hjemmel:hj,varsel:p,iTide:t})});
const trekk=():Hendelse=>({art:'trekk',spor:'vederlag',dag:dag()});
const E='34.3.3' as const,R='34.4' as const;
// varselet etter 34.3.3 er brevet og grunnen (VS-U134: ett varsel gjelder én grunn)
const st='K1#stein';
const ep=(s:Record<string,boolean>={P1:false,P2:false})=>{d=0;return[krav('K1',E,[['P1',st,'stein'],['P2',st,'stein']]),sv('b2','K1',E,s)]};
const U='STÅR',M='SPØR',I='-';
type Rad=[string,()=>Hendelse[],Record<string,string>];
const rader:Rad[]=[
['EP-01',()=>ep(),{P1:U,P2:U}],
['EP-02',()=>ep({P1:false,P2:true}),{P1:U}],
['EP-03',()=>[...ep(),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein'],['P3',st,'stein']])],{P1:U,P2:U,P3:U}],
['EP-04',()=>[...ep({P1:false,P2:true}),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein'],['P3',st,'stein']])],{P1:U}],
['EP-07',()=>[...ep(),sv('b3','K1',E,{P1:false,P2:true}),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein'],['P3',st,'stein']])],{P1:U,P3:U}],
['EP-08',()=>[...ep(),sv('b3','K1',E,{P1:true,P2:true}),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein'],['P3',st,'stein']])],{}],
['EP-09',()=>[...ep(),trekk(),krav('K2',E,[['P1',st,'stein'],['kum7',st,'stein']])],{P1:U,kum7:U}],
['EP-10',()=>{d=0;return[krav('K1',E,[['P1',st,'stein'],['P2','K1#vinter','vinter']]),sv('b2','K1',E,{P1:false})]},{P1:U}],
['EP-11, 13, 15 og 16',()=>[...ep(),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein'],['P2','K2#vinter','vinter']])],{P1:U,P2:U}],
['EP-17',()=>[...ep(),varsel('V5'),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein'],['P2','V5','vinter']])],{P1:U,P2:U}],
['EP-18',()=>[...ep(),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein'],['P2','K2#vinter','vinter'],['P4','K2#vinter','vinter']])],{P1:U,P2:U}],
['EP-19',()=>[...ep(),krav('K2',E,[['P1',st,'stein'],['P2','K2#vinter','vinter']])],{P1:U}],
['EP-20',()=>[...ep(),{...krav('K2',E,[['P1',st,'stein']]),poster:[{id:'P1',hjemmel:E,valg:{varsel:st},grunn:'stein'},{id:'P2',hjemmel:R,valg:'kravet'}]} as Hendelse],{P1:U}],
['EP-26',()=>[...ep(),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein'],['P3','K2#vinter','vinter']])],{P1:U,P2:U}],
['EP-28',()=>{d=0;return[krav('K1',E,[['P1',st,'stein'],['P2',st,'stein']]),sv('b2','K1',E,{P1:false},true),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein']])]},{P1:U,P2:M}],
['EP-29',()=>{d=0;return[krav('K1',E,[['P1','K'],['P2','K']]),sv('b2','K1',E,{P1:false,P2:false}),krav('K2',E,[['P1','K1'],['P2','K1'],['P3','K1']])]},{P1:U,P2:U,P3:M}],
['EP-30, IM-63 (stein)',()=>[...ep(),varsel('gml','2026-10-01'),krav('K2',E,[['P1','gml','stein'],['P2',st,'stein']])],{P1:M,P2:U}],
['EP-30, IM-64 (framgår ikke)',()=>[...ep(),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein']])],{P1:U,P2:U}],
['EP-32',()=>[...ep(),krav('K2',E,[['P1','K0#stein','stein'],['P2',st,'stein']])],{P1:M,P2:U}],
['EP-33, IM-65',()=>[...ep(),krav('K2',E,[['P1',st,'stein'],['P1','K0#vinter','vinter'],['P2',st,'stein']])],{P1:U,P2:U}],
['EP-34',()=>[...ep(),krav('K2',E,[['P1','K0#stein','stein'],['P2',st,'stein']]),krav('K3',E,[['P1',st,'stein'],['P2',st,'stein']])],{P1:U,P2:U}],
['EP-31',()=>[...ep({P1:true,P2:true}),krav('K2',E,[['P1',st,'stein'],['P2',st,'stein'],['P3',st,'stein']])],{}],
['IV-26 (med grunnen)',()=>{d=0;return[varsel('V1'),varsel('V2'),krav('K1',E,[['P1','V1','graving']]),sv('b2','K1',E,{P1:false}),krav('K2',E,[['P1','V2','riving']])]},{}],
['IV-28 (med grunnen)',()=>{d=0;return[varsel('V1'),varsel('V2'),krav('K1',E,[['P1','V1','graving']]),sv('b2','K1',E,{P1:false}),krav('K2',E,[['P1','V2','riving'],['P2','V1','graving']])]},{P2:U}],
['IV-31',()=>{d=0;return[varsel('V1'),krav('K1',E,[['P1','V1','stein']]),sv('b2','K1',E,{P1:false}),trekk(),krav('K2',E,[['P1','V1','stein'],['P2','V1','stein']])]},{P1:U,P2:U}],
['IV-32',()=>{d=0;return[varsel('V1'),krav('K1',E,[['P1','V1','stein']]),sv('b2','K1',E,{P1:false}),trekk(),krav('K2',E,[['P1','K2#stein','stein']])]},{P1:M}],
['IM-56 og IV-24',()=>{d=0;return[varsel('A'),krav('K1',R,[['P1','A']]),sv('b2','K1',R,{P1:false}),krav('K2',R,[['P1','B']])]},{P1:M}],
['IM-66',()=>{d=0;return[krav('K1',R,[['P1','K']]),sv('b2','K1',R,{P1:false}),varsel('gml','2026-10-01'),krav('K2',R,[['P1','gml']])]},{P1:M}],
['§ 34.4 lagt til, bare P1 nevnt',()=>{d=0;return[varsel('V'),krav('K1',R,[['P1','V'],['P2','V']]),sv('b2','K1',R,{P1:false},true),krav('K2',R,[['P1','V'],['P2','V']])]},{P1:U}],
];
const lest=(ev:Hendelse[],hvilke:any)=>{Object.assign(V,hvilke);const o:Record<string,string>={};for(const i of F(ev,null)){const v=i.maaTaStilling?M:U;const k=i.gjelder;o[k]=o[k]&&o[k]!==v?`${o[k]}+${v}`:v}return o};
const like=(a:any,b:any)=>JSON.stringify(Object.entries(a).sort())===JSON.stringify(Object.entries(b).sort());
const dagens={noekkel:'frist',taust344:'gjelder ikke'},K={noekkel:'kravpost',taust344:'gjelder ikke'},T={noekkel:'frist',taust344:'uavklart'};
const id=(t:string)=>[...t.matchAll(/(?:IM|IV|EP)-\d+/g)].map(x=>x[0]);
const alle:{navn:string,ev:Hendelse[],rad:Record<string,string>|null,navnet:Record<string,string>}[]=rader.map(([n,f,r])=>({navn:n,ev:f(),rad:r,navnet:{}}));
for(const l of readFileSync(new URL('./rader.jsonl', import.meta.url),'utf8').trim().split('\n')){const x=JSON.parse(l);const r:Record<string,string>={};for(const[k,u]of Object.entries<any>(x.rad))if(u!=='gjelder ikke')r[k]=u.staar?U:M;alle.push({navn:`${x.hjemmel} | ${x.test.split(' > ').slice(1).join(' > ').slice(0,150)}`,ev:x.hendelser,rad:r,navnet:Object.fromEntries(Object.entries(x.navn).map(([a,b])=>[b,a]))})}
console.log('forløp',alle.length);
const mis=alle.filter(x=>!like(lest(x.ev,dagens),x.rad));console.log('DAGENS mot raden: avvik',mis.length);for(const m of mis)console.log('  ',m.navn,'rad',m.rad,'fasit',lest(m.ev,dagens));
const pen=(o:any,n:any)=>JSON.stringify(Object.fromEntries(Object.entries(o).map(([k,v])=>[n[k]??k,v])));
for(const[n,v]of[['TO GANGER TO: mangler grunnen, brukes kravposten',{noekkel:'to ganger to',taust344:'gjelder ikke'}],['NØKKEL=kravposten',K],['UTEN «VISES BARE»: spør ved hvert nytt varsel',{noekkel:'spør alltid',taust344:'gjelder ikke'}],['34.4 lagt til: taushet uavklart',T]] as const){const ul=alle.filter(x=>!like(lest(x.ev,dagens),lest(x.ev,v)));console.log(`\n## ${n}: ${ul.length} forløp endres`);const ids=new Set<string>();for(const u of ul){id(u.navn).forEach(i=>ids.add(i));console.log('  ',u.navn,pen(lest(u.ev,dagens),u.navnet),'->',pen(lest(u.ev,v),u.navnet))}console.log('  rader:',[...ids].sort().join(' '))}
// H2: hvor mange forløp har et svar fra løsningen som tier om en kravpost med varselet innsigelsen gjelder
const taus=(ev:Hendelse[])=>{const krav=new Map<string,any>();let n:string[]=[];for(const e of ev){if(e.art==='krav')krav.set(e.id,e);if(e.art==='svar'&&e.krav&&!e.lagtTil&&!e.bareVarselet){const k=krav.get(e.krav);const nevnt=new Set(e.uttalelser.map(u=>u.post));const forSent=e.uttalelser.filter(u=>!u.iTide).map(u=>u.post);if(forSent.length)for(const p of k.poster)if(p.hjemmel&&!nevnt.has(p.id))n.push(p.id)}}return n};
const t=alle.filter(x=>taus(x.ev).length);console.log(`\n## Svar fra løsningen som tier om en kravpost, i samme svar som en innsigelse: ${t.length} av ${alle.length}`);const ii=new Set<string>();for(const x of t)id(x.navn).forEach(i=>ii.add(i));console.log([...ii].sort().join(' '));
const alleId=new Set(alle.flatMap(x=>id(x.navn)));console.log('\nrader dekket:',alleId.size);
