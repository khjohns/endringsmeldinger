/**
 * Del 1 og 2 av prøven. Sender forløpene i én fil fra modellen gjennom dagens kjerne, og prøver etter hvert brev:
 * 1. om modellen og kjernen har det samme utfallet, og om teksten i blanketten sier det kjernen og modellen har;
 * 2. om to blanketter med den samme teksten kan ha ulikt utfall (samles av `samle.ts`).
 * Bruk: node proev.ts <fil.jsonl> <utmappe>. Med PROEVE=<feil> endres teksten med vilje, se `medFeil`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import type { Journalrad } from '../../../kjerne/typer.ts';
import { blanketten, KanIkkeOversettes, Kjernesak, sendBrevet, type Data } from './kjernen.ts';
import { lesSvaret } from './lesbrev.ts';
import { kjernensSvar, kjernensUtfall, modellensLedd, modellensUtfall, ulikheter, type Utfallet } from './utfallet.ts';

const [fil, ut] = process.argv.slice(2) as [string, string];
const sett = basename(fil, '.jsonl');
const DATO = /\d{1,2}\. [a-z]+ 2026/g;
const BREV = /(?:[Bb]rev )?(?:K201-KOE-017-0*|(?<=[Bb]rev ))(\d+) av (\d{1,2}\. [a-z]+ 2026)/g;

/** Teksten uten datoer, brevnumre og beløp: like verdier får like navn, i den rekkefølgen de står. */
export function navnloes(tekst: string): { tekst: string; navn: Map<string, string> } {
  const navn = new Map<string, string>();
  const nytt = (slag: string, v: string) => {
    if (!navn.has(v)) navn.set(v, `${slag}${[...navn.values()].filter((x) => x.startsWith(slag)).length + 1}`);
    return navn.get(v)!;
  };
  const t = tekst
    .replace(BREV, (_, n) => `brev ${nytt('N', `brev ${n}`)}`)
    .replace(DATO, (d) => nytt('D', d))
    .replace(/\d[\d ]*(?= kr)/g, (b) => (b === '0' ? b : nytt('B', `${b.replaceAll(' ', '')} kr`)))
    .replace(/\d+(?= dager)/g, (d) => (d === '0' ? d : nytt('F', `${d} dager`)));
  return { tekst: t, navn };
}
const medNavn = (o: unknown, navn: Map<string, string>) =>
  JSON.stringify(o).replace(/\d+ (?:kr|dager)/g, (v) => (/^0 /.test(v) ? v : (navn.get(v) ?? `${v} (står ikke i teksten)`)));

/** Feil lagt inn i teksten for å se om prøven finner dem. */
function medFeil(t: string): string {
  switch (process.env.PROEVE) {
    case 'beloep': // Det godkjente beløpet er skrevet feil.
      return t.replace(/(Godkjent beløp[^\n]* )4(00 000 kr)/, '$13$2');
    case 'innsigelse': // En innsigelse mangler i brevet.
      return t.replace(/\nVarselet punkt 33\.4 Byggherren gjør gjeldende[^\n]*/, '');
    case 'vilkaar': // Vilkåret for svaret mangler.
      return t.replace(/\nDel [\d, og]+ gjelder bare dersom [^\n]*/, '').replace(/ hvis varselet etter punkt 34\.1\.2 kom i tide/g, '');
    case 'tabell':
      return t.replace(/(P1\t[^\t\n]*\t[\d ]+ kr\t)[\d ]+ kr/, '$1500 000 kr');
    case 'dato':
      return t.replace(/(brev \d+ av \d)\d?\. /, '$19. ');
    default:
      return t;
  }
}

type Funn = Map<string, { antall: number; eks: string }>;
const foer = (m: Funn, k: string, eks: string) => {
  const x = m.get(k) ?? { antall: 0, eks };
  x.antall++;
  m.set(k, x);
};
const teller = { hendelser: 0, sendt: 0, brev: 0, svarbrev: 0, svarLest: 0, krav: 0, henvisninger: 0 };
const ikkeOversatt: Funn = new Map();
const avvisninger: Funn = new Map();
const utfallUlikt: Funn = new Map();
const tekstUlik: Funn = new Map();
const indre: Funn = new Map();
const henvisningsfeil: Funn = new Map();
type Nivaa = Record<string, { eks: string; utfall: Record<string, string> }>;
const alene: Nivaa = {};
const medKildene: Nivaa = {};
const traaden: Nivaa = {};
/** Som de to over, men med utfallet i modellen, altså etter vedtakene om varslene. */
const aleneEtterVedtakene: Nivaa = {};
const medKildeneEtterVedtakene: Nivaa = {};
const legg = (n: Nivaa, tekst: string, utfall: string, eks: string) => {
  n[tekst] ??= { eks, utfall: {} };
  n[tekst]!.utfall[utfall] ??= eks;
};

type Brevet = { nr: number; dato: string; tekst: string; rad: Journalrad };
type Sak = { s: Kjernesak; brev: Brevet[] };
const saker = new Map<number, Sak>();
const norsk = (r: Journalrad) =>
  new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(r.tidsstempel));

/** Brevet og de brevene det viser til, også gjennom hverandre. */
function kildene(b: Brevet, alle: Brevet[]): Brevet[] {
  const med = new Set<Brevet>([b]);
  for (const x of med)
    for (const m of x.tekst.matchAll(BREV)) {
      const k = alle.find((y) => y.nr === +m[1]!);
      if (k) med.add(k);
    }
  return [...med];
}

/** Hva teksten sier om brevet den viser til, mot det brevet inneholder. */
function henvisningene(b: Brevet, alle: Brevet[], eks: string) {
  for (const m of b.tekst.matchAll(BREV)) {
    teller.henvisninger++;
    const k = alle.find((y) => y.nr === +m[1]!);
    if (!k) foer(henvisningsfeil, 'brevet finnes ikke', eks);
    else if (k.dato !== m[2]) foer(henvisningsfeil, `datoen er ${m[2]}, og brevet er fra ${k.dato}`, eks);
  }
}

for (const rad of readFileSync(fil, 'utf8').split('\n')) {
  if (!rad) continue;
  const l = JSON.parse(rad) as Data;
  const foerSaken = l.etter === null ? { s: new Kjernesak(), brev: [] } : saker.get(l.etter);
  if (!foerSaken) continue;
  teller.hendelser++;
  const eks = `${sett} ${l.nr}`;
  if (!l.hendelse.brev) {
    foer(ikkeOversatt, 'dokument' in l.hendelse ? 'et dokument lagt til' : 'en endringsordre', eks);
    continue;
  }
  const s = new Kjernesak(foerSaken.s);
  let r;
  try {
    r = sendBrevet(s, l.hendelse.brev);
  } catch (e) {
    if (!(e instanceof KanIkkeOversettes)) throw e;
    foer(ikkeOversatt, e.message, eks);
    continue;
  }
  if (l.avvist !== (r.art === 'avvist'))
    foer(avvisninger, l.avvist ? 'bare modellen avviser' : `bare kjernen avviser: ${(r as Data).regel}`, eks);
  if (l.avvist || r.art === 'avvist') continue;
  teller.sendt++;
  const u = s.u();
  const kjernen = kjernensUtfall(u);
  const modellen = modellensUtfall(l.utfall);
  for (const x of ulikheter(modellen, kjernen)) foer(utfallUlikt, `${x.felt}: modellen ${x.a}, kjernen ${x.b}`, eks);

  const nye: Brevet[] = r.rader.map((rad) => ({
    nr: rad.data.brevnummer as number,
    dato: norsk(rad),
    tekst: medFeil(blanketten(rad)),
    rad,
  }));
  const alle = [...foerSaken.brev, ...nye];
  for (const b of nye) {
    teller.brev++;
    henvisningene(b, alle, eks);
    const d = b.rad.data as Data;
    const sporene = new Set<string>();
    for (const sv of (d.svar ?? []) as Data[]) sporene.add(sv.spor);
    for (const k of (d.krav ?? []) as Data[]) sporene.add(k.spor);
    // Trekket og godtakelsen gjelder et element; sporet leses av modellens brev.
    const m = l.hendelse.brev;
    if (!sporene.size && m.fra === 'TE') {
      if (/trekker sitt krav|påberopelsen av/.test(b.tekst)) ['forhold', 'vederlag', 'frist'].forEach((x) => sporene.add(x));
      if (/justering av vederlaget/.test(b.tekst)) sporene.add('vederlag');
      if (/fristforlengelse/.test(b.tekst)) sporene.add('frist');
    }

    if (d.svar?.length) {
      teller.svarbrev++;
      const lest = lesSvaret(b.tekst);
      lest.indreFeil.forEach((f) => foer(indre, f, eks));
      for (const [slag, spor] of [['vederlaget', 'vederlag'], ['fristen', 'frist']] as const) {
        const svar = Object.values(u.spor[spor].svar).find((x) => x.dokument === b.rad.event_id);
        if (!svar) continue;
        teller.svarLest++;
        const krav = u.spor[spor].krav.find((k) => k.id === svar.gjelder)!;
        const faktisk = JSON.stringify(kjernensSvar(svar, krav));
        const teksten = JSON.stringify(lest[slag]?.map((p) => p.svar) ?? null);
        const modellens = JSON.stringify(m[slag].map((t: Data) => modellensLedd(t, slag)));
        if (teksten !== faktisk) foer(tekstUlik, `${slag}: teksten ${teksten}, kjernen ${faktisk}`, eks);
        if (faktisk !== modellens) foer(tekstUlik, `${slag}: modellen ${modellens}, kjernen ${faktisk}`, eks);
        const krevd = JSON.stringify(lest[slag]?.map((p) => p.krevd) ?? null);
        if (krevd !== JSON.stringify(kjernen[slag].krav)) foer(tekstUlik, `${slag}: krevd ${krevd}, kjernen ${JSON.stringify(kjernen[slag].krav)}`, eks);
      }
      if (m.forholdet && d.svar.some((x: Data) => x.spor === 'forhold')) {
        teller.svarLest++;
        const ventet = { svar: m.forholdet.ellers, forSent: m.forholdet.hvis.length > 0 };
        if (JSON.stringify(lest.forholdet) !== JSON.stringify(ventet)) foer(tekstUlik, `forholdet: teksten ${JSON.stringify(lest.forholdet)}, modellen ${JSON.stringify(ventet)}`, eks);
      }
    }
    if (d.krav?.length && d.krav[0].spor !== 'forhold') {
      teller.krav++;
      const spor = d.krav[0].spor === 'frist' ? 'fristen' : 'vederlaget';
      const lest = b.tekst.split('\n').flatMap((x) => {
        const v = /^P\d\t.*\t(Regningsarbeid|Justerte|Spesifisert)[^\t]*\t(.*)$/.exec(x) ?? /^\t(Nedsatt).*\t(.* kr)$/.exec(x);
        if (v && spor === 'vederlaget')
          return [v[1] === 'Regningsarbeid' ? 'regning' : v[1] === 'Justerte' ? 'justerte enhetspriser' : v[2]!.replaceAll(' ', '').replace('kr', ' kr')];
        const f = /^[^\t]+\t(\d+ dager)$/.exec(x);
        return f && spor === 'fristen' ? [f[1]!] : [];
      });
      if (JSON.stringify(lest) !== JSON.stringify(kjernen[spor].krav)) foer(tekstUlik, `kravet: teksten ${JSON.stringify(lest)}, kjernen ${JSON.stringify(kjernen[spor].krav)}`, eks);
    }

    // Del 2. Utfallet i det brevet gjelder.
    if (nye.indexOf(b) === nye.length - 1) {
      const virkningen = (x: Utfallet): Data => ({
        avsluttet: x.avsluttet,
        ...(sporene.has('forhold') ? { forholdet: x.forholdet } : {}),
        ...(sporene.has('vederlag') ? { vederlaget: x.vederlaget } : {}),
        ...(sporene.has('frist') ? { fristen: x.fristen } : {}),
      });
      const a = navnloes(b.tekst);
      const k = navnloes(kildene(b, alle).map((x) => x.tekst).join('\n=====\n'));
      legg(alene, a.tekst, medNavn(virkningen(kjernen), a.navn), eks);
      legg(medKildene, k.tekst, medNavn(virkningen(kjernen), k.navn), eks);
      legg(aleneEtterVedtakene, a.tekst, medNavn(virkningen(modellen), a.navn), eks);
      legg(medKildeneEtterVedtakene, k.tekst, medNavn(virkningen(modellen), k.navn), eks);
    }
  }
  legg(traaden, alle.map((b) => `${b.dato}\n${b.tekst}`).join('\n=====\n'), JSON.stringify(kjernen satisfies Utfallet), eks);
  saker.set(l.nr, { s, brev: alle });
}
const liste = (m: Funn) => [...m].sort((a, b) => b[1].antall - a[1].antall).map(([hva, x]) => ({ hva, ...x }));
writeFileSync(
  `${ut}/${sett}.json`,
  JSON.stringify({
    sett,
    teller,
    ikkeOversatt: liste(ikkeOversatt),
    avvisninger: liste(avvisninger),
    utfallUlikt: liste(utfallUlikt),
    tekstUlik: liste(tekstUlik),
    indre: liste(indre),
    henvisningsfeil: liste(henvisningsfeil),
    alene,
    medKildene,
    aleneEtterVedtakene,
    medKildeneEtterVedtakene,
    traaden: Object.fromEntries(Object.entries(traaden).filter(([, x]) => Object.keys(x.utfall).length > 1)),
    antallTraader: Object.keys(traaden).length,
  })
);
console.log(sett, JSON.stringify(teller), 'utfall ulikt', utfallUlikt.size, 'tekst ulik', tekstUlik.size, 'indre', indre.size, 'henvisninger', henvisningsfeil.size);
