/**
 * TEs påbegynte krav når et annet krav er blitt gjeldende i sporet, som et krav lagt til fra
 * korrespondanse (#3334, svaret på spørsmål 53 i #1065): kravposter og frister TE ikke har rørt,
 * følger det nye kravet, nye kommer med, og det TE selv har skrevet eller endret, står.
 */

import type { Krav, Kravspor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { kravetMedId, utgangspunktet, type Eldrekrav } from '#lib/kjernesak/eldrekrav.ts';
import {
  nyFristpost,
  valgFraKravet as fristeneFra,
  type Fristkravvalg,
  type Fristpostvalg,
} from './fristkrav';
import {
  nyKravpost,
  SAERSKILT,
  valgFraKravet as postene,
  type Kravpostvalg,
  type Kravvalg,
} from './vederlagskrav';

/** Kravet utkastet er fylt ut fra, og kravet det sist fulgte med til. */
export interface Kravgrunnlag {
  /** Gjeldende krav da utkastet ble fylt ut, eller `null` i det første kravet. */
  bygger: string | null;
  /** Kravet utkastet er oppdatert med etterpå. */
  oppdatertMed?: string;
  /** Postene og fristene det kravet ikke har, og som står fordi TE har endret dem. */
  staar?: string[];
}

const lik = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** `egen` når TE har endret verdien siden `foer`, ellers `naa`. */
const flett = <T>(egen: T, foer: T | undefined, naa: T): T =>
  foer !== undefined && lik(egen, foer) ? naa : egen;

/**
 * Postene i `egne` med verdiene fra `naa` der TE ikke har rørt dem. En post TE har endret, står
 * også når det nye kravet ikke har den: den tas da med igjen med samme betegnelse (KA-U75).
 * `foer` har den tomme posten skjemaet åpner med, uten ID, i det første kravet.
 */
function postrekka<P extends { id: string | null; trukket: boolean }>(
  egne: readonly P[],
  foer: readonly P[],
  naa: readonly P[],
  {
    roert,
    sammen,
    sammeNye = () => false,
  }: {
    roert: (p: P, foer: P | undefined) => boolean;
    sammen: (p: P, foer: P | undefined, naa: P) => P;
    /** Posten TE har lagt til selv, er den samme som posten i det nye kravet. */
    sammeNye?: (p: P, naa: P) => boolean;
  }
): P[] {
  const foerDen = (p: P) => foer.find((f) => f.id === p.id);
  const iNaa = (p: P) =>
    naa.find((n) => n.id !== null && (p.id === null ? sammeNye(p, n) : p.id === n.id));
  const staar = egne.filter(
    (p) => !iNaa(p) && !(p.trukket && p.id) && (roert(p, foerDen(p)) || (!p.id && !foerDen(p)))
  );
  return [
    ...naa.flatMap((n) => {
      const p = egne.find((x) => iNaa(x) === n);
      // Den tomme posten står bare når ingen andre gjør det.
      if (n.id === null) return staar.length ? [] : [n];
      return p ? sammen(p, foerDen(p), n) : [n];
    }),
    ...staar,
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
    poster: postrekka(v.poster, foer.poster, naa.poster, {
      roert: (p, f) => !f || !lik(utfylt(p), utfylt(f)),
      sammen: (p, f, n) => ({
        ...p,
        betegnelse: n.betegnelse,
        beskrivelse: flett(p.beskrivelse, f?.beskrivelse, n.beskrivelse),
        pns: flett(p.pns, f?.pns, n.pns),
        // Oppgjørsformen og beløpene hører sammen.
        ...flett(oppgjoeret(p), f && oppgjoeret(f), oppgjoeret(n)),
      }),
    }),
    saerskilt: uroertSaerskilt ? naa.saerskilt : v.saerskilt,
    trekkerSaerskilt: v.trekkerSaerskilt && naa.saerskilt !== null,
    // Den tomme posten i `naa` har en nøkkel fra telleren.
    nye: Math.max(v.nye, naa.nye),
  };
}

/** Uten fristtabell velger skjemaet `annen` for en tom frist. */
const fristen = (p: Fristpostvalg) => ({
  frist: p.frist === 'annen' && !p.nummer && !p.navn ? null : p.frist,
  nummer: p.nummer,
  navn: p.navn,
});

const sammeFrist = (a: Fristpostvalg, b: Fristpostvalg) => {
  if (a.frist !== 'annen' || b.frist !== 'annen') return a.frist !== null && a.frist === b.frist;
  const navnet = (p: Fristpostvalg) => [p.nummer.trim(), p.navn.trim().toLowerCase()];
  return lik(navnet(a), navnet(b));
};

const fristkravet = (v: Fristkravvalg, foer: Fristkravvalg, naa: Fristkravvalg): Fristkravvalg => ({
  ...v,
  frister: postrekka(v.frister, foer.frister, naa.frister, {
    roert: (p, f) => !f || !lik([fristen(p), p.dager], [fristen(f), f.dager]),
    sammen: (p, f, n) => ({
      ...p,
      id: n.id,
      ...(p.id === null ? fristen(n) : flett(fristen(p), f && fristen(f), fristen(n))),
      dager: p.id === null && !p.dager.trim() ? n.dager : flett(p.dager, f?.dager, n.dager),
    }),
    sammeNye: sammeFrist,
  }),
});

/**
 * Utkastet slik det står når et annet krav enn det `bygger` på, er blitt gjeldende. For et krav lagt
 * til, sendt før det siste i sporet, er det kravversjonen det tar utgangspunkt i (OV-U118).
 */
function oppdater<V extends Kravgrunnlag>(
  v: V,
  u: Utledning,
  spor: Kravspor,
  eldre: Eldrekrav | null,
  fra: (krav: Krav | null) => V,
  flettet: (v: V, foer: V, naa: V) => V,
  idene: (v: V) => string[],
  utenTrekkene: (v: V) => V
): V {
  const naa = utgangspunktet(u, spor, eldre);
  if ((naa?.id ?? null) === v.bygger) return v;
  // Er kravet falt bort uten et nytt, står utkastet, og det er ikke noe å trekke en post fra.
  if (!naa && !eldre) return utenTrekkene(v);
  const foer = kravetMedId(u, spor, v.bygger);
  const [foerValg, naaValg] = [fra(foer), fra(naa)];
  const ny = flettet(v, foerValg, naaValg);
  const fraFoer = [...idene(foerValg), ...(v.staar ?? [])];
  return {
    ...ny,
    bygger: naa?.id ?? null,
    oppdatertMed: naa?.id,
    staar: idene(ny).filter((id) => fraFoer.includes(id) && !idene(naaValg).includes(id)),
  };
}

/** Postene TE ikke har trukket, eller den tomme posten skjemaet åpner med. */
function staarIgjen<P extends { trukket: boolean }>(poster: P[], ny: () => P): P[] {
  const staar = poster.filter((p) => !p.trukket);
  return staar.length ? staar : [ny()];
}

const idene = (poster: readonly { id: string | null }[]) =>
  poster.flatMap((p) => (p.id === null ? [] : [p.id]));

export const oppdatertVederlagskrav = (v: Kravvalg, u: Utledning, eldre: Eldrekrav | null = null) =>
  oppdater(
    v,
    u,
    'vederlag',
    eldre,
    postene,
    vederlaget,
    (x) => [...idene(x.poster), ...(x.saerskilt ? [SAERSKILT] : [])],
    (x) => {
      const ny = { ...x, trekkerSaerskilt: false };
      ny.poster = staarIgjen(x.poster, () => nyKravpost(ny));
      return ny;
    }
  );
export const oppdatertFristkrav = (
  v: Fristkravvalg,
  u: Utledning,
  eldre: Eldrekrav | null = null
) =>
  oppdater(
    v,
    u,
    'frist',
    eldre,
    fristeneFra,
    fristkravet,
    (x) => idene(x.frister),
    (x) => ({ ...x, frister: staarIgjen(x.frister, nyFristpost) })
  );

/** TE har fjernet posten. Tas den med igjen, står den ikke lenger fordi TE har endret den. */
export function fjernetFraUtkastet(v: Kravgrunnlag, id: string | null) {
  v.staar = v.staar?.filter((x) => x !== id);
}
