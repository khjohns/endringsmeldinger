/**
 * Leser de lagrede sakene i repoet med dagens kjerne og med den lille utfallsdelen (`utfall.ts`), etter hvert dokument i
 * journalen, og teller sakene der stillingen blir en annen. Bare KOE-saker. Beløpene er ikke sammenlignet, bare hvilket
 * krav og svar som gjelder, om det er sammenfall, om det er betinget, og om saken er avsluttet.
 * Bruk: node mot-kjernen.ts
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { erRegistrert, lesJournal } from '../../../../kjerne/format/leser.ts';
import { sammenfallet } from '../../../../kjerne/frosset/standpunkt.ts';
import { utled } from '../../../../kjerne/sakstyper/register.ts';
import type { Dokument, Journalrad, Krav, Svar } from '../../../../kjerne/typer.ts';
import { avsluttetAvTe } from '../../../../kjerne/utledning/predikater.ts';
import { KJERNE } from '../../../../kjerne/versjon.ts';
import type { Brev, Kravpost, Oppgjoer, Standpunkt, Stillingen, Tilfeller } from './typer.ts';
import { avklart, avsluttet, etter, etterOrdren, NY_SAK, sammenfall } from './utfall.ts';

const rot = resolve(fileURLToPath(import.meta.url), '../../../../../docs/domenetabell');
type Saksjournal = { navn: string; rader: Journalrad[] };
const linjer = (fil: string): Saksjournal[] =>
  readFileSync(`${rot}/journalsett/${fil}`, 'utf8')
    .split('\n')
    .filter(Boolean)
    .flatMap((l) => {
      const { forloep, saker } = JSON.parse(l) as {
        forloep: string;
        saker: Record<string, Journalrad[]>;
      };
      return Object.entries(saker).map(([kode, rader]) => ({ navn: `${forloep} ${kode}`, rader }));
    });

/** Uten beløp: posten er kravet, og svaret er kravet (1), noe mindre (0) eller en innsigelse foran. */
const POST = (id: string): Kravpost => ({
  navn: id as unknown as number,
  oppgjoer: 1,
  saerskilt: false,
  varsler: [],
});

function svaret(s: Svar): Tilfeller<Oppgjoer> {
  // V8: innsigelsen etter 34.4 er en merknad.
  const uten = s.standpunkter.filter((p) => !(p.art === 'rettidighet' && p.hjemmel === '34.4'));
  const fullt = sammenfallet({ ...s, standpunkter: uten }, s.beslutningsgrunnlag.virkninger, []);
  return { hvis: [], ellers: fullt ? 1 : 0 };
}
function forholdet(s: Svar): Tilfeller<Standpunkt> {
  const f = s.standpunkter.find((p) => p.art === 'forhold');
  const r = f?.art === 'forhold' ? f.resultat : 'avslaatt';
  const ellers: Standpunkt = r === 'paalegg_frafalt' ? 'frafalt' : r;
  const forSent = s.standpunkter.some((p) => p.art === 'rettidighet' && !p.iTide);
  return { hvis: forSent ? [{ innsigelse: { forSent: 'p32_2' }, svar: 'avslaatt' }] : [], ellers };
}

function tilBrev(d: Dokument, krav: Map<string, Krav>, svar: Map<string, Svar>): Brev[] {
  const te: Record<string, unknown> = {};
  const bh: Record<string, unknown> = {};
  const slag = { vederlag: 'vederlaget', frist: 'fristen' } as const;
  for (const k of d.krav)
    if (k.spor === 'forhold')
      te.forholdet = { paaberoper: { grunn: 'sviktEllerAnnet', dato: 0, varsler: [] } };
    else te[slag[k.spor]] = { krever: [POST(k.id)], trekkerKravposter: [], viserTil: [], selvVarsel: false };
  for (const u of d.utsagn) {
    if (u.art === 'trekk') {
      const k = krav.get(u.gjelder)!;
      if (k.spor === 'forhold') te.forholdet = 'trekker';
      else te[slag[k.spor]] = 'trekker';
    }
    if (u.art === 'aksept') {
      const s = svar.get(u.gjelder)!;
      if (s.spor === 'forhold') te.forholdet = 'godtarAvslaget';
      else te[slag[s.spor]] = 'godtar';
    }
  }
  for (const s of d.svar) {
    if (s.bareVarselet || !krav.has(s.gjelder)) continue;
    if (s.spor === 'forhold') bh.forholdet = forholdet(s);
    else bh[slag[s.spor]] = [svaret(s)];
  }
  const tomt = { nr: 0, dato: 0, datoer: [], forholdet: null, vederlaget: null, fristen: null };
  const varsler = d.utsagn
    .filter((u) => u.art === 'varsel')
    .map(() => ({ punkt: 'p33_4', gjelder: 0 }));
  return [
    ...(Object.keys(te).length || varsler.length
      ? [{ ...tomt, fra: 'TE', varsler, svarerPaa: [], ...te } as unknown as Brev]
      : []),
    ...(Object.keys(bh).length
      ? [{ ...tomt, fra: 'BH', omVarsler: [], spoer: false, ...bh } as unknown as Brev]
      : []),
  ];
}

const kort = (s: Stillingen, begynt: boolean) => {
  const f = avklart(s.forhold);
  const spor = (x: Stillingen['fristen']) =>
    !x.krav
      ? 'ikke krevd'
      : !x.svar
        ? 'ubesvart'
        : sammenfall(x)
          ? f
            ? 'sammenfall'
            : 'betinget'
          : 'besvart';
  return {
    forholdet: f ? 'avklart' : 'ikke avklart',
    vederlaget: spor(s.vederlaget),
    fristen: spor(s.fristen),
    avsluttet: avsluttet(s, begynt),
  };
};

const saker = [...linjer('1651.jsonl'), ...linjer('3280.jsonl')];
const teller = { saker: 0, steg: 0, avsluttet: 0 };
const ulike = new Map<string, string[]>();
for (const { navn, rader } of saker) {
  const journal = lesJournal(rader, KJERNE.leserformat);
  if (journal.some((h) => h.art === 'sak' && !JSON.stringify(h).includes('krav_om_endringsordre')))
    continue;
  teller.saker++;
  const dok = journal.flatMap((h) => (h.art === 'dokument' ? [h.dokument] : []));
  const krav = new Map(dok.flatMap((d) => d.krav.map((k) => [k.id, k] as const)));
  const svar = new Map(dok.flatMap((d) => d.svar.map((s) => [s.id, s] as const)));
  let ny = NY_SAK;
  let begynt = false;
  let medDokument = false;
  // 59 B: Brev kjernen tar imot etter at påberopelsen er trukket eller avslaget godtatt. De hører til i en ny sak.
  let etterAvslutningen = false;
  for (const [i, h] of journal.entries()) {
    if (h.art === 'henvisning') ny = etterOrdren(ny, { paaPapir: true, fristen: [] }); // svaret på forholdet er ikke med (spørsmål)
    if (h.art !== 'dokument') continue;
    const d = h.dokument;
    if (erRegistrert(d.opplysninger)) {
      medDokument ||=
        d.krav.length + d.svar.length > 0 ||
        d.utsagn.some((u) => u.art === 'aksept' || u.art === 'trekk' || u.art === 'varsel');
    } else
      for (const b of tilBrev(d, krav, svar)) {
        if (avsluttet(ny, begynt) && !ny.ordre) {
          etterAvslutningen = true;
          continue;
        }
        begynt ||= !!b.forholdet;
        ny = etter(ny, b);
      }
    if (!ny.forhold.paaberopt && !dok.some((x) => x.krav.some((k) => k.spor === 'forhold')))
      continue;
    const u = utled(journal.slice(0, i + 1), KJERNE.regler);
    if (!u.forstaatt) continue;
    teller.steg++;
    const sporet = (n: 'vederlag' | 'frist') => {
      const s = u.spor[n];
      if (!s.gjeldendeKrav) return 'ikke krevd';
      if (s.enighet) return u.forholdAvklart ? 'sammenfall' : 'betinget';
      return s.gjeldendeSvar ? 'besvart' : 'ubesvart';
    };
    const gammel = {
      forholdet: u.forholdAvklart ? 'avklart' : 'ikke avklart',
      vederlaget: sporet('vederlag'),
      fristen: sporet('frist'),
      avsluttet: avsluttetAvTe(u),
    };
    const denNye = kort(ny, begynt);
    if (!ny.forhold.paaberopt && !u.spor.forhold.krav.length) denNye.avsluttet = gammel.avsluttet;
    for (const felt of Object.keys(gammel) as (keyof typeof gammel)[])
      if (gammel[felt] !== denNye[felt]) {
        const n = `${etterAvslutningen ? '59 B' : medDokument ? 'dokument' : 'bare brev'}: ${felt} ${gammel[felt]} → ${denNye[felt]}`;
        const l = ulike.get(n) ?? ulike.set(n, []).get(n)!;
        if (!l.includes(navn)) l.push(navn);
      }
  }
  if (avsluttet(ny, begynt)) teller.avsluttet++;
}
const berørt = (type: string) =>
  new Set([...ulike].flatMap(([n, l]) => (n.startsWith(type) ? l : []))).size;
console.log(
  `${teller.saker} KOE-saker, ${teller.steg} steg, ${teller.avsluttet} saker der påberopelsen er trukket eller avslaget godtatt`
);
console.log(
  `Saker med et annet utfall: ${berørt('dokument')} med et dokument som virker i dag, ${berørt('59 B')} der det kommer brev etter et trekk eller et godtatt avslag (59 B, kjent), ${berørt('bare brev')} med bare brev`
);
for (const [n, l] of [...ulike].sort((a, b) => b[1].length - a[1].length))
  console.log(
    String(l.length).padStart(4),
    n,
    process.argv.includes('--navn') ? l.slice(0, 8).join(', ') : ''
  );
