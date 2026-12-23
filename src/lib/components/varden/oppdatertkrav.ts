/**
 * TEs påbegynte krav når et annet krav er blitt gjeldende i sporet, som et krav lagt til fra
 * korrespondanse (#3334, svaret på spørsmål 53 i #1065): kravposter og frister TE ikke har rørt,
 * følger det nye kravet, nye kommer med, og det TE selv har skrevet eller endret, står.
 */

import type { Krav, Kravspor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { valgFraKravet as fristeneFra, type Fristkravvalg, type Fristpostvalg } from './fristkrav';
import { valgFraKravet as postene, type Kravpostvalg, type Kravvalg } from './vederlagskrav';

/** Kravet utkastet er fylt ut fra, og kravet det sist fulgte med til. */
export interface Kravgrunnlag {
  /** Gjeldende krav da utkastet ble fylt ut, eller `null` i det første kravet. */
  bygger: string | null;
  /** Kravet utkastet er oppdatert med etterpå. */
  oppdatertMed?: string;
}

const lik = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** `egen` når TE har endret verdien siden `foer`, ellers `naa`. */
const flett = <T>(egen: T, foer: T | undefined, naa: T): T =>
  foer !== undefined && lik(egen, foer) ? naa : egen;

/**
 * Postene i `egne` med verdiene fra `naa` der TE ikke har rørt dem. En post TE har endret, står
 * også når det nye kravet ikke har den: den tas da med igjen med samme betegnelse (KA-U75).
 */
function postrekka<P extends { id: string | null; trukket: boolean }>(
  egne: readonly P[],
  foer: readonly P[],
  naa: readonly P[],
  roert: (p: P, foer: P | undefined) => boolean,
  sammen: (p: P, foer: P | undefined, naa: P) => P
): P[] {
  const finn = (poster: readonly P[], id: string | null) =>
    id === null ? undefined : poster.find((p) => p.id === id);
  // Den tomme posten skjemaet åpner med i det første kravet, har ingen ID.
  const tom = foer.find((p) => p.id === null);
  return [
    ...naa.map((n) => {
      const p = finn(egne, n.id);
      return p ? sammen(p, finn(foer, n.id), n) : n;
    }),
    ...egne.filter((p) => {
      if (p.id === null) return !tom || roert(p, tom);
      return !finn(naa, p.id) && !p.trukket && roert(p, finn(foer, p.id));
    }),
  ];
}

const oppgjoeret = ({ form, beloep, anslag, overslag, justert }: Kravpostvalg) => ({
  form,
  beloep,
  anslag,
  overslag,
  justert,
});
const utfylt = (p: Kravpostvalg) => [p.beskrivelse, p.pns, oppgjoeret(p), p.varsel];

function vederlaget(v: Kravvalg, foer: Kravvalg, naa: Kravvalg): Kravvalg {
  const uroertSaerskilt = !v.trekkerSaerskilt && lik(v.saerskilt, foer.saerskilt);
  return {
    ...v,
    poster: postrekka(
      v.poster,
      foer.poster,
      naa.poster,
      (p, f) => !f || !lik(utfylt(p), utfylt(f)),
      (p, f, n) => ({
        ...p,
        betegnelse: n.betegnelse,
        beskrivelse: flett(p.beskrivelse, f?.beskrivelse, n.beskrivelse),
        pns: flett(p.pns, f?.pns, n.pns),
        // Oppgjørsformen og beløpene hører sammen.
        ...flett(oppgjoeret(p), f && oppgjoeret(f), oppgjoeret(n)),
      })
    ),
    saerskilt: uroertSaerskilt ? naa.saerskilt : v.saerskilt,
    trekkerSaerskilt: v.trekkerSaerskilt && naa.saerskilt !== null,
  };
}

/** Uten fristtabell velger skjemaet `annen` for en tom frist. */
const fristen = (p: Fristpostvalg) => ({
  frist: p.frist === 'annen' && !p.nummer && !p.navn ? null : p.frist,
  nummer: p.nummer,
  navn: p.navn,
});

const fristkravet = (v: Fristkravvalg, foer: Fristkravvalg, naa: Fristkravvalg): Fristkravvalg => ({
  ...v,
  frister: postrekka(
    v.frister,
    foer.frister,
    naa.frister,
    (p, f) => !f || !lik([fristen(p), p.dager], [fristen(f), f.dager]),
    (p, f, n) => ({
      ...p,
      ...flett(fristen(p), f && fristen(f), fristen(n)),
      dager: flett(p.dager, f?.dager, n.dager),
    })
  ),
});

/** Utkastet slik det står når et annet krav enn det `bygger` på, er blitt gjeldende. */
function oppdater<V extends Kravgrunnlag>(
  v: V,
  u: Utledning,
  spor: Kravspor,
  fra: (krav: Krav | null) => V,
  flettet: (v: V, foer: V, naa: V) => V
): V {
  const naa = u.spor[spor].gjeldendeKrav;
  if (!naa || naa.id === v.bygger) return v;
  const foer = u.spor[spor].krav.find((k) => k.id === v.bygger) ?? null;
  return { ...flettet(v, fra(foer), fra(naa)), bygger: naa.id, oppdatertMed: naa.id };
}

export const oppdatertVederlagskrav = (v: Kravvalg, u: Utledning) =>
  oppdater(v, u, 'vederlag', postene, vederlaget);
export const oppdatertFristkrav = (v: Fristkravvalg, u: Utledning) =>
  oppdater(v, u, 'frist', fristeneFra, fristkravet);
