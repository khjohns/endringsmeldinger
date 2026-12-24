import { readFileSync } from 'node:fs';
import { alternativet, type Valg } from './alt.ts';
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

const S='34.3.3' as const;
const mine:[string,string,()=>Hendelse[]][]=[
['A. To grunner i ett brev, begge oppgitt','Innsigelse bare mot stein',()=>{d=0;return[krav('K1',S,[['P1','B#stein','stein'],['P2','B#vinter','vinter']]),sv('b2','K1',S,{P1:false}),krav('K2',S,[['P1','B#stein','stein'],['P2','B#vinter','vinter'],['P3','B#vinter','vinter']])]}],
['B. To grunner i et brev som er lagt til uten grunnen','P1 og P2 viser til brevet, innsigelse for P1',()=>{d=0;return[krav('K1',S,[['P1','B'],['P2','B']]),sv('b2','K1',S,{P1:false}),krav('K2',S,[['P1','B'],['P2','B'],['P3','B']])]}],
['C. P1 viser til feil varsel, og det rettes','Innsigelse mot V1, P1 rettes til V2',()=>{d=0;return[varsel('V1'),varsel('V2'),krav('K1',S,[['P1','V1','graving']]),sv('b2','K1',S,{P1:false}),krav('K2',S,[['P1','V2','riving']])]}],
['D. Som C, rettet tilbake etter «i tide» for V2','P1 viser til V1 igjen',()=>{d=0;return[varsel('V1'),varsel('V2'),krav('K1',S,[['P1','V1','graving']]),sv('b2','K1',S,{P1:false}),krav('K2',S,[['P1','V2','riving']]),sv('b3','K2',S,{P1:true}),krav('K3',S,[['P1','V1','graving']])]}],
['E. P1 viser feil til et varsel byggherren har sagt kom i tide','P1 flyttes fra V1 til V2',()=>{d=0;return[varsel('V1'),varsel('V2'),krav('K1',S,[['P1','V1','stein'],['P2','V2','vinter']]),sv('b2','K1',S,{P1:false,P2:true}),krav('K2',S,[['P1','V2','vinter'],['P2','V2','vinter']])]}],
['F. E-post som bare nevner P1, og så P3','Lagt til',()=>{d=0;return[varsel('V'),krav('K1',S,[['P1','V','stein'],['P2','V','stein']]),sv('b2','K1',S,{P1:false},true),krav('K2',S,[['P1','V','stein'],['P2','V','stein'],['P3','V','stein']])]}],
['G. Eldre krav lagt til etter innsigelsen','P1 viser til det eldre',()=>{d=5;return[krav('K1',S,[['P1','K1#stein','stein'],['P2','K1#stein','stein']]),sv('b2','K1',S,{P1:false,P2:false}),varsel('K0','2026-10-01'),krav('K2',S,[['P1','K0#stein','stein'],['P2','K1#stein','stein']])]}],
['H. Gitt opp for P2 av P1 og P2, og så P3','Samme varsel',()=>{d=0;return[varsel('V'),krav('K1',S,[['P1','V','stein'],['P2','V','stein']]),sv('b2','K1',S,{P1:false,P2:false}),sv('b3','K1',S,{P2:true}),krav('K2',S,[['P1','V','stein'],['P2','V','stein'],['P3','V','stein']])]}],
['I. Avgrenset til P1 fra starten, og så P3 (EP-04)','Samme varsel',()=>{d=0;return[varsel('V'),krav('K1',S,[['P1','V','stein'],['P2','V','stein']]),sv('b2','K1',S,{P1:false,P2:true}),krav('K2',S,[['P1','V','stein'],['P2','V','stein'],['P3','V','stein']])]}],
['J. Innsigelse for P2 etter at P2 var tatt ut','Ny innsigelse',()=>{d=0;return[varsel('V'),krav('K1',S,[['P1','V','stein'],['P2','V','stein']]),sv('b2','K1',S,{P1:false,P2:true}),sv('b3','K1',S,{P1:false,P2:false}),krav('K2',S,[['P1','V','stein'],['P2','V','stein']])]}],
['K. Kravet trekkes, og P1 kommer igjen med ny betegnelse','Samme varsel',()=>{d=0;return[varsel('V'),krav('K1',S,[['P1','V','stein']]),sv('b2','K1',S,{P1:false}),trekk(),krav('K2',S,[['P9','V','stein']])]}],
['L. Totalentreprenøren lar hver versjon være varselet','P1, stein',()=>{d=0;return[krav('K1',S,[['P1','K1#stein','stein']]),sv('b2','K1',S,{P1:false}),krav('K2',S,[['P1','K2#stein','stein']]),sv('b3','K2',S,{P1:false}),krav('K3',S,[['P1','K3#stein','stein']])]}],
];
const vis=(o:[string,string][])=>o.map(([a,b])=>a+' '+b).join(', ')||'-';
for(const[n,,f]of mine){const ev=f();const a=F(ev,null).map(i=>[i.gjelder,(i.maaTaStilling?'SPØR ':'STÅR ')+i.brev] as [string,string]);
 const b=(v:any)=>alternativet(ev,v).filter(r=>r.utfall!=='-').map(r=>[r.gjelder,r.utfall] as [string,string]);
 console.log(`${n}\n   i dag:       ${vis(a)}\n   alternativet: ${vis(b({alleNei:'tatt ut'}))}\n   + forbeholdet: ${vis(b({alleNei:'tatt ut',avgrenset:'med forbehold'}))}`)}
