/**
 * TEs påbegynte krav når et annet krav er blitt gjeldende i sporet, som et krav lagt til fra
 * korrespondanse (#3334, svaret på spørsmål 53 i #1065): kravposter og frister TE ikke har rørt,
 * følger det nye kravet, nye kommer med, og det TE selv har skrevet eller endret, står.
 */

import type { Krav, Kravspor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { kravetMedId } from '#lib/kjernesak/kravene.ts';
import {
  nyFristpost,
  valgtFrist,
  valgFraKravet as fristeneFra,
  type Fristkravvalg,
  type Fristpostvalg,
} from './fristkrav';
import {
  DETTE_KRAVET,
  nyKravpost,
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

/** Det kravpostene og fristene i utkastet har felles. */
export interface Utkastpost {
  /** Nøkkelen i skjemaet, som står når posten får ID. */
  noekkel: string;
  id: string | null;
  trukket: boolean;
  /** TE la til posten selv, før den sto i et krav. */
  egen?: boolean;
}

const lik = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** `egen` når TE har endret verdien siden `foer`, ellers `naa`. */
const flett = <T>(egen: T, foer: T | undefined, naa: T): T =>
  foer !== undefined && lik(egen, foer) ? naa : egen;

/**
 * Postene i `egne` med verdiene fra `naa` der TE ikke har rørt dem. En post TE har skrevet eller
 * endret, står også når det nye kravet ikke har den: den tas da med igjen med samme betegnelse
 * (KA-U75). `foer` har den tomme posten skjemaet åpner med, uten ID, i det første kravet.
 *
 * Hver post i det nye kravet er den samme som høyst én i utkastet. En post uten ID kjennes igjen
 * slik den sto i et brev som kan være lagret uten at TE fikk vite det (#3466).
 */
function postrekka<P extends Utkastpost>(
  egne: readonly P[],
  foer: readonly P[],
  naa: readonly P[],
  {
    lagret,
    tom,
    roert,
    sammen,
    sammeNye,
  }: {
    /** Postene i hvert av brevene som kan være lagret, det siste først. */
    lagret: readonly (readonly P[])[];
    tom: P;
    roert: (p: P, foer: P | undefined) => boolean;
    sammen: (p: P, foer: P | undefined, naa: P) => P;
    /** Posten TE har lagt til selv, er den samme som posten i det nye kravet. */
    sammeNye: (p: P, naa: P) => boolean;
  }
): P[] {
  const foerDen = (p: P) => foer.find((f) => f.id === p.id);
  const egen = new Map<P, P>();
  function koble(erSamme: (p: P, n: P) => boolean) {
    const koblet = new Set(egen.values());
    for (const p of egne) {
      const n = koblet.has(p) ? null : naa.find((x) => x.id && !egen.has(x) && erSamme(p, x));
      if (n) egen.set(n, p);
    }
  }
  koble((p, n) => p.id === n.id);
  for (const brevet of [...lagret, egne]) {
    const slik = (p: P) => brevet.find((x) => x.noekkel === p.noekkel) ?? p;
    koble((p, n) => !p.id && sammeNye(slik(p), n) && !roert(slik(p), n));
    koble((p, n) => !p.id && sammeNye(slik(p), n));
  }

  const iNaa = new Set(egen.values());
  const staar = egne.filter(
    (p) =>
      !iNaa.has(p) &&
      !(p.trukket && p.id) &&
      (p.egen || roert(p, foerDen(p)) || (!p.id && !foerDen(p)))
  );
  return [
    ...naa.flatMap((n) => {
      const p = egen.get(n);
      // Den tomme posten står bare når ingen andre gjør det.
      if (n.id === null) return staar.length ? [] : [n];
      if (!p) return [n];
      return p.id ? sammen(p, foerDen(p), n) : { ...sammen(p, tom, n), egen: true };
    }),
    ...staar,
  ];
}

const oppgjoeret = ({ form, beloep, anslag, overslag, justert, enhetspris }: Kravpostvalg) => ({
  form,
  beloep,
  anslag,
  overslag,
  justert,
  enhetspris,
});
const sammeKravpost = (a: Kravpostvalg, b: Kravpostvalg) => {
  const navnet = (p: Kravpostvalg) => [
    p.beskrivelse.trim().toLowerCase(),
    p.pns.trim(),
    p.saerskilt,
  ];
  return a.beskrivelse.trim() !== '' && lik(navnet(a), navnet(b));
};
const utfylt = (p: Kravpostvalg) => [p.beskrivelse, p.pns, oppgjoeret(p), p.varsler, p.klarOver];

function vederlaget(
  v: Kravvalg,
  foer: Kravvalg,
  naa: Kravvalg,
  kanVaereLagret: readonly Kravvalg[]
): Kravvalg {
  const lagret = kanVaereLagret.map((x) => x.poster);
  const varselvalget = (p: Kravpostvalg) => [p.noekkel, p.varsler, p.klarOver];
  /** Varslene i et brev som kan være lagret (#3466), er dem kravet bygger på nå. */
  const varslene = (p: Kravpostvalg): Pick<Kravpostvalg, 'varsler' | 'klarOver'> => {
    return lagret.flat().some((x) => lik(varselvalget(x), varselvalget(p)))
      ? { varsler: {}, klarOver: '' }
      : { varsler: p.varsler, klarOver: p.klarOver };
  };
  return {
    ...v,
    poster: postrekka(v.poster, foer.poster, naa.poster, {
      lagret,
      tom: nyKravpost({ ...v }),
      roert: (p, f) => !f || !lik(utfylt(p), utfylt(f)),
      sammen: (p, f, n) => ({
        ...p,
        id: n.id,
        betegnelse: n.betegnelse,
        beskrivelse: flett(p.beskrivelse, f?.beskrivelse, n.beskrivelse),
        pns: flett(p.pns, f?.pns, n.pns),
        // Oppgjørsformen og beløpene hører sammen.
        ...flett(oppgjoeret(p), f && oppgjoeret(f), oppgjoeret(n)),
        ...varslene(p),
      }),
      sammeNye: sammeKravpost,
    }),
    // Det nye kravet er selv sendt, så utkastet varsler ikke igjen uten et nytt valg.
    viserTil: v.viserTil?.some((x) => x !== DETTE_KRAVET)
      ? v.viserTil.filter((x) => x !== DETTE_KRAVET)
      : undefined,
    // Den tomme posten i `naa` har en nøkkel fra telleren.
    nye: Math.max(v.nye, naa.nye),
  };
}

const utfyltFrist = (p: Fristpostvalg) => [valgtFrist(p), p.dager];

const sammeFrist = (a: Fristpostvalg, b: Fristpostvalg) => {
  if (a.frist !== 'annen' || b.frist !== 'annen') return a.frist !== null && a.frist === b.frist;
  const navnet = (p: Fristpostvalg) => [p.nummer.trim(), p.navn.trim().toLowerCase()];
  return lik(navnet(a), navnet(b));
};

const fristkravet = (
  v: Fristkravvalg,
  foer: Fristkravvalg,
  naa: Fristkravvalg,
  kanVaereLagret: readonly Fristkravvalg[]
): Fristkravvalg => ({
  ...v,
  frister: postrekka(v.frister, foer.frister, naa.frister, {
    lagret: kanVaereLagret.map((x) => x.frister),
    tom: nyFristpost(),
    roert: (p, f) => !f || !lik(utfyltFrist(p), utfyltFrist(f)),
    sammen: (p, f, n) => ({
      ...p,
      id: n.id,
      ...flett(valgtFrist(p), f && valgtFrist(f), valgtFrist(n)),
      dager: flett(p.dager, f?.dager, n.dager),
    }),
    sammeNye: sammeFrist,
  }),
});

/**
 * Utkastet slik det står når et annet krav enn det `bygger` på, er blitt gjeldende. `kanVaereLagret`
 * er valgene i brevene fra utkastet som kan være det kravet, det siste først.
 */
function oppdater<V extends Kravgrunnlag>(
  v: V,
  u: Utledning,
  kanVaereLagret: readonly V[],
  spor: Kravspor,
  fra: (krav: Krav | null) => V,
  flettet: (v: V, foer: V, naa: V, kanVaereLagret: readonly V[]) => V,
  idene: (v: V) => string[],
  utenTrekkene: (v: V, nyttKrav: boolean) => V
): V {
  const naa = u.spor[spor].gjeldendeKrav;
  if ((naa?.id ?? null) === v.bygger) return v;
  // Er kravet falt bort (OV-U144), er det ikke noe å trekke en post fra. Uten et nytt krav står
  // resten av utkastet.
  const egne = v.bygger !== null && u.bortfall[v.bygger] ? utenTrekkene(v, naa !== null) : v;
  if (!naa) return egne;
  const foer = kravetMedId(u, spor, v.bygger);
  const [foerValg, naaValg] = [fra(foer), fra(naa)];
  const ny = flettet(egne, foerValg, naaValg, kanVaereLagret);
  const fraFoer = [...idene(foerValg), ...(v.staar ?? [])];
  return {
    ...ny,
    bygger: naa.id,
    oppdatertMed: naa.id,
    staar: idene(ny).filter((id) => fraFoer.includes(id) && !idene(naaValg).includes(id)),
  };
}

/**
 * Postene TE ikke har trukket fra et krav som er falt bort. En tom post trengs ikke når det nye
 * kravet har poster.
 */
const staarIgjen = <P extends Utkastpost>(
  poster: readonly P[],
  nyttKrav: boolean,
  erTom: (p: P) => boolean
): P[] =>
  poster
    .filter((p) => !p.trukket && !(nyttKrav && p.id === null && erTom(p)))
    // Uendret følger den det neste kravet som resten av kravet den sto i.
    .map((p) => ({ ...p, egen: undefined }));

const idene = (poster: readonly { id: string | null }[]) =>
  poster.flatMap((p) => (p.id === null ? [] : [p.id]));

/** Kravposten skjemaet åpner med eller TE har lagt til, uten at noe er fylt ut. */
export const erTomKravpost = (v: Kravvalg, p: Kravpostvalg): boolean =>
  p.id === null && lik(utfylt(p), utfylt(nyKravpost({ ...v })));

export const oppdatertVederlagskrav = (
  v: Kravvalg,
  u: Utledning,
  kanVaereLagret: readonly Kravvalg[]
) =>
  oppdater(
    v,
    u,
    kanVaereLagret,
    'vederlag',
    postene,
    vederlaget,
    (x) => idene(x.poster),
    (x, nyttKrav) => {
      const poster = staarIgjen(x.poster, nyttKrav, (p) => erTomKravpost(x, p));
      const ny = { ...x, poster };
      if (!poster.length && !nyttKrav) ny.poster.push(nyKravpost(ny));
      return ny;
    }
  );
export const oppdatertFristkrav = (
  v: Fristkravvalg,
  u: Utledning,
  kanVaereLagret: readonly Fristkravvalg[]
) =>
  oppdater(
    v,
    u,
    kanVaereLagret,
    'frist',
    fristeneFra,
    fristkravet,
    (x) => idene(x.frister),
    (x, nyttKrav) => {
      const tom = utfyltFrist(nyFristpost());
      const frister = staarIgjen(x.frister, nyttKrav, (p) => lik(utfyltFrist(p), tom));
      return { ...x, frister: frister.length || nyttKrav ? frister : [nyFristpost()] };
    }
  );

/** TE har fjernet posten. Tas den med igjen, står den ikke lenger fordi TE har endret den. */
export function fjernetFraUtkastet(v: Kravgrunnlag, id: string | null) {
  v.staar = v.staar?.filter((x) => x !== id);
}
