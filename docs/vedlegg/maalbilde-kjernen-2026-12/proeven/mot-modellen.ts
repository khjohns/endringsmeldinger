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
  kravetViserTil,
  nySak,
  opplysningene,
  ordrenKanGis,
  sakenEtter,
  sakenEtterOrdren,
  TOM_SAK,
  type Arv,
  type Sak,
  type UtfyltBrev,
} from './kansendes.ts';
import type { Ordre, Slag } from './typer.ts';
import { stengt, utfallet } from './utfall.ts';

type Hendelse = { brev: UtfyltBrev } | { dokument: UtfyltBrev } | { ordre: Ordre };
type Linje = {
  sett: string;
  nr: number;
  etter: number | null;
  /** Bare i en ny sak, der `etter` er `null` (59 B). */
  arv?: Arv;
  hendelse: Hendelse;
  avvist: boolean;
  utfall?: ReturnType<typeof utfallet> & { forespurt: unknown; kravetViserTil: Record<Slag, unknown[]> };
};

/** `null` når hendelsen avvises. Et dokument når aldri utfallet. */
function steg(s: Sak, h: Hendelse): Sak | null {
  if ('dokument' in h) return s;
  if ('ordre' in h) return ordrenKanGis(s, h.ordre) ? sakenEtterOrdren(s, h.ordre) : null;
  return kanSendes(s, h.brev) ? sakenEtter(s, h.brev) : null;
}
/**
 * Ikke avgjort etter 83 A, og ikke i formatet: innsigelsen etter 34.3.3 uten at justerte enhetspriser er krevd, og merknaden etter 34.4 uten at
 * regningsarbeid er krevd. Modellen tar dem imot. Hendelsene med dem, og de som bygger på dem, hoppes over.
 */
function ikkeAvgjort(s: Sak, h: Hendelse): boolean {
  if (!('brev' in h) || h.brev.fra !== 'BH' || !h.brev.vederlaget) return false;
  return h.brev.vederlaget.poster.some((x, i) => {
    const krevd = s.stillingen.vederlaget.krav?.[i]?.oppgjoer;
    return ('mot34_3_3' in x && x.mot34_3_3 !== null && krevd !== 'justerteEnhetspriser' && krevd !== 'enhetspriser') || (x.merknad344 !== null && krevd !== 'regning');
  });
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
const uordnet = (a: Arv) => {
  const sortertListe = (x: unknown[]) => x.map(tekst).sort();
  // Den nyeste datoen for hvert dokument står først.
  return tekst({ ...a, bygdPaa: [...new Set(sortertListe(a.bygdPaa))], brevene: sortertListe(a.brevene), datoer: a.datoer });
};
const tekst = (x: unknown) => JSON.stringify(sortert(x));
/** Rekkefølgen på varslene kravet viser til, betyr heller ikke noe. */
const ordnet = (u: NonNullable<Linje['utfall']>) => {
  const { vederlaget, fristen } = u.kravetViserTil;
  return tekst({ ...u, kravetViserTil: [vederlaget, fristen].map((x) => x.map(tekst).sort()) });
};

let feil = 0;
for (const fil of process.argv.slice(2)) {
  const saker = new Map<string, Sak>();
  let linjer = 0;
  let avviste = 0;
  let ulike = 0;
  let nye = 0;
  const sist = new Map<string, Sak>();
  const hoppet = new Set<string>();
  const settene = new Map<string, number>();
  const hopp = (l: Linje) => {
    hoppet.add(`${l.sett}/${l.nr}`);
    settene.set(l.sett, (settene.get(l.sett) ?? 0) + 1);
    // Det som følger med til en ny sak, sammenlignes ikke etter dette.
    sist.delete(l.sett);
  };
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
    if (l.etter !== null && hoppet.has(`${l.sett}/${l.etter}`)) {
      hopp(l);
      continue;
    }
    const foer = l.etter === null ? (l.arv ? nySak(l.arv) : TOM_SAK) : saker.get(`${l.sett}/${l.etter}`);
    if (!foer) throw new Error(`${l.sett} ${l.nr}: mangler linje ${l.etter}`);
    if (!l.avvist && ikkeAvgjort(foer, l.hendelse)) {
      hopp(l);
      continue;
    }
    const saken = steg(foer, l.hendelse);
    if (l.avvist) avviste++;
    const likt =
      l.avvist || !saken
        ? l.avvist === !saken
        : ordnet({
            ...utfallet(saken.stillingen, saken.begynt),
            forespurt: opplysningene(saken),
            kravetViserTil: kravetViserTil(saken),
          }) === ordnet(l.utfall!);
    if (!likt && ulike++ < 3)
      console.log(
        'ULIK',
        l.sett,
        l.nr,
        l.avvist ? 'skal avvises' : saken ? 'annet utfall' : 'skal tas imot',
        rad.slice(0, 1500)
      );
    if (saken) saker.set(`${l.sett}/${l.nr}`, saken);
    // De korte forløpene er et tre. De andre er en rekke, der en ny sak følger den forrige.
    sist.set(l.sett, saken ?? foer);
  }
  console.log(
    `${fil.split('/').at(-1)}: ${linjer} hendelser, ${avviste} avvist av modellen, ${nye} nye saker, ${hoppet.size} hoppet over, ${ulike} ulike`
  );
  if (settene.size) console.log(`hoppet over: ${[...settene].map(([sett, n]) => `${sett} (${n})`).join(', ')}`);
  feil += ulike;
}
process.exitCode = feil ? 1 : 0;
