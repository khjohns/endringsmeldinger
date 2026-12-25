/**
 * Del 3 av prøven. Velger blankettene leserne får, skriver dem med spørsmålene uten fasit, og fasiten for seg. Utvalget er laget med
 * en grådig dekning: neste blankett er den som har flest kjennetegn ingen av de valgte har. Godtakelsen sendes i kjernen, så svaret på
 * hva det betyr å godta, er regnet ut og ikke tolket.
 * Bruk: node utvalg.ts <mappa med .jsonl> <utmappe>
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { enighetensVirkning } from '../../../kjerne/utledning/predikater.ts';
import type { Journalrad } from '../../../kjerne/typer.ts';
import { blanketten, KanIkkeOversettes, Kjernesak, sendBrevet, type Data } from './kjernen.ts';
import { kjernensSvar, kjernensUtfall } from './utfallet.ts';

const [inn, ut] = process.argv.slice(2) as [string, string];
const ANTALL_FRA_BH = 30;
const NAVN: Data = { forhold: 'forholdet', vederlag: 'vederlag', frist: 'fristforlengelse' };

type Kandidat = { eks: string; kjennetegn: string[]; tekst: string; fasit: Data };
const kandidater: Kandidat[] = [];
const fraTe: Record<string, Kandidat[]> = { godtar: [], godtarMedKilden: [], forhold: [], krav: [] };

export function visning(r: Journalrad): string {
  const d = r.data as Data;
  const fra = r.aktor_rolle === 'TE' ? 'Totalentreprenøren' : 'Byggherren';
  const til = r.aktor_rolle === 'TE' ? 'byggherren' : 'totalentreprenøren';
  const dato = new Intl.DateTimeFormat('nb-NO', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(r.tidsstempel));
  return [
    `Brev: ${d.merking}  Dato: ${dato}`,
    `Fra: ${fra}  Til: ${til}`,
    `Tittel: ${d.brevtittel}`,
    '',
    blanketten(r)
      .replace(/\n\n/g, '\n')
      .replaceAll('\t', ' | ')
      .replace(/^(Total|Byggherrens begrunnelse\.|Totalentreprenørens begrunnelse\.)$/gm, '(Begrunnelsen er utelatt.)'),
  ].join('\n');
}

const verdi = (t: string[]) => t[0]!.split(' → ')[1]!;
/** Er partene enige om 0 for hver post, spør vi ikke om det er betinget: totalentreprenøren får ikke noe uansett. */
const faarIngenting = (v: string[]) => v.every((x) => x.startsWith('0 '));
const ellers = (t: string[]) => t.find((x) => x.startsWith('ellers'))!.split(' → ')[1]!;

function fasiten(s: Kjernesak, r: Journalrad): Data {
  const u = s.u();
  const svarene = (r.data as Data).svar as Data[];
  const fasit: Data = { forholdet: 'ikke besvart', varsel_32_2_for_sent: 'nei', krav: [] };
  for (const sv of svarene) {
    if (sv.spor === 'forhold') {
      const f = u.spor.forhold.svar.find((x) => x.dokument === r.event_id)!;
      const st = f.standpunkter.find((p) => p.art === 'forhold') as Data;
      fasit.forholdet = ({ godkjent: 'godkjent', avslaatt: 'avslått', paalegg_frafalt: 'pålegget frafalt' } as Data)[st.resultat];
      if (f.standpunkter.some((p) => p.art === 'rettidighet' && !p.iTide)) fasit.varsel_32_2_for_sent = 'ja';
      continue;
    }
    const spor = sv.spor as 'vederlag' | 'frist';
    const x = u.spor[spor];
    const svar = x.gjeldendeSvar!;
    const t = kjernensSvar(svar, x.gjeldendeKrav!);
    const enige = !!x.enighet;
    const etter = new Kjernesak(s);
    if (!enige) {
      const a = etter.send('TE', { type: 'aksept', spor, svar: svar.id, regelversjon: svar.beslutningsgrunnlag.regelversjon }, 60);
      if (!Array.isArray(a)) throw new Error(a.melding);
    }
    const eu = etter.u();
    fasit.krav.push({
      gjelder: NAVN[spor],
      punkter: [...new Set(t.flatMap((p) => p.filter((y) => !/^(ellers|merknad)/.test(y)).map((y) => y.split(' → ')[0])))],
      merknad_34_4: t.some((p) => p.some((y) => y.startsWith('merknad'))),
      poster: t.map((p) => ({ innsigelsene_foerer_frem: verdi(p), ingen_foerer_frem: ellers(p) })),
      godtar: t.map(verdi),
      betinget_av_forholdet: enighetensVirkning(eu, spor) === 'betinget' && !faarIngenting(t.map(verdi)) ? 'ja' : 'nei',
      enige_allerede: enige ? 'ja' : 'nei',
    });
  }
  return fasit;
}

for (const fil of readdirSync(inn).filter((f) => f.endsWith('.jsonl')).sort()) {
  const saker = new Map<number, { s: Kjernesak; rader: Journalrad[] }>();
  // De tre første nivåene holder til utvalget.
  const linjer = readFileSync(`${inn}/${fil}`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Data);
  const nivaa = new Map<number, number>();
  for (const l of linjer) {
    const n = l.etter === null ? 0 : (nivaa.get(l.etter) ?? 99) + 1;
    nivaa.set(l.nr, n);
    if (n > 3 || l.avvist || !l.hendelse.brev) continue;
    if (n === 3 && l.nr % 5) continue;
    const foer = l.etter === null ? { s: new Kjernesak(), rader: [] } : saker.get(l.etter);
    if (!foer) continue;
    const s = new Kjernesak(foer.s);
    let r;
    try {
      r = sendBrevet(s, l.hendelse.brev);
    } catch (e) {
      if (e instanceof KanIkkeOversettes) continue;
      throw e;
    }
    if (r.art === 'avvist') continue;
    const rader = [...foer.rader, ...r.rader];
    saker.set(l.nr, { s, rader });
    const rad = r.rader.at(-1)!;
    const d = rad.data as Data;
    const eks = `${fil.replace('.jsonl', '')} ${l.nr}`;
    if (d.svar?.length && r.rader.length === 1) {
      const fasit = fasiten(s, rad);
      if (fasit.krav.some((k: Data) => k.poster.some((p: Data) => p.ingen_foerer_frem === 'ber om tilbud'))) continue;
      const tekst = visning(rad);
      const u = s.u();
      kandidater.push({
        eks,
        tekst,
        fasit,
        kjennetegn: [
          `forholdet ${fasit.forholdet} ${fasit.varsel_32_2_for_sent}`,
          ...fasit.krav.flatMap((k: Data) => [
            `${k.gjelder}: ${k.punkter.join('+') || 'ingen innsigelse'}`,
            `${k.gjelder}: ${k.poster.length} poster, innsigelser ${k.punkter.length > 0}, forholdet ${u.forholdAvklart}`,
            `${k.gjelder}: enige ${k.enige_allerede}, betinget ${k.betinget_av_forholdet}`,
            ...(k.merknad_34_4 ? ['merknad 34.4'] : []),
            ...k.poster.map((p: Data) => `verdi ${p.ingen_foerer_frem.replace(/^[1-9].* /, 'n ')}`),
          ]),
          ...(/gir opp/.test(tekst) ? ['gir opp en innsigelse'] : []),
          ...(/\*\*/.test(tekst) ? ['to fotnoter'] : []),
          ...(/Sammendrag/.test(tekst) ? ['sammendrag'] : []),
        ],
      });
    } else if (rad.aktor_rolle === 'TE') {
      const x = kjernensUtfall(s.u());
      const m = l.hendelse.brev;
      const k = { eks, tekst: visning(rad), kjennetegn: [], fasit: x as unknown as Data };
      const kilde = [...rader].reverse().find((y) => ((y.data as Data).svar as Data[] | undefined)?.some((v) => v.spor === 'vederlag'))!;
      if (m.vederlaget === 'godtar' && !m.fristen && x.vederlaget.svar?.length === 1) {
        fraTe.godtar!.push(k);
        fraTe.godtarMedKilden!.push({ ...k, tekst: `${visning(kilde)}\n\n----- Svaret fra totalentreprenøren -----\n\n${k.tekst}` });
      }
    }
  }
}

const valgt: Kandidat[] = [];
const dekket = new Map<string, number>();
while (valgt.length < ANTALL_FRA_BH) {
  const poeng = (k: Kandidat) => k.kjennetegn.reduce((n, x) => n + 1 / (1 + (dekket.get(x) ?? 0)) ** 2, 0) / Math.sqrt(k.kjennetegn.length);
  const best = kandidater.filter((k) => !valgt.some((v) => v.tekst === k.tekst)).reduce((a, b) => (poeng(b) > poeng(a) + 1e-9 ? b : a));
  valgt.push(best);
  best.kjennetegn.forEach((x) => dekket.set(x, (dekket.get(x) ?? 0) + 1));
}
const alleKjennetegn = new Set(kandidater.flatMap((k) => k.kjennetegn));
console.log(`${kandidater.length} kandidater, ${alleKjennetegn.size} kjennetegn, ${[...alleKjennetegn].filter((x) => dekket.has(x)).length} dekket`);

/** Tre par der totalentreprenøren godtar: med innsigelse, uten, og når forholdet er avslått. */
const par = [
  (x: Data) => x.vederlaget.svar[0].length === 1 && x.vederlaget.avklart && x.vederlaget.sammenfall[0] !== '0 kr',
  (x: Data) => x.vederlaget.svar[0][0].startsWith('34.1.2') && x.vederlaget.avklart,
  (x: Data) => x.vederlaget.svar[0][0].startsWith('34.1.2') && !x.vederlaget.avklart,
];
type Spoersmaal = Kandidat & { type: 'svar' | 'godtar' };
const tekster: Spoersmaal[] = [
  ...valgt.map((k) => ({ ...k, type: 'svar' as const })),
  ...['godtar', 'godtarMedKilden'].flatMap((n) =>
    par.map((p) => ({ ...fraTe[n]!.find((k) => p(k.fasit))!, type: 'godtar' as const }))
  ),
].map((k) =>
  k.type === 'godtar'
    ? { ...k, fasit: {
          godtar: k.fasit.vederlaget.sammenfall,
          betinget_av_forholdet: k.fasit.vederlaget.avklart || faarIngenting(k.fasit.vederlaget.sammenfall) ? 'nei' : 'ja',
        } }
    : k
);
mkdirSync(ut, { recursive: true });
// Rekkefølgen blandes likt hver gang, så like blanketter ikke står sammen.
const rekke = tekster.map((_, i) => i).sort((a, b) => ((a * 17) % tekster.length) - ((b * 17) % tekster.length));
const lagret = rekke.map((i, n) => ({ id: `T${String(n + 1).padStart(2, '0')}`, ...tekster[i]! }));
writeFileSync(`${ut}/blankettene.json`, JSON.stringify(lagret.map(({ id, type, tekst }) => ({ id, type, tekst })), null, 1));
writeFileSync(`${ut}/fasit.json`, JSON.stringify(lagret.map(({ id, type, eks, fasit }) => ({ id, type, eks, fasit })), null, 1));
