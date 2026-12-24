// De 121 radene fra beslutningstabellene uten 34.4, kjørt i dagens regler (`dagens-fasit.ts`) og i en lesning av vedtaket.
//   node radene.ts <leser> [<leser> …]
import { readFileSync } from 'node:fs';
import type { Brev, Forloep, Leser, Punkt, Utsagn, Varsel } from './format.ts';
import { innsigelseneEtterVedtakene as F, V, type Hendelse } from './dagens-fasit.ts';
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

const dagens = (ev: Hendelse[]) => { Object.assign(V, { noekkel: 'frist', taust344: 'gjelder ikke' }); return F(ev, null); };
const utenGrunn = (z: string) => z.split('#')[0];
type Bygger = { id: string; punkt: Punkt; varsel: string };

/** Raden som ett forløp for hvert spor, og hvilket varsel hver kravpost bygger på i den siste versjonen. */
function somForloep(ev: Hendelse[]): { f: Forloep; naa: Bygger[] }[] {
  const dager = [...new Set(ev.map((h) => h.dag))].sort();
  const dag = (h: Hendelse) => 10 + dager.indexOf(h.dag);
  return (['forhold', 'frist', 'vederlag'] as const).flatMap((spor) => {
    let naa: Bygger[] = [];
    const versjoner = new Map<string, Bygger[]>(), brev: Brev[] = [];
    let siste = '';
    for (const h of [...ev].sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0))) {
      if (h.art === 'krav' && h.spor === spor) {
        const foer = [...versjoner.entries()];
        naa = [
          ...h.poster.filter((p) => p.hjemmel).map((p): Bygger => {
            const rekke = foer.flatMap(([v, b]) => b.filter((q) => q.id === p.id && q.punkt === p.hjemmel).map((q) => ({ v, varsel: q.varsel })));
            const forrige = rekke.at(-1)?.varsel;
            // Skjemaet fyller ut varselet fra forrige versjon.
            const varsel = typeof p.valg === 'object' ? p.valg.varsel : forrige !== undefined && (p.valg === undefined || rekke.some((q) => q.v === forrige)) ? forrige : h.id;
            return { id: p.id, punkt: p.hjemmel as Punkt, varsel: p.hjemmel === '34.3.3' && p.grunn && !p.grunn.startsWith('grunnen i') && !varsel.includes('#') ? `${varsel}#${p.grunn}` : varsel };
          }),
          ...(h.felles ?? []).map((q): Bygger => ({ id: q.gjelder ?? q.hjemmel, punkt: q.hjemmel as Punkt, varsel: q.hjemmel === '34.1.3' && q.gjelder ? `${q.varsel}#${q.gjelder}` : q.varsel })),
        ];
        versjoner.set(h.id, naa); siste = h.id;
        brev.push({ id: h.id, fra: 'TE', dag: dag(h), iLoesningen: true, utsagn: [{ hva: 'krever', versjon: h.id, poster: [...new Set(naa.map((b) => b.id))].map((id) => { const de = naa.filter((b) => b.id === id); return { id, beloep: 10, punkt: de[0].punkt, varsler: de.map((b) => `${b.punkt}:${b.varsel}` as Varsel) }; }) }] });
      } else if (h.art === 'trekk' && h.spor === spor && siste) brev.push({ id: `T${brev.length}`, fra: 'TE', dag: dag(h), iLoesningen: true, utsagn: [{ hva: 'trekker kravet', versjon: siste }] });
      else if (h.art === 'trekk av påberopelsen') brev.push({ id: `T${brev.length}`, fra: 'TE', dag: dag(h), iLoesningen: true, utsagn: [{ hva: 'trekker påberopelsen' }, { hva: 'påberoper på nytt' }] });
      else if (h.art === 'svar') {
        const bygger = h.krav === null ? null : versjoner.get(h.krav);
        if (bygger === undefined) continue;
        const utsagn = h.uttalelser.flatMap((u): Utsagn[] => {
          const sier = u.iTide ? 'i tide' : 'for sent';
          if (!bygger) return [{ hva: 'om varselet', varsel: `${u.hjemmel}:${u.varsel}` as Varsel, sier }];
          const q = bygger.find((x) => x.punkt === u.hjemmel && x.id === (u.post ?? u.gjelder ?? u.hjemmel));
          return q ? [{ hva: 'om varselet', varsel: `${q.punkt}:${q.varsel}` as Varsel, sier, poster: [q.id] }] : [];
        });
        // Har byggherren sagt det samme om alle kravpostene som bygger på varselet, gjelder svaret varselet.
        for (const v of new Set(utsagn.map((u) => (u as { varsel: Varsel }).varsel))) {
          const de = utsagn.filter((u) => u.hva === 'om varselet' && u.varsel === v) as Extract<Utsagn, { hva: 'om varselet' }>[];
          const alle = bygger?.filter((b) => `${b.punkt}:${b.varsel}` === v) ?? [];
          if (de.length > 0 && de.length === alle.length && de.every((u) => u.sier === de[0].sier)) for (const u of de) delete u.poster;
        }
        if (utsagn.length) brev.push({ id: h.brev, fra: 'BH', dag: dag(h), iLoesningen: !h.lagtTil, utsagn });
      }
    }
    return naa.length ? [{ f: { varselbrev: {}, brev }, naa }] : [];
  });
}

const uten344 = alle.filter((x) => !x.ev.some((h: any) => (h.poster ?? []).some((p: any) => p.hjemmel === '34.4') || (h.uttalelser ?? []).some((u: any) => u.hjemmel === '34.4')));
for (const fil of process.argv.slice(2)) {
  const leser = (await import(new URL(fil, `file://${process.cwd()}/`).href)) as Leser;
  const typer = new Map<string, string[]>();
  let like = 0;
  for (const x of uten344) {
    const iDag = dagens(x.ev);
    let ulik = false;
    for (const { f, naa } of somForloep(x.ev)) {
      const s = leser.les(f);
      for (const b of naa) {
        const v = `${b.punkt}:${b.varsel}`, p = s.poster[b.id];
        const i = iDag.find((y) => y.hjemmel === b.punkt && (!['34.3.3', '34.4'].includes(b.punkt) || y.gjelder === b.id) && utenGrunn(y.varsel) === utenGrunn(b.varsel) && (y.varsel === b.varsel || !y.varsel.includes('#') || !b.varsel.includes('#')));
        const foer = !i ? 'ingen innsigelse' : i.maaTaStilling ? 'spør' : 'innsigelsen står';
        const inn = p && typeof p.innsigelser === 'object' ? p.innsigelser[v] : undefined;
        const spoer = Array.isArray(p?.spoersmaal) ? p.spoersmaal.includes(v as Varsel) : p?.spoersmaal;
        const svart = f.brev.some((y) => y.utsagn.some((u) => u.hva === 'om varselet' && u.varsel === v));
        const naaSvar = !p ? 'ikke noe krav' : typeof spoer === 'string' ? spoer : spoer ? `spør${inn ? ', og innsigelsen står' : svart ? '' : ' (varselet er ikke besvart)'}` : inn ? 'innsigelsen står' : 'ingen innsigelse';
        if (foer === naaSvar || (foer === 'spør' && naaSvar.startsWith('spør')) || (foer === 'ingen innsigelse' && naaSvar.endsWith('besvart)'))) continue;
        ulik = true;
        const t = `${foer} → ${naaSvar}`;
        (typer.get(t) ?? typer.set(t, []).get(t)!).push(x.navn);
      }
    }
    if (!ulik) like++;
  }
  console.log(`${fil}: ${like} av ${uten344.length} rader som i dag`);
  for (const [t, l] of [...typer].sort((a, b) => b[1].length - a[1].length)) console.log(`  ${new Set(l).size} | ${t} | ${[...new Set(l.flatMap((n) => { const r = [...n.matchAll(/(?:IM|IV|EP)-\d+/g)].map((m) => m[0]); return r.length ? r : [n.slice(0, 60)]; }))].join(' ')}`);
}
