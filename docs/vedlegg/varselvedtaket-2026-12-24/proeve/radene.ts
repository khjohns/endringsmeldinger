import { readFileSync } from 'node:fs';
import { alternativet, type Valg } from './utkastet.ts';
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

const fk=(id:string,spor:'forhold'|'frist'|'vederlag',f:[string,string,string?][],naar?:string):Hendelse=>({art:'krav',spor,dag:naar??dag(),id,poster:[],felles:f.map(([hjemmel,varsel,gjelder])=>({hjemmel:hjemmel as any,varsel,gjelder}))});
const fs=(brev:string,k:string,hj:string,iTide:boolean,gjelder?:string,lagtTil=false):Hendelse=>({art:'svar',dag:dag(),lagtTil,brev,krav:k,uttalelser:[{hjemmel:hj as any,varsel:null,iTide,gjelder}]});
const start=(hj:string,spor:any,v='K1')=>{d=10;return[fk('K1',spor,[[hj,v]]),fs('b2','K1',hj,false)]};
const gml=()=>varsel('E','2026-10-01');
rader.push(
['IM-40 (34.1.2 ny versjon)',()=>[...start('34.1.2','vederlag'),fk('K2','vederlag',[['34.1.2','K1']])],{'K1':U}],
['IM-41, IV-03, IV-04, IV-18 (eldre e-post)',()=>[...start('34.1.2','vederlag'),gml(),fk('K2','vederlag',[['34.1.2','E']])],{'E':M}],
['IM-57 (ja, så ny versjon)',()=>[...start('34.1.2','vederlag'),gml(),fk('K2','vederlag',[['34.1.2','E']]),fs('b3','K2','34.1.2',false),fk('K3','vederlag',[['34.1.2','E']])],{'E':U}],
['IV-06 (i tide mot e-posten, og datoen rettes tilbake)',()=>[...start('34.1.2','vederlag'),gml(),fk('K2','vederlag',[['34.1.2','E']]),fs('b3','K2','34.1.2',true),fk('K3','vederlag',[['34.1.2','K1']])],{}],
['IM-49 (trekk, og kravet er nytt varsel)',()=>[...start('34.1.2','vederlag'),trekk(),fk('K2','vederlag',[['34.1.2','K2']])],{'K2':M}],
['IM-10 (tredje varsel etter i tide)',()=>[...start('34.1.2','vederlag'),trekk(),fk('K2','vederlag',[['34.1.2','K2']]),fs('b3','K2','34.1.2',true),trekk(),fk('K3','vederlag',[['34.1.2','K3']])],{}],
['IV-15 og IV-17 (trekk, samme varsel)',()=>[...start('34.1.2','vederlag'),trekk(),fk('K2','vederlag',[['34.1.2','K1']])],{'K1':U}],
['IM-51 (32.2)',()=>[...start('32.2','forhold'),fk('K2','forhold',[['32.2','K1']])],{'K1':U}],
['IM-47 og IM-48 (33.6.1)',()=>[...start('33.6.1','frist'),fk('K2','frist',[['33.6.1','K2']])],{'K2':M}],
['IM-52 (33.6.2)',()=>{d=10;return[fk('K1','frist',[['33.6.2','K1','F1']]),fs('b2','K1','33.6.2',false,'F1'),{art:'trekk',spor:'frist',dag:dag()} as Hendelse,fk('K2','frist',[['33.6.2','K1','F1']])]},{'K1':U}],
['IM-53 (34.1.3 økes)',()=>{d=10;return[fk('K1','vederlag',[['34.1.3','K1','prod']]),fs('b2','K1','34.1.3',false,'prod'),fk('K2','vederlag',[['34.1.3','K1','prod']])]},{'K1':U}],
['IM-54 (33.4 nytt hinder)',()=>[...start('33.4','frist'),fk('K2','frist',[['33.4','K1']])],{'K1':U}],
['IM-55, IV-33 og IV-62 (påberopelsen trukket)',()=>[...start('34.1.2','vederlag'),{art:'trekk av påberopelsen',dag:dag()} as Hendelse,fk('K2','vederlag',[['34.1.2','K2']])],{}],
['IM-11 (annen særskilt post, samme brev)',()=>{d=10;return[fk('K1','vederlag',[['34.1.3','K1','prod']]),fs('b2','K1','34.1.3',false,'prod'),fk('K2','vederlag',[['34.1.3','K1','annen']])]},{'K1':M}],
['IM-24, IM-30 (gitt opp i nytt svar)',()=>[...start('34.1.2','vederlag'),fs('b3','K1','34.1.2',true),fk('K2','vederlag',[['34.1.2','K1']])],{}],
);
const id=(t:string)=>[...t.matchAll(/(?:IM|IV|EP)-\d+/g)].map(x=>x[0]);
const alle:{navn:string,ev:Hendelse[],rad:Record<string,string>|null,navnet:Record<string,string>}[]=rader.map(([n,f,r])=>({navn:n,ev:f(),rad:r,navnet:{}}));
for(const l of readFileSync(new URL('./rader.jsonl', import.meta.url),'utf8').trim().split('\n')){const x=JSON.parse(l);const r:Record<string,string>={};for(const[k,u]of Object.entries<any>(x.rad))if(u!=='gjelder ikke')r[k]=u.staar?U:M;alle.push({navn:`${x.hjemmel} | ${x.test.split(' > ').slice(1).join(' > ').slice(0,150)}`,ev:x.hendelser,rad:r,navnet:Object.fromEntries(Object.entries(x.navn).map(([a,b])=>[b,a]))})}

const kort=(z:string)=>z.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g,m=>m.slice(-4));
const dagens=(ev:Hendelse[])=>{Object.assign(V,{noekkel:'frist',taust344:'gjelder ikke'});const m=new Map<string,string>();for(const i of F(ev,null))m.set(`${i.hjemmel}|${i.gjelder}|${i.varsel}`,(i.maaTaStilling?'SPØR ':'STÅR ')+i.brev);return m};
const skillGrunn=(z:string)=>z.split('#')[0];
// Med KJENT=1 har hver kravpost den grunnen varselet gjelder, som i et krav fra løsningen (VS-U135)
if(process.env.KJENT)for(const x of alle){if(x.ev.some((h:any)=>(h.poster??[]).some((p:any)=>p.grunn)))continue;const nr=new Map<string,any>();const v=alternativet as any;const krav=x.ev.filter((h:any)=>h.art==='krav') as any[];
 x.ev=x.ev.map((h:any,i:number)=>{if(h.art!=='krav'||!h.poster.length)return h;const r=v(x.ev.slice(0,i+1),{alleNei:'tatt ut'}) as any[];return{...h,poster:h.poster.map((p:any)=>p.hjemmel==='34.3.3'?{...p,grunn:'grunnen i '+(r.find(y=>y.gjelder===p.id)?.varsel??h.id)}:p)}});}
const uten344=alle.filter(x=>!x.ev.some((h:any)=>(h.poster??[]).some((p:any)=>p.hjemmel==='34.4')||(h.uttalelser??[]).some((u:any)=>u.hjemmel==='34.4')));
console.log(`forløp ${alle.length}, uten 34.4: ${uten344.length}`);
const radId=new Set(uten344.flatMap(x=>id(x.navn)));console.log('rader:',radId.size);
for(const alleNei of (process.env.AVGR?['tatt ut']:['tatt ut','gitt opp']) as ('tatt ut'|'gitt opp')[]){
 const typer=new Map<string,string[]>();const rset=new Map<string,Set<string>>();let like=0;
 for(const x of uten344){const a=dagens(x.ev);let ulik=false;
  for(const r of alternativet(x.ev,{alleNei,avgrenset:process.env.AVGR as any})){const gj=['34.3.3','34.4'].includes(r.hjemmel)?r.gjelder:null;
   let g='-';for(const[k,v]of a){const[h,gi,va]=k.split('|');if(h===r.hjemmel&&(gj===null||gi===gj)&&skillGrunn(va)===skillGrunn(r.varsel)&&(va===r.varsel||!va.includes('#')||!r.varsel.includes('#')))g=v}
   const A=g.split(' ')[0],B=r.utfall.split(' ')[0];const datoulik=A==='STÅR'&&B==='STÅR'&&g!==r.utfall;
   if(A===B&&!datoulik)continue;const t=datoulik?'STÅR, annen dato':`${A} → ${B}`;if(t!=='- → NYTT')ulik=true;
   (typer.get(t)??typer.set(t,[]).get(t)!).push(`${kort(x.navn).slice(0,150)} [${x.navnet[r.gjelder]??kort(r.gjelder)}]`);id(x.navn).forEach(i=>(rset.get(t)??rset.set(t,new Set()).get(t)!).add(i));}
  if(!ulik)like++;}
 console.log(`\n===== alle nei = ${alleNei}: ${like} av ${uten344.length} forløp likt`);
 for(const[t,l]of typer){console.log(`\n${t}: ${l.length} | ${[...rset.get(t)??[]].sort().join(' ')}`);if(alleNei==='tatt ut'&&t!=='- → NYTT'||/STÅR/.test(t)&&alleNei==='gitt opp')l.forEach(z=>console.log('   ',z))}
}
// Datoen når byggherren svarer «for sent» på spørsmålet
let ulikDato:string[]=[],likDato=0;
for(const x of uten344){const a=dagens(x.ev);const alt=alternativet(x.ev,{alleNei:'tatt ut'});const s=alt.filter(r=>r.utfall.startsWith('SPØR')&&[...a].some(([k,v])=>k.startsWith(r.hjemmel+'|')&&v.startsWith('SPØR')&&(k.split('|')[1]===r.gjelder||!r.hjemmel.startsWith('34.3'))));
 if(!s.length)continue;const k=[...x.ev].reverse().find((h:any)=>h.art==='krav') as any;const siste=x.ev.map((h:any)=>h.dag).sort().at(-1)!;const ev=[...x.ev,{art:'svar',dag:siste+'z',lagtTil:false,brev:'NYTT SVAR',krav:k.id,uttalelser:s.map(r=>r.hjemmel==='34.3.3'?{hjemmel:r.hjemmel,post:r.gjelder,varsel:null,iTide:false}:{hjemmel:r.hjemmel,varsel:null,iTide:false,gjelder:r.gjelder===r.hjemmel?undefined:r.gjelder})} as any];
 try{const b=dagens(ev);const c=alternativet(ev,{alleNei:'tatt ut'});for(const r of s){const g=[...b].find(([k])=>k.startsWith(r.hjemmel+'|')&&(r.hjemmel!=='34.3.3'||k.split('|')[1]===r.gjelder))?.[1];const y=c.find(z=>z.hjemmel===r.hjemmel&&z.gjelder===r.gjelder)!.utfall;if(g===y)likDato++;else ulikDato.push(`${kort(x.navn).slice(0,110)}: ${kort(g??'-')} / ${kort(y)}`)}}catch(e){ulikDato.push('FEIL '+kort(x.navn)+String(e).slice(0,100))}}
console.log(`\nDatoen etter et ja: lik ${likDato}, ulik ${ulikDato.length}`);ulikDato.forEach(z=>console.log('   ',z));

// Utkast 8, prinsipp 5: Radene der byggherren har gjort innsigelse mot det samme brevet etter to bestemmelser. Begge datoene vises da.
if (process.argv[2] === 'utkast8') {
  const funn = alle.flatMap((x) => {
    const sett = new Map<string, Set<string>>();
    for (const i of F(x.ev, null)) {
      const brevet = skillGrunn(i.varsel);
      (sett.get(brevet) ?? sett.set(brevet, new Set()).get(brevet)!).add(i.hjemmel);
    }
    return [...sett.values()].some((h) => h.size > 1) ? [x.navn] : [];
  });
  console.log(`\nUtkast 8: ${funn.length} av ${alle.length} forløp har det samme brevet etter to bestemmelser`);
  for (const n of funn) console.log(`    ${n}`);
}
