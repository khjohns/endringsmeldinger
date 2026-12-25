/**
 * Kjører forløpene modellen i Lean har skrevet (`forloep.sh`), og sammenligner hvert steg: om hendelsen avvises, og
 * utfallet når den er tatt imot. Bruk: node mot-modellen.ts <fil.jsonl> …  Med PROEVE=<regel> brytes en regel med vilje.
 */
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import {
  kanSendes,
  ordrenKanGis,
  sakenEtter,
  sakenEtterOrdren,
  TOM_SAK,
  type Sak,
} from './kansendes.ts';
import type { Brev, Ordre } from './typer.ts';
import { utfallet } from './utfall.ts';

type Hendelse = { brev: Brev } | { dokument: Brev } | { ordre: Ordre };
type Linje = {
  sett: string;
  nr: number;
  etter: number | null;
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
const tekst = (x: unknown) => JSON.stringify(sortert(x));

let feil = 0;
for (const fil of process.argv.slice(2)) {
  const saker = new Map<string, Sak>();
  let linjer = 0;
  let avviste = 0;
  let ulike = 0;
  for await (const rad of createInterface({ input: createReadStream(fil) })) {
    if (!rad) continue;
    const l = JSON.parse(rad) as Linje;
    linjer++;
    const foer = l.etter === null ? TOM_SAK : saker.get(`${l.sett}/${l.etter}`);
    if (!foer) throw new Error(`${l.sett} ${l.nr}: mangler linje ${l.etter}`);
    const saken = steg(foer, l.hendelse);
    if (l.avvist) avviste++;
    const likt =
      l.avvist || !saken
        ? l.avvist === !saken
        : tekst(utfallet(saken.stillingen, saken.varsletSiden, saken.begynt)) === tekst(l.utfall);
    if (!likt && ulike++ < 3)
      console.log(
        'ULIK',
        l.sett,
        l.nr,
        l.avvist ? 'skal avvises' : saken ? 'annet utfall' : 'skal tas imot',
        rad.slice(0, 1500)
      );
    if (saken) saker.set(`${l.sett}/${l.nr}`, saken);
  }
  console.log(
    `${fil.split('/').at(-1)}: ${linjer} hendelser, ${avviste} avvist av modellen, ${ulike} ulike`
  );
  feil += ulike;
}
process.exitCode = feil ? 1 : 0;
