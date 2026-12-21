/**
 * Lesingen av et brev i blankettform i visningen (#3165): partens egen tekst, tekstene søket leter
 * i, og boksene arket deles i. Reglene for formen, BL-1 til BL-27, står i
 * `docs/design/prototyper/brevblankett.md`.
 */

import { deleneIBlanketten, tabelltekst, tekstenILeddene } from '#kjerne/innganger/blankett.ts';
import type {
  Avsnitt,
  Blankett,
  Blankettcelle,
  Blankettledd,
  Blankettrad,
  Blankettradrute,
  Blankettrute,
} from '#kjerne/typer.ts';

/** Rutene med rutene under kravpostene og fristene, i leserekkefølgen. */
const alleRutene = (ruter: readonly Blankettrute[]): Blankettradrute[] =>
  ruter.flatMap((r) => {
    if (r.art === 'post') return r.rad.ruter ?? [];
    if (r.art === 'tabell') return r.rader.flatMap((rad) => rad.ruter ?? []);
    return r.art === 'forutsetning' ? [] : [r];
  });

/** Partens egen tekst, med nøkkelen den har i kommandoen (`utdypninger`). */
export interface Partsteksten {
  noekkel: string | undefined;
  tekst: string;
}

/**
 * Partens egne tekster i avsnittet: i rutene i en blankett, og ellers utdypningen til punktet.
 */
export function partstekstene(
  a: Pick<Avsnitt, 'punkt' | 'utdypning' | 'oppbygning'>
): Partsteksten[] {
  if (a.oppbygning?.art === 'blankett')
    return alleRutene(a.oppbygning.ruter).flatMap((r) =>
      r.art === 'utdypning' ? r.tekster.map(({ noekkel, tekst }) => ({ noekkel, tekst })) : []
    );
  return a.utdypning === undefined ? [] : [{ noekkel: a.punkt, tekst: a.utdypning }];
}

/** Tekstdelene søket leter i, i leserekkefølgen. Et treff går aldri over to av dem. */
export const soekbareDeler = (
  a: Pick<Avsnitt, 'laast' | 'utdypning' | 'oppbygning'>
): (string | undefined)[] =>
  a.oppbygning?.art === 'blankett'
    ? deleneIBlanketten(a.oppbygning).map((d) =>
        typeof d === 'string' ? d : Array.isArray(d) ? tabelltekst(d) : d.partstekst
      )
    : [a.laast, a.utdypning];

/** Radene for kravposten eller fristen `noekkel` i delen. */
const radeneFor = (b: Blankett, noekkel: string): Blankettrad[] =>
  b.ruter
    .flatMap((r) => (r.art === 'post' ? [r.rad] : r.art === 'tabell' ? r.rader : []))
    .filter((rad) => rad.noekkel === noekkel);

/**
 * Det løsningen skriver i feltene i delen, uten ledetekstene, tallene og partens egen tekst. Med
 * `noekkel` bare feltene for den kravposten eller fristen.
 */
export const standpunktstekstene = (b: Blankett, noekkel?: string): string[] =>
  (noekkel === undefined
    ? alleRutene(b.ruter)
    : radeneFor(b, noekkel).flatMap((r) => r.ruter ?? [])
  ).flatMap((r) => (r.art === 'felt' ? [tekstenILeddene(r.tekst)] : []));

// ---------- Oppsettet på arket ----------

type Fotnotene = NonNullable<Extract<Blankettrute, { art: 'tabell' }>['fotnoter']>;

/**
 * En boks på arket. Fotnotene står under boksen med tabellen, og en kravpost i svaret har sin
 * egen boks.
 */
export type Boksen =
  | { art: 'ruter'; ruter: Blankettrute[]; fotnoter: Fotnotene }
  | { art: 'kravpost'; rad: Blankettrad };

/** Boksene delen deles i, i leserekkefølgen. Den første bærer overskriften. */
export function boksene(b: Blankett): Boksen[] {
  const ut: Boksen[] = [{ art: 'ruter', ruter: [], fotnoter: [] }];
  for (const rute of b.ruter) {
    if (rute.art === 'post' && rute.gjelder === 'kravpost') {
      ut.push({ art: 'kravpost', rad: rute.rad });
      continue;
    }
    let boks = ut.at(-1)!;
    if (boks.art === 'kravpost' || boks.fotnoter.length) {
      boks = { art: 'ruter', ruter: [], fotnoter: [] };
      ut.push(boks);
    }
    boks.ruter.push(rute);
    if (rute.art === 'tabell') boks.fotnoter = rute.fotnoter ?? [];
  }
  return ut;
}

const erTall = (l: Blankettledd) => l.art === 'beloep' || l.art === 'dager';
export const harTall = (ledd: readonly Blankettledd[]): boolean => ledd.some(erTall);

/** Om den første cellen er postnummeret alene, som «P1». Den står da i en egen smal kolonne. */
export const erPostnummer = (c: Blankettcelle | undefined): boolean =>
  !!c && /^P\d+$/.test(tekstenILeddene(c.tekst));

/**
 * Kolonnene med tall i en tabell med kravposter eller frister, som står til høyre. Den siste
 * kolonnen er alltid svaret eller det krevde, også når ingen av radene har et tall.
 */
export const tallkolonnene = (t: Extract<Blankettrute, { art: 'tabell' }>): boolean[] =>
  t.kolonner.map(
    (_, i) =>
      t.gjelder !== 'del' &&
      (i === t.kolonner.length - 1 || t.rader.some((r) => harTall(r.celler[i]?.tekst ?? [])))
  );

/** Ordene som er for lange for de smale kolonnene, med stedet de kan deles. */
const DELBARE: readonly [RegExp, string][] = [
  [/årsaks(?=sammenheng)/gi, '$&\u00ad'],
  [/vederlags(?=justering)/gi, '$&\u00ad'],
  [/frist(?=forlengelse)/gi, '$&\u00ad'],
  [/regnings(?=arbeid)/gi, '$&\u00ad'],
  [/enhets(?=priser)/gi, '$&\u00ad'],
  [/total(?=entreprenør)/gi, '$&\u00ad'],
];

/** Teksten med myke bindestreker, til ledetekstene og tabellcellene. */
export const delbar = (tekst: string): string =>
  DELBARE.reduce((t, [ord, med]) => t.replace(ord, med), tekst);

const SAMLET =
  /(\b[A-Z][A-Z\d]*(?:-[A-Z\d]+)*-\d+\b|\b[Bb]rev \d+\b|\bP\d+\b|\bNS[ \u00a0]8407\b|\bpunkt[ \u00a0]\d+(?:\.\d+)*|\b\d{1,3}(?:[ \u00a0]\d{3})*(?:,\d+)?[ \u00a0](?:kr|dager|dag)(?![a-zæøå]))/;

/**
 * Teksten delt så et beløp, et antall dager, et postnummer, et brevnummer, en
 * bestemmelse eller en kode holdes samlet ved linjeskift. Annenhver del, fra den andre, holdes samlet.
 */
export const holdtSammen = (tekst: string): string[] => tekst.split(SAMLET);
