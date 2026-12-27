import { artfelt, ID, KALENDERDAG, objekt, type Skjema } from './skjema.ts';
import type { Dokument, Krav, VarselIPaaberopelsen } from '../typer.ts';

type Brevene = readonly Pick<Dokument, 'id' | 'krav' | 'utsagn'>[];

/**
 * Varslene påberopelsen `krav` bygger på etter brevene `brevene`, med byttene og de rettede datoene i dem
 * (VS-U146 punkt 11). Kravet selv sier det det sa da det ble sendt.
 */
export function varsleneEtter(
  krav: Pick<Krav, 'varsler'> & { id?: string },
  brevene: Brevene
): readonly VarselIPaaberopelsen[] {
  let varslene = krav.varsler ?? [];
  for (const u of brevene.flatMap((d) => d.utsagn)) {
    if (u.art === 'bytte_av_varsel' && krav.id !== undefined && u.poster.includes(krav.id))
      varslene = varslene.flatMap((v) => (v.id === u.fra ? u.til : [v]));
    if (u.art === 'retting_av_varseldato')
      varslene = varslene.map((v) => (v.id === u.varsel ? medDatoen(v, u.til) : v));
  }
  return varslene;
}

const medDatoen = (v: VarselIPaaberopelsen, dato: string): VarselIPaaberopelsen => ({
  ...v,
  henvisning: { ...v.henvisning, dato },
});

export interface KjentVarsel {
  /** Varselet med datoen totalentreprenøren sist oppga. */
  varsel: VarselIPaaberopelsen;
  /** Brevet totalentreprenøren sist oppga datoen i. */
  oppgittI: string;
  /** Brevet med den første påberopelsen som bygger på varselet, også etter et bytte. */
  paaberopelsen: string;
}

/** Varslene påberopelsene i saken bygger på eller har bygget på, etter ID-en. */
export function kjenteVarsler(brevene: Brevene): Map<string, KjentVarsel> {
  const kjente = new Map<string, KjentVarsel>();
  const kravene = new Map<string, string>();
  const bygger = (varsel: VarselIPaaberopelsen, oppgittI: string, paaberopelsen: string) => {
    if (!kjente.has(varsel.id)) kjente.set(varsel.id, { varsel, oppgittI, paaberopelsen });
  };
  for (const d of brevene) {
    for (const k of d.krav) {
      kravene.set(k.id, d.id);
      for (const v of k.varsler ?? []) bygger(v, d.id, d.id);
    }
    for (const u of d.utsagn) {
      if (u.art === 'bytte_av_varsel')
        for (const v of u.til) bygger(v, d.id, kravene.get(u.poster[0]!) ?? d.id);
      const kjent = u.art === 'retting_av_varseldato' && kjente.get(u.varsel);
      if (kjent)
        kjente.set(u.varsel, { ...kjent, varsel: medDatoen(kjent.varsel, u.til), oppgittI: d.id });
    }
  }
  return kjente;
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

/** Det korte brevet som bytter varselet eller retter datoen på det (VS-U146 punkt 11). */
export const VARSELENDRINGENE: Record<'bytte_av_varsel' | 'retting_av_varseldato', Skjema> = {
  bytte_av_varsel: objekt(
    {
      ...artfelt('bytte_av_varsel'),
      poster: { type: 'array', minItems: 1, items: ID },
      fra: ID,
      til: VARSLENE,
    },
    ['id', 'art', 'poster', 'fra', 'til']
  ),
  retting_av_varseldato: objekt(
    { ...artfelt('retting_av_varseldato'), varsel: ID, fra: KALENDERDAG, til: KALENDERDAG },
    ['id', 'art', 'varsel', 'fra', 'til']
  ),
};
