/**
 * Kjører forløpene modellen i Lean har skrevet (`forloep.sh`), og sammenligner hvert steg: om hendelsen avvises, og
 * utfallet når den er tatt imot. Begynner en ny sak midt i et forløp, sammenlignes også det som følger med fra den gamle.
 * Bruk: node mot-modellen.ts <fil.jsonl eller fil.jsonl.gz>.
 */
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import {
  arven,
  INGEN_ARV,
  kanSendes,
  nySak,
  opplysningene,
  ordrenKanGis,
  sakenEtter,
  sakenEtterOrdren,
  TOM_SAK,
  varsleneVises,
  type Arv,
  type Sak,
} from './kansendes.ts';
import type { Brev, Ordre } from './typer.ts';
import { stengt, utfallet } from './utfall.ts';

type Hendelse = { brev: Brev } | { dokument: Brev } | { ordre: Ordre };
type Linje = {
  sett: string;
  nr: number;
  etter: number | null;
  /** Bare i en ny sak, der `etter` er `null` (59 B). */
  arv?: Arv;
  hendelse: Hendelse;
  avvist: boolean;
  utfall?: unknown;
};

/** `null` når hendelsen avvises. Et dokument når aldri utfallet. */
function steg(s: Sak, h: Hendelse): Sak | null {
  if ('dokument' in h) return s;
  if ('ordre' in h) return ordrenKanGis(s, h.ordre) ? sakenEtterOrdren(s, h.ordre) : null;
  return kanSendes(s, h.brev) ? sakenEtter(s, h.brev) : null;
}
const sortert = (x: unknown): unknown =>
  Array.isArray(x)
    ? x.map(sortert)
    : x && typeof x === 'object'
      ? Object.fromEntries(
          Object.entries(x)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => [k, sortert(v)])
        )
      : x;
/** Rekkefølgen på det som følger med, betyr ikke noe. */
const uordnet = (a: Arv) =>
  tekst({
    forespoersler: a.forespoersler,
    spurtIDokument: a.spurtIDokument,
    bygdPaa: [...new Set(a.bygdPaa.map(tekst))].sort(),
    varsler: a.varsler.map(tekst).sort(),
    brevene: a.brevene.map(tekst).sort(),
    // Den nyeste datoen står først.
    datoer: a.datoer,
  });
const tekst = (x: unknown) => JSON.stringify(sortert(x));

const treene = new Set(['en-post', 'to-poster', 'frister', 'krevd-foer', 'ny-sak', 'begge', 'tre-poster', 'justerte']);
let feil = 0;
for (const fil of process.argv.slice(2)) {
  const saker = new Map<string, Sak>();
  let linjer = 0;
  let avviste = 0;
  let ulike = 0;
  let nye = 0;
  const sist = new Map<string, Sak>();
  const lest = createReadStream(fil);
  const input = fil.endsWith('.gz') ? lest.pipe(createGunzip()) : lest;
  for await (const rad of createInterface({ input })) {
    if (!rad) continue;
    const l = JSON.parse(rad) as Linje;
    linjer++;
    const gammel = sist.get(l.sett);
    if (l.etter === null && gammel && stengt(gammel.stillingen, gammel.begynt)) {
      nye++;
      const arv = l.arv ?? INGEN_ARV;
      if (uordnet(arven(gammel)) !== uordnet(arv) && ulike++ < 3)
        console.log('ULIK arv', l.sett, l.nr, uordnet(arven(gammel)), uordnet(arv));
    }
    const foer = l.etter === null ? (l.arv ? nySak(l.arv) : TOM_SAK) : saker.get(`${l.sett}/${l.etter}`);
    if (!foer) throw new Error(`${l.sett} ${l.nr}: mangler linje ${l.etter}`);
    const saken = steg(foer, l.hendelse);
    if (l.avvist) avviste++;
    const likt =
      l.avvist || !saken
        ? l.avvist === !saken
        : tekst({
            ...utfallet(saken.stillingen, saken.begynt),
            forespurt: opplysningene(saken),
            varsleneVises: varsleneVises(saken),
          }) === tekst(l.utfall);
    if (!likt && ulike++ < 3)
      console.log(
        'ULIK',
        l.sett,
        l.nr,
        l.avvist ? 'skal avvises' : saken ? 'annet utfall' : 'skal tas imot',
        rad.slice(0, 1500)
      );
    if (saken) saker.set(`${l.sett}/${l.nr}`, saken);
    // De korte forløpene er et tre. De andre er en rekke.
    if (!treene.has(l.sett)) sist.set(l.sett, saken ?? foer);
  }
  console.log(
    `${fil.split('/').at(-1)}: ${linjer} hendelser, ${avviste} avvist av modellen, ${nye} nye saker, ${ulike} ulike`
  );
  feil += ulike;
}
process.exitCode = feil ? 1 : 0;
