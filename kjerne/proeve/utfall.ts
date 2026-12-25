/**
 * Utfallsdelen: `etter` tar stillingen og ett brev, og ikke noe annet. Et `Dokument` er ikke et
 * `Brev`, så det kan ikke nå hit (OV-U150 punkt 1). Bare forholdet og vederlaget. Prøvekode.
 */
import {
  akseptI,
  vederlagskravI,
  vederlagssvarI,
  type Aksept,
  type Brev,
  type Enighet,
  type Forholdssvar,
  type ID,
  type Ingenting,
  type OmVederlaget,
  type Paaberopelse,
  type Standpunkt,
  type Vederlagskrav,
  type Vederlagspost,
  type Vederlagssvar,
} from './format.ts';

export interface Stilling {
  forhold: { paaberopt: Paaberopelse | null; svar: Forholdssvar | null };
  vederlag: {
    krav: Vederlagskrav | null;
    svar: Vederlagssvar | null;
    aksept: Aksept | null;
    /** Totalentreprenøren har godtatt et svar på det samme kravet før (P12). */
    har_godtatt: boolean;
  };
}
const TOMT: Stilling['vederlag'] = { krav: null, svar: null, aksept: null, har_godtatt: false };
export const NY_SAK: Stilling = { forhold: { paaberopt: null, svar: null }, vederlag: TOMT };

export function etter(s: Stilling, b: Brev): Stilling {
  const paaberopt = b.krav?.find((k): k is Paaberopelse => k.spor === 'forhold');
  const omForholdet = b.svar?.find((x): x is Forholdssvar => x.spor === 'forhold');
  const krav = vederlagskravI(b);
  const svar = vederlagssvarI(b);
  const aksept = akseptI(b);
  return {
    forhold: {
      paaberopt: paaberopt ?? s.forhold.paaberopt,
      svar: omForholdet ?? s.forhold.svar,
    },
    vederlag: krav
      ? { ...TOMT, krav }
      : svar
        ? { ...s.vederlag, svar, aksept: null }
        : aksept
          ? { ...s.vederlag, aksept, har_godtatt: true }
          : s.vederlag,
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

export const godkjennerPosten = (p: Vederlagspost, t: Standpunkt<OmVederlaget>): boolean => {
  if (t.ledd || 'ingenting' in t.ellers) return false;
  const g = t.ellers;
  if (p.oppgjoersform === 'tilbud') return 'beloep' in g && g.beloep === p.beloep;
  if (!('oppgjoersform' in g) || g.oppgjoersform !== p.oppgjoersform) return false;
  return p.oppgjoersform !== 'enhetspriser' || !p.justert || ('justert' in g && !!g.justert);
};

const postsvaret = (svar: Vederlagssvar, post: ID) => svar.poster.find((x) => x.post === post)!;

/** Det en godtakelse av `svar` gir for hver kravpost. Fryses i brevet når det sendes. */
export const enigheten = (krav: Vederlagskrav, svar: Vederlagssvar): [Enighet, ...Enighet[]] =>
  krav.poster.map((p): Enighet => {
    const t = postsvaret(svar, p.id);
    const enige_om = foerst(t);
    const tapt = 'ingenting' in enige_om ? 0 : 'beloep' in enige_om ? enige_om.beloep : null;
    const rest = p.oppgjoersform === 'tilbud' && tapt !== null ? p.beloep - tapt : 0;
    return {
      post: p.id,
      enige_om,
      ...(rest > 0 ? { gitt_opp: { beloep: rest } } : {}),
      ...(t.ledd ? { godtar: t.ledd[0].innsigelser } : {}),
    };
  }) as [Enighet, ...Enighet[]];

export type Utfall =
  | { sammenfall: false }
  | { sammenfall: true; grunn: 'godtatt' | 'godkjent'; poster: Enighet[]; sum: number };

const tall = (e: Enighet) => ('beloep' in e.enige_om ? e.enige_om.beloep : 0);
const utfallet = (grunn: 'godtatt' | 'godkjent', poster: Enighet[]): Utfall => ({
  sammenfall: true,
  grunn,
  poster,
  sum: poster.reduce((n, e) => n + tall(e), 0),
});

/** Sammenfallet i vederlaget. Etter en godtakelse leses det av brevet, og regnes ikke på nytt (MM-U50). */
export function vederlaget({ vederlag: { krav, svar, aksept, har_godtatt } }: Stilling): Utfall {
  if (!krav || !svar) return { sammenfall: false };
  if (aksept) return utfallet('godtatt', aksept.utfall);
  return svar.godkjenner_alt && !har_godtatt
    ? utfallet('godkjent', enigheten(krav, svar))
    : { sammenfall: false };
}
