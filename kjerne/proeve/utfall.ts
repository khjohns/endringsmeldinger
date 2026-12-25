/**
 * Utfallsdelen: `etter` tar stillingen og ett brev, og ikke noe annet. Et `Dokument` er ikke et
 * `Brev`, så det kan ikke nå hit (OV-U150 punkt 1). Vederlaget og fristen følger de samme reglene.
 * Prøvekode.
 */
import {
  akseptI,
  fristkravI,
  fristsvarI,
  vederlagskravI,
  vederlagssvarI,
  type Aksept,
  type Brev,
  type Enighet,
  type Forholdssvar,
  type Fristkrav,
  type Fristpost,
  type Fristsvar,
  type ID,
  type Ingenting,
  type OmDagene,
  type OmVederlaget,
  type Paaberopelse,
  type Standpunkt,
  type Vederlagskrav,
  type Vederlagspost,
  type Vederlagssvar,
} from './format.ts';

export interface Sporstilling<K, S> {
  krav: K | null;
  svar: S | null;
  aksept: Aksept | null;
  /** Totalentreprenøren har godtatt et svar på det samme kravet før (P12). */
  har_godtatt: boolean;
}
export interface Stilling {
  forhold: { paaberopt: Paaberopelse | null; svar: Forholdssvar | null };
  vederlag: Sporstilling<Vederlagskrav, Vederlagssvar>;
  frist: Sporstilling<Fristkrav, Fristsvar>;
}
const TOMT = { krav: null, svar: null, aksept: null, har_godtatt: false };
export const NY_SAK: Stilling = {
  forhold: { paaberopt: null, svar: null },
  vederlag: TOMT,
  frist: TOMT,
};

function sporetEtter<K, S extends { id: ID }>(
  s: Sporstilling<K, S>,
  krav: K | undefined,
  svar: S | undefined,
  aksept: Aksept | undefined
): Sporstilling<K, S> {
  if (krav) return { ...TOMT, krav };
  if (svar) return { ...s, svar, aksept: null };
  return aksept && aksept.gjelder === s.svar?.id ? { ...s, aksept, har_godtatt: true } : s;
}

export function etter(s: Stilling, b: Brev): Stilling {
  const paaberopt = b.krav?.find((k): k is Paaberopelse => k.spor === 'forhold');
  const omForholdet = b.svar?.find((x): x is Forholdssvar => x.spor === 'forhold');
  return {
    forhold: {
      paaberopt: paaberopt ?? s.forhold.paaberopt,
      svar: omForholdet ?? s.forhold.svar,
    },
    vederlag: sporetEtter(s.vederlag, vederlagskravI(b), vederlagssvarI(b), akseptI(b)),
    frist: sporetEtter(s.frist, fristkravI(b), fristsvarI(b), akseptI(b)),
  };
}

/** Det som gjelder når totalentreprenøren godtar svaret: innsigelsen som står først, fører fram (P12). */
export const foerst = <G>(t: Standpunkt<G>): G | Ingenting => t.ledd?.[0].godkjenner ?? t.ellers;

export const forholdetErAvklart = (s: Stilling): boolean => {
  const svar = s.forhold.svar;
  if (!svar) return false;
  const g = foerst(svar);
  return 'resultat' in g && g.resultat !== 'avslaatt';
};

/** Kronene eller dagene, og `null` for en oppgjørsform. */
export function tallet(g: OmVederlaget | OmDagene | Ingenting): number | null {
  if ('ingenting' in g) return 0;
  if ('beloep' in g) return g.beloep;
  if ('dager' in g) return g.dager;
  return 'deler' in g ? g.deler.reduce((n, d) => n + d.dager, 0) : null;
}
export const krevd = (p: Vederlagspost | Fristpost): number | null =>
  'dager' in p ? p.dager : p.oppgjoersform === 'tilbud' ? p.beloep : null;

export const godkjennerPosten = (
  p: Vederlagspost | Fristpost,
  t: Standpunkt<OmVederlaget | OmDagene>
): boolean => {
  if (t.ledd || 'ingenting' in t.ellers) return false;
  const g = t.ellers;
  const krevde = krevd(p);
  if (krevde !== null) return tallet(g) === krevde;
  if ('dager' in p || !('oppgjoersform' in g) || g.oppgjoersform !== p.oppgjoersform) return false;
  return p.oppgjoersform !== 'enhetspriser' || !p.justert || ('justert' in g && !!g.justert);
};

/** Det en godtakelse av `svar` gir for hver kravpost eller frist. Fryses i brevet når det sendes. */
export const enigheten = (
  krav: Vederlagskrav | Fristkrav,
  svar: Vederlagssvar | Fristsvar
): [Enighet, ...Enighet[]] =>
  krav.poster.map((p): Enighet => {
    const poster: ({ post: ID } & Standpunkt<OmVederlaget | OmDagene>)[] = svar.poster;
    const t = poster.find((x) => x.post === p.id)!;
    const enige_om = foerst(t);
    const rest = (krevd(p) ?? 0) - (tallet(enige_om) ?? 0);
    return {
      post: p.id,
      enige_om,
      ...(krevd(p) !== null && rest > 0
        ? { gitt_opp: krav.spor === 'frist' ? { dager: rest } : { beloep: rest } }
        : {}),
      ...(t.ledd ? { godtar: t.ledd[0].innsigelser } : {}),
    };
  }) as [Enighet, ...Enighet[]];

export type Utfall =
  | { sammenfall: false }
  | { sammenfall: true; grunn: 'godtatt' | 'godkjent'; poster: Enighet[]; sum: number };

const utfallet = (grunn: 'godtatt' | 'godkjent', poster: Enighet[]): Utfall => ({
  sammenfall: true,
  grunn,
  poster,
  sum: poster.reduce((n, e) => n + (tallet(e.enige_om) ?? 0), 0),
});

/** Sammenfallet. Etter en godtakelse leses det av brevet, og regnes ikke på nytt (MM-U50). */
export function sammenfallet({
  krav,
  svar,
  aksept,
  har_godtatt,
}: Stilling['vederlag'] | Stilling['frist']): Utfall {
  if (!krav || !svar) return { sammenfall: false };
  if (aksept) return utfallet('godtatt', aksept.utfall);
  return svar.godkjenner_alt && !har_godtatt
    ? utfallet('godkjent', enigheten(krav, svar))
    : { sammenfall: false };
}
export const vederlaget = (s: Stilling): Utfall => sammenfallet(s.vederlag);
export const fristen = (s: Stilling): Utfall => sammenfallet(s.frist);
