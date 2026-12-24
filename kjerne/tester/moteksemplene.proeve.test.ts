/**
 * PRØVE (#3425). De seks moteksemplene fra Codex, og hullet i alternativ A (OV-U146 punkt 1), i utgaven
 * KJERNEMODUS velger. Februar er byttet til oktober. Skriver hva saken sier.
 *   KJERNEMODUS=b npx vitest run --silent=false kjerne/tester/moteksemplene.proeve.test.ts
 */
import { randomUUID } from 'node:crypto';
import { it } from 'vitest';
import type { Brev } from '../../docs/vedlegg/rekkefoelgen-2026-12-24/fasit.ts';
import { SOM_BREV } from './brevet.ts';
import { inngaarIEndringsordre, svar as svaret, tilbud, utenFelt, type Data } from './brevsak.ts';
import { kjoer, type Resultat } from './rekkefoelgenproeve.ts';

const b = (navn: string, dag: number, art: Brev['art'], spor: Brev['spor'], gjelder: string | null, rest: Partial<Brev> = {}): Brev => ({
  navn, dag, art, spor, gjelder, utenfor: true, part: art === 'svar' ? 'BH' : 'TE', ...rest,
});
const HER = { utenfor: false };
const linjer: string[] = [];
const vis = (hva: string, r: Resultat, spor: 'vederlag' | 'frist' = 'vederlag') => {
  const l = 'avvist' in r ? r.saken : r.lest;
  linjer.push(`${process.env.KJERNEMODUS ?? 'av'} | ${hva} | ${'avvist' in r ? `AVVIST ${r.avvist} | ` : ''}${JSON.stringify(l?.[spor])} avslag godtatt: ${l?.forhold.avslagetGodtatt} bortfalt: ${l?.bortfalt}`);
};
const proev = (hva: string, brevene: Brev[], rekke = brevene.map((x) => x.navn), spor?: 'frist') => {
  const r = kjoer(brevene, rekke);
  vis(hva, r, spor);
  return r;
};

it('moteksemplene', () => {
  const k100 = b('krav 100', 3, 'krav', 'vederlag', null, { tall: 100000 });
  const s80 = b('svar 80', 5, 'svar', 'vederlag', 'krav 100', { tall: 80000 });

  const en = proev('1 eldre kravversjon etter svar fra løsningen', [
    { ...k100, ...HER }, { ...s80, dag: 7, ...HER }, b('krav 150', 5, 'krav', 'vederlag', null, { tall: 150000 }),
  ]);
  if ('u' in en) {
    const s = en.u.svar[en.id['svar 80']!]!.svar;
    linjer.push(`    svaret gjelder fortsatt kravet på 100 000: ${s.gjelder === en.id['krav 100']}, beløpet i svaret: ${s.beslutningsgrunnlag.linje}`);
  }

  const to = kjoer([{ ...k100, ...HER }, { ...s80, dag: 7, ...HER }], ['krav 100', 'svar 80']);
  if ('s' in to) {
    inngaarIEndringsordre(to.s);
    to.s.settDagen(22);
    const [ny] = tilbud(150000).kravposter as Data[];
    linjer.push(`${process.env.KJERNEMODUS ?? 'av'} | 2 krav fra før endringsordren | ${to.s.avvist('TE', { type: 'krav', spor: 'vederlag', innhold: { kravposter: [utenFelt(ny!, 'betegnelse')] }, ...SOM_BREV, sendt: '2026-10-08', dokumentasjon: [randomUUID()] })}`);
  }

  proev('3 svar på et trukket krav', [
    { ...k100, ...HER }, b('trekk', 6, 'trekk', 'vederlag', 'krav 100', HER), b('krav 150', 8, 'krav', 'vederlag', null, { tall: 150000, ...HER }), { ...s80, dag: 4 },
  ]);

  for (const herfra of [true, false]) {
    const brevene = [
      b('fristkrav', 3, 'krav', 'frist', null, { tall: 30 }),
      b('fristsvar', 5, 'svar', 'frist', 'fristkrav', { tall: 20, varselet: herfra ? 'i tide' : 'taust', utenfor: !herfra }),
      b('aksept', 6, 'aksept', 'frist', 'fristsvar', { utenfor: !herfra }),
    ];
    const r = kjoer(herfra ? [{ ...brevene[0]!, utenfor: false }, ...brevene.slice(1)] : brevene, ['fristkrav', 'fristsvar', 'aksept']);
    vis(`4 før innsigelsen, svaret ${herfra ? 'fra løsningen' : 'lagt til'}`, r, 'frist');
    if (!('s' in r)) continue;
    r.s.settDagen(30);
    const varsel = r.u.spor.frist.varsler['33.4']!.id;
    const innsigelse = { type: 'brev', svar: [svaret('frist', varsel, { varslet_i_tide: false }, {}, null)], ...SOM_BREV, sendt: '2026-10-04', dokumentasjon: [randomUUID()] };
    const brudd = r.s.avvist('BH', innsigelse);
    if (!brudd) r.s.send('BH', innsigelse, true);
    linjer.push(`    etter innsigelsen av 4. oktober: ${brudd ? `AVVIST ${brudd}` : ''} enighet ${JSON.stringify(r.s.u().spor.frist.enighet?.grunnlag.utfall)}, vurderingen: ${r.s.u().spor.frist.gjeldendeSvar?.beslutningsgrunnlag.linje}`);
  }

  const s60 = { ...s80, navn: 'svar 60', tall: 60000 };
  proev('5 to svar samme dag, 80 sist', [k100, s60, s80]);
  proev('5 to svar samme dag, 60 sist', [k100, s60, s80], ['krav 100', 'svar 80', 'svar 60']);

  const seks = proev('6 aksept av et erstattet svar, med eldre dato', [
    k100, { ...s80, dag: 4 }, { ...s80, navn: 'svar 40', tall: 40000, dag: 6 }, b('aksept', 5, 'aksept', 'vederlag', 'svar 80'),
  ]);
  if ('u' in seks) linjer.push(`    enighet om det eldre svaret: ${JSON.stringify(seks.u.spor.vederlag.enigheterOmEldreSvar.map((e) => e.grunnlag.utfall.beloep))}`);

  const sju = [k100, b('avslag', 5, 'svar', 'forhold', 'start', { resultat: 'avslått' }), b('aksept av avslaget', 7, 'aksept', 'forhold', 'avslag'), { ...s80, dag: 9 }];
  proev('7 svar etter godtatt avslag, svaret sist', sju);
  proev('7 svar etter godtatt avslag, aksepten sist', sju, ['krav 100', 'avslag', 'svar 80', 'aksept av avslaget']);
  const aatte = [
    b('fristkrav', 3, 'krav', 'frist', null, { tall: 30 }), b('svar med innsigelse', 5, 'svar', 'frist', 'fristkrav', { tall: 20, varselet: 'for sent' }),
    b('ny versjon', 8, 'krav', 'frist', null, { tall: 40 }), b('hele kravet', 10, 'svar', 'frist', 'ny versjon', { tall: 40, varselet: 'taust' }),
  ];
  proev('8 innsigelse i svar på forrige versjon, i rekkefølge', aatte, undefined, 'frist');
  proev('8 innsigelse i svar på forrige versjon, lagt til før det siste svaret', aatte, ['fristkrav', 'ny versjon', 'svar med innsigelse', 'hele kravet'], 'frist');
  proev('8 innsigelse i svar på forrige versjon, lagt til sist', aatte, ['fristkrav', 'ny versjon', 'hele kravet', 'svar med innsigelse'], 'frist');
  const ni = [aatte[0]!, aatte[1]!, aatte[2]!, aatte[3]!];
  const r9 = ['ny versjon', 'fristkrav', 'svar med innsigelse', 'hele kravet'];
  proev('9 som 8, men det første kravet legges til etter det nye', ni, r9, 'frist');
  // Byggherren kan i stedet legge innsigelsen til som et svar bare på varselet.
  const uten = kjoer([aatte[0]!, aatte[2]!], ['ny versjon', 'fristkrav']);
  if ('s' in uten) {
    uten.s.settDagen(30);
    const innsigelse = { type: 'brev', svar: [svaret('frist', uten.u.spor.frist.varsler['33.4']!.id, { varslet_i_tide: false }, {}, null)], ...SOM_BREV, sendt: '2026-10-05', dokumentasjon: [randomUUID()] };
    linjer.push(`${process.env.KJERNEMODUS ?? 'av'} | 9 innsigelsen lagt til som svar bare på varselet | ${uten.s.avvist('BH', innsigelse) ?? 'godtatt'}`);
  }
  process.stdout.write(`\n${linjer.join('\n')}\n`);
});
