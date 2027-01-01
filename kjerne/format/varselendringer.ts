import { artfelt, ID, KALENDERDAG, liste, objekt, type Skjema } from './skjema.ts';
import type {
  Dokument,
  Krav,
  LagtTil,
  Kravpost,
  Kravpostvarsel,
  Svar,
  VarselIPaaberopelsen,
  VarselOmFristen,
} from '../typer.ts';

import {
  KRAVPOSTVARSEL,
  VARSEL_OM_VEDERLAGET,
  kravposterI,
  innholdIVederlaget,
  vederlagsvarsleneI,
  type Vederlagsvarsel,
} from '../spor/vederlag/format.ts';
import { erFristvarsler, VARSELSPOR } from '../typer.ts';
import { FRISTVARSEL_I_DOKUMENT, innholdIFristen } from '../spor/frist/format.ts';
export type VarselMedSted = VarselIPaaberopelsen | Vederlagsvarsel | VarselOmFristen;
type Brevene = readonly Pick<Dokument, 'id' | 'krav' | 'utsagn'>[];

/** VS-U146 nr. 8–9. TE kan velge et varsel gitt etter en annen bestemmelse.
 * Nummeret er plassen i hele dokumentet, også når noen punkter ikke er valgbare. */
export function varselpunkt(d: LagtTil, varsel: string) {
  const i = d.innhold.findIndex((p) => p.varsel_id === varsel);
  const p = d.innhold[i];
  if (
    !p ||
    p.art !== 'varsel' ||
    p.avsender !== 'TE' ||
    !p.hjemmel ||
    (p.spor !== undefined && p.spor !== VARSELSPOR[p.hjemmel])
  )
    return null;
  return {
    id: p.id,
    hjemmel: p.hjemmel,
    ...(p.utgifter && { utgifter: p.utgifter }),
    nummer: d.innhold.length > 1 ? i + 1 : null,
  };
}

/** VS-U146 punkt 9. En senere kravpost kan gjelde andre utgifter enn varselet. */
export function utgifterIVarselbrev(d: Dokument | undefined, id: string) {
  const utsagn = d?.utsagn.find((x) => x.id === id && x.art === 'varsel');
  if (utsagn?.art === 'varsel') return utsagn.utgifter;
  const varsel = d && vederlagsvarsleneI(d).find((x) => x.id === id);
  return varsel && 'utgifter' in varsel ? varsel.utgifter : undefined;
}

export function varsleneEtter(
  krav: Pick<Krav, 'varsler'> & { id?: string },
  brevene: Brevene
): readonly VarselIPaaberopelsen[] {
  return varseloppslag(brevene).forPost(krav);
}

const medDatoen = <V extends VarselMedSted>(v: V, dato: string): V => ({
  ...v,
  henvisning: { ...v.henvisning, dato },
});

export interface KjentVarsel<V extends VarselMedSted = VarselIPaaberopelsen> {
  /** Varselet med datoen totalentreprenøren sist oppga. */
  varsel: V;
  /** Brevet totalentreprenøren sist oppga datoen i. */
  oppgittI: string;
  /** Første kravbrev eller påberopelse som bygger på varselet, også etter et kort brev. */
  paaberopelsen: string;
}

export type Varseloppslag = ReturnType<typeof varseloppslag>;

export function varseloppslag(brevene: Brevene) {
  const kjente = new Map<string, KjentVarsel<VarselMedSted>>();
  const tillegg = new Map<string, VarselOmFristen[]>();
  const bytter = new Map<string, { brev: string; fra: string; til: VarselMedSted[] }[]>();
  const kravene = new Map<string, string>();
  const bygger = (varsel: VarselMedSted, oppgittI: string, paaberopelsen: string) => {
    if (!kjente.has(varsel.id)) kjente.set(varsel.id, { varsel, oppgittI, paaberopelsen });
  };
  for (const d of brevene) {
    for (const k of d.krav) {
      kravene.set(k.id, d.id);
      if (k.spor === 'frist') {
        for (const v of innholdIFristen(k).viser_til) bygger(v, d.id, d.id);
      } else if (k.spor === 'vederlag') {
        for (const p of kravposterI(k)) {
          kravene.set(p.id, d.id);
          for (const v of p.varsler ?? []) bygger(v, d.id, d.id);
        }
        for (const v of innholdIVederlaget(k).viser_til ?? []) bygger(v, d.id, d.id);
      } else for (const v of k.varsler ?? []) bygger(v, d.id, d.id);
    }
    for (const u of d.utsagn) {
      if (u.art === 'bytte_av_varsel') {
        for (const v of u.til) bygger(v, d.id, kravene.get(u.poster[0]!) ?? d.id);
        for (const post of u.poster) {
          const brev = kravene.get(post);
          if (brev)
            bytter.set(post, [...(bytter.get(post) ?? []), { brev, fra: u.fra, til: u.til }]);
        }
      }
      if (u.art === 'viser_til_varsel') {
        if (erFristvarsler(u.til))
          tillegg.set(u.gjelder, [...(tillegg.get(u.gjelder) ?? []), ...u.til]);
        for (const v of u.til) bygger(v, d.id, kravene.get(u.gjelder) ?? d.id);
      }
      const kjent = u.art === 'retting_av_varseldato' && kjente.get(u.varsel);
      if (kjent)
        kjente.set(u.varsel, { ...kjent, varsel: medDatoen(kjent.varsel, u.til), oppgittI: d.id });
    }
  }
  function forPost<V extends VarselMedSted>(
    post: { id?: string; varsler?: readonly V[] },
    kravbrev?: string
  ): V[] {
    let varsler = post.varsler ?? [];
    for (const { brev, fra, til } of (post.id ? bytter.get(post.id) : undefined) ?? [])
      if (!kravbrev || brev === kravbrev)
        varsler = varsler.flatMap((v) => (v.id === fra ? (til as V[]) : [v]));
    return varsler.map((v) => {
      const kjent = kjente.get(v.id);
      return kjent ? medDatoen(v, kjent.varsel.henvisning.dato) : v;
    });
  }
  function forFristkravet(k: Krav) {
    const til = innholdIFristen(k).viser_til;
    return forPost({ varsler: [...til, ...(tillegg.get(k.id) ?? [])] });
  }
  function krav(k: Krav): Krav {
    if (k.spor === 'frist') {
      const til = forFristkravet(k);
      return { ...k, innhold: { ...k.innhold, viser_til: til } };
    }
    if (k.spor !== 'vederlag') return k;
    const viserTil = innholdIVederlaget(k).viser_til;
    return {
      ...k,
      innhold: {
        ...k.innhold,
        ...(viserTil ? { viser_til: forPost({ varsler: viserTil }) } : {}),
        kravposter: kravposterI(k).map((p) =>
          p.varsler ? { ...p, varsler: forPost<Kravpostvarsel>(p, k.dokument) } : p
        ),
      },
    };
  }
  /** BF-52 U-3: også varslene som siden ble byttet ut for denne kravversjonen. */
  function historikkForPost(post: Kravpost, kravbrev: string): Kravpostvarsel[] {
    const nye = (bytter.get(post.id) ?? [])
      .filter(({ brev }) => brev === kravbrev)
      .flatMap(({ til }) => til)
      .filter(
        (v): v is Kravpostvarsel =>
          v.hjemmel !== '32.2' && v.hjemmel !== '33.4' && v.hjemmel !== '34.1.2'
      );
    return forPost({ varsler: [...(post.varsler ?? []), ...nye] });
  }
  return { kjente, forPost, forFristkravet, krav, historikkForPost };
}

// VS-U146 nr. 11 og MM-U79. Et senere bytte får ikke flytte et allerede sendt svar.
export function varseloppslagVedSvaret(brevene: Brevene, svar: Pick<Svar, 'dokument'>) {
  const nr = brevene.findIndex((d) => d.id === svar.dokument);
  return varseloppslag(nr < 0 ? brevene : brevene.slice(0, nr));
}

/**
 * Ett oppslag per svartidspunkt i denne gjennomgangen av brevene. Kontroll, utledning og brevtekst
 * spør flere ganger om samme svar. Senere brev skal aldri endre grunnlaget (VS-U146 punkt 11, MM-U50).
 */
export function oppslagIBrevene(brevene: Brevene) {
  const lest = new Map<string | undefined, Varseloppslag>();
  return (svar?: Pick<Svar, 'dokument'>) => {
    const id = svar?.dokument;
    const kjent = lest.get(id);
    if (kjent) return kjent;
    const nytt = svar ? varseloppslagVedSvaret(brevene, svar) : varseloppslag(brevene);
    lest.set(id, nytt);
    return nytt;
  };
}

export function kravMedVarselendringer(k: Krav, brevene: Brevene): Krav {
  return varseloppslag(brevene).krav(k);
}

/**
 * Varslene påberopelsen bygger på (VS-U146 punkt 9 og 10): brevet selv, et tidligere brev eller et
 * dokument. Et varsel i en annen sak kommer i et senere steg (#3498).
 */
const VARSLENE: Skjema = {
  type: 'array',
  minItems: 1,
  items: objekt(
    {
      id: ID,
      hjemmel: { const: '32.2' },
      henvisning: objekt(
        { hendelse: ID, dokument: ID, element: ID, dato: KALENDERDAG },
        ['dato'],
        [
          { required: ['hendelse'], properties: { dokument: { enum: [] } } },
          { required: ['dokument'], properties: { hendelse: { enum: [] } } },
        ]
      ),
    },
    ['id', 'hjemmel', 'henvisning']
  ),
};

export const VARSLER_I_PAABEROPELSEN: Record<string, Skjema> = { varsler: VARSLENE };

/** Korte brev om varsler (VS-U146 punkt 11, VS-U163 punkt 2 og VS-U164). */
export const VARSELENDRINGENE: Record<
  'bytte_av_varsel' | 'retting_av_varseldato' | 'viser_til_varsel',
  Skjema
> = {
  viser_til_varsel: objekt(
    {
      ...artfelt('viser_til_varsel'),
      gjelder: ID,
      til: { anyOf: [liste(FRISTVARSEL_I_DOKUMENT), liste(VARSEL_OM_VEDERLAGET)] },
    },
    ['id', 'art', 'gjelder', 'til']
  ),
  bytte_av_varsel: objekt(
    {
      ...artfelt('bytte_av_varsel'),
      poster: { type: 'array', minItems: 1, items: ID },
      fra: ID,
      til: { type: 'array', minItems: 1, items: { anyOf: [VARSLENE.items!, KRAVPOSTVARSEL] } },
    },
    ['id', 'art', 'poster', 'fra', 'til']
  ),
  retting_av_varseldato: objekt(
    { ...artfelt('retting_av_varseldato'), varsel: ID, fra: KALENDERDAG, til: KALENDERDAG },
    ['id', 'art', 'varsel', 'fra', 'til']
  ),
};

/** VS-U146 punkt 17. Samme dag som kravet er tillatt. */
export const varselEtterKravet = (dato: string, kravdato: string) => dato > kravdato;
