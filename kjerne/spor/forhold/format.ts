/**
 * Formatet for forholdet (#1783): skjemaene for påberopelsen og standpunktet i svaret, datoen
 * TE oppgir etter VS-U26, og tilgangen til kravinnholdet med typen for sporet. De felles
 * modulene i `format/` slår opp her.
 */

import { foersteUnderkategori } from '../../regler/forhold.ts';
import { FORHOLDSRESULTATER } from '../../regler/typer.ts';
import {
  HOVEDKATEGORIER,
  KATEGORIER,
  UNDERKATEGORIER,
  type Hovedkategori,
  type Underkategori,
} from '../../format/koder.ts';
import {
  artfelt,
  DATO,
  ID,
  KALENDERDAG,
  objekt,
  tekst,
  TEKST,
  type Skjema,
  type Svarlesing,
  Uforstaatt,
} from '../../format/skjema.ts';
import type {
  Beslutningsgrunnlag,
  Dokument,
  Krav,
  MenerOmVarselet,
  OppgittDatofelt,
  Standpunkt,
  Standpunktsart,
  VarselIPaaberopelsen,
} from '../../typer.ts';
import { MENER_OM_VARSELET } from '../../typer.ts';

/** Standpunktene i svaret på påberopelsen, etter `TILLATTE_STANDPUNKTER`. */
export const TILLATTE_STANDPUNKTER_I_FORHOLDET: { art: Standpunktsart; paakrevd: boolean }[] = [
  { art: 'rettidighet', paakrevd: false },
  { art: 'forhold', paakrevd: true },
];

/**
 * Datoene påberopelsen kan ha i hver hovedkategori (VS-U146 punkt 17 og V1, VS-U26). Den har én av
 * dem. Den første er den vanlige i kategorien. Underkategorien endringsordre har ingen.
 */
export const OPPGITT_DATO = {
  endring: ['paalegg_mottatt', 'klar_over_forholdet'],
  svikt: ['klar_over_forholdet'],
  andre_forhold: ['klar_over_forholdet'],
} as const satisfies Partial<Record<Hovedkategori, readonly OppgittDatofelt[]>>;

export type OppgittDato = OppgittDatofelt;

/**
 * Det datoen gjelder, med partene skrevet fullt ut, i meldingene, skjemaet og brevet (VS-U26,
 * `docs/sprak.md`, LV-U56, #698, #1952): «datoen pålegget ble mottatt».
 */
export const DATOEN_GJELDER: Record<OppgittDato, string> = {
  paalegg_mottatt: 'pålegget ble mottatt',
  klar_over_forholdet: 'totalentreprenøren ble klar over forholdet',
};

const OPPGITTE_DATOER = [...new Set(Object.values(OPPGITT_DATO).flat())];

/** Feltene påberopelsen kan ha datoen i, og ingen når kategorien ikke har en dato. */
export function datofeltene(
  hovedkategori: unknown,
  underkategori: unknown
): readonly OppgittDato[] {
  if (underkategori === 'endringsordre' || typeof hovedkategori !== 'string') return [];
  return Object.hasOwn(OPPGITT_DATO, hovedkategori)
    ? OPPGITT_DATO[hovedkategori as keyof typeof OPPGITT_DATO]
    : [];
}

/** Det vanlige feltet for datoen i kategorien, som skjemaet begynner med, eller `null`. */
export const oppgittDato = (hovedkategori: unknown, underkategori: unknown): OppgittDato | null =>
  datofeltene(hovedkategori, underkategori)[0] ?? null;

/** Datoen påberopelsen oppgir, med feltet den står i, eller `null` uten en dato. */
export function datoenIPaaberopelsen({
  hovedkategori,
  underkategori,
  datoer,
}: Pick<Forholdsinnhold, 'hovedkategori' | 'underkategori' | 'datoer'>): {
  felt: OppgittDato;
  dato: string;
} | null {
  for (const felt of datofeltene(hovedkategori, underkategori)) {
    const dato = datoer[felt];
    if (dato !== null) return { felt, dato };
  }
  return null;
}

// Ingen verdi passer, så feltet finnes ikke i kategorien.
const ikkeI = (felt: readonly string[]): Skjema =>
  Object.fromEntries(felt.map((f) => [f, { enum: [] }]));

/**
 * Hovedkategorien og underkategorien er et par fra `KATEGORIER` (#335, HF-U1).
 * Underkategorien endringsordre har endringsordrens dato eller nummer, som TE
 * oppgir (GR-U16); de andre har det ikke. Påberopelsen har høyst én dato, i et av feltene
 * kategorien har (`datofeltene`). Den er valgfri i formatet, og kommandoen krever den.
 */
const KATEGORIPAR: Skjema[] = HOVEDKATEGORIER.flatMap((h) => {
  const under: readonly string[] = KATEGORIER[h];
  const andre = under.filter((u) => u !== 'endringsordre');
  const par: Skjema[] = [];
  for (const dato of datofeltene(h, andre[0]))
    par.push({
      properties: {
        hovedkategori: { const: h },
        underkategori: { enum: andre },
        ...ikkeI(['endringsordre', ...OPPGITTE_DATOER.filter((d) => d !== dato)]),
      },
    });
  if (under.includes('endringsordre'))
    par.push({
      properties: {
        hovedkategori: { const: h },
        underkategori: { const: 'endringsordre' },
        ...ikkeI(OPPGITTE_DATOER),
      },
      required: ['endringsordre'],
    });
  return par;
});

/** Innholdet i påberopelsen, etter `KRAVINNHOLD`. */
export const FORHOLDSINNHOLD: { properties: Skjema; required: string[]; anyOf?: Skjema[] } = {
  properties: {
    hovedkategori: { enum: HOVEDKATEGORIER },
    underkategori: { enum: UNDERKATEGORIER },
    endringsordre: TEKST,
    paalegg_mottatt: DATO,
    klar_over_forholdet: DATO,
  },
  required: ['hovedkategori', 'underkategori'],
  anyOf: KATEGORIPAR,
};

/** Skjemaet for standpunktet til forholdet, etter `STANDPUNKT`. */
export const STANDPUNKT_I_FORHOLDET: Record<'forhold', Skjema> = {
  forhold: objekt({ ...artfelt('forhold'), resultat: { enum: [...FORHOLDSRESULTATER] } }, [
    'id',
    'art',
    'resultat',
  ]),
};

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

/** Brevet eller dokumentet varselet står i. */
export const stedet = ({ henvisning: h }: VarselIPaaberopelsen): string =>
  'dokument' in h ? h.dokument : h.hendelse;

/**
 * Svaret på forholdet i det nye formatet (#3524). Uten `innsigelser` har byggherren ingen
 * innsigelse mot varselet, for kommandoen krever at de svarer på det (VS-U146 punkt 12).
 */
export const NYTT_SVAR_PAA_FORHOLDET: Skjema = objekt(
  {
    id: ID,
    spor: { const: 'forhold' },
    gjelder: ID,
    erstatter: ID,
    regelversjon: { type: 'integer' },
    varslingsplikt: { const: true },
    innsigelser: {
      type: 'array',
      minItems: 1,
      items: objekt(
        {
          hjemmel: { const: '32.2' },
          mener: { enum: [...MENER_OM_VARSELET] },
        },
        ['hjemmel', 'mener']
      ),
    },
    godkjenner: objekt({ resultat: { enum: ['godkjent', 'avslaatt', 'frafalt'] } }, ['resultat']),
  },
  ['id', 'spor', 'gjelder', 'regelversjon', 'godkjenner']
);

/** Svaret på forholdet slik brevet lagrer det, av svaret med standpunktene og det frosne grunnlaget. */
export function nyttSvarPaaForholdet(svar: Record<string, unknown>): Record<string, unknown> {
  const standpunkter = svar.standpunkter as Record<string, unknown>[];
  const om = (art: Standpunktsart) => standpunkter.find((s) => s.art === art);
  const { regelversjon, varslingsplikt } = svar.beslutningsgrunnlag as Beslutningsgrunnlag;
  const resultat = om('forhold')!.resultat;
  const varselet = om('rettidighet');
  return {
    id: svar.id,
    spor: 'forhold',
    gjelder: svar.gjelder,
    ...(svar.erstatter === undefined ? {} : { erstatter: svar.erstatter }),
    regelversjon,
    ...(varslingsplikt ? { varslingsplikt: true } : {}),
    ...(varselet?.i_tide === false
      ? { innsigelser: [{ hjemmel: '32.2', mener: varselet.mener }] }
      : {}),
    godkjenner: { resultat: resultat === 'paalegg_frafalt' ? 'frafalt' : resultat },
  };
}

/** ID-en til standpunktet i svaret på forholdet, som et senere brev viser til (#3168). */
export const standpunktId = (svar: string, art: 'rettidighet' | 'forhold') => `${svar}/${art}`;

/**
 * Standpunktene i den tolkede formen, regnet av svaret i det nye formatet. Varselet rettidigheten
 * gjelder, står ikke i svaret, og settes av saken før brevet (`oversettForholdet`).
 */
export function standpunkterINyttSvar(svar: Record<string, unknown>, sti: string): Standpunkt[] {
  const innsigelser = (svar.innsigelser ?? []) as { mener: MenerOmVarselet }[];
  const { resultat } = svar.godkjenner as { resultat: 'godkjent' | 'avslaatt' | 'frafalt' };
  const [innsigelsen] = innsigelser;
  if (innsigelser.length > 1)
    throw new Uforstaatt(
      `${sti}: byggherren har én innsigelse etter punkt 32.2 for alle varslene (VS-U146)`
    );
  const id = svar.id as string;
  return [
    ...(svar.varslingsplikt === true || innsigelsen
      ? [
          {
            id: standpunktId(id, 'rettidighet'),
            art: 'rettidighet' as const,
            gjelder: svar.gjelder as string,
            hjemmel: '32.2' as const,
            iTide: !innsigelsen,
            ...(innsigelsen ? { mener: innsigelsen.mener } : {}),
          },
        ]
      : []),
    {
      id: standpunktId(id, 'forhold'),
      art: 'forhold',
      resultat: resultat === 'frafalt' ? 'paalegg_frafalt' : resultat,
    },
  ];
}

/**
 * Påberopelsen av forholdet, etter `KRAVINNHOLD.forhold`. Kategorien er tekst og ikke
 * `Hovedkategori`: det syntetiske kravet i `svaretBlirEndringsordre` er ikke lest mot skjemaet.
 * Datoene er valgfrie (VS-U26).
 */
export interface Forholdsinnhold {
  hovedkategori: string | null;
  underkategori: string | null;
  endringsordre: string | null;
  datoer: Readonly<Record<OppgittDatofelt, string | null>>;
}

/** Påberopelsen av forholdet i kravet. Uten krav er alle feltene `null`. */
export function innholdIForholdet(krav: Pick<Krav, 'innhold'> | null | undefined): Forholdsinnhold {
  const innhold = krav?.innhold ?? {};
  return {
    hovedkategori: tekst(innhold.hovedkategori),
    underkategori: tekst(foersteUnderkategori(innhold.underkategori as string | string[] | null)),
    endringsordre: tekst(innhold.endringsordre),
    datoer: {
      paalegg_mottatt: tekst(innhold.paalegg_mottatt),
      klar_over_forholdet: tekst(innhold.klar_over_forholdet),
    },
  };
}

/**
 * Koden for forholdet brevet påberoper (GR-U31): underkategorien i kravet i forholdssporet i et
 * brev uten svar, eller `null`.
 */
export function paaberoptForholdskode(d: Pick<Dokument, 'krav' | 'svar'>): Underkategori | null {
  if (d.svar.length) return null;
  const { underkategori } = innholdIForholdet(d.krav.find((k) => k.spor === 'forhold'));
  return (UNDERKATEGORIER as readonly (string | null)[]).includes(underkategori)
    ? (underkategori as Underkategori)
    : null;
}

/** Hovedkategorien og den første underkategorien i påberopelsen. */
export function kategori(krav: Pick<Krav, 'innhold'> | null | undefined) {
  const { hovedkategori, underkategori } = innholdIForholdet(krav);
  return { hovedkategori, underkategori };
}

function standpunktIForholdet(e: Record<string, unknown>): Standpunkt | null {
  return e.art === 'forhold'
    ? { id: e.id as string, art: 'forhold', resultat: e.resultat as never }
    : null;
}

/** Lesingen av svaret på påberopelsen (`SVARLESING` i `format/leser.ts`). */
export const LESING_I_FORHOLDET = {
  gjentas: false,
  rettidighet: [],
  subsidiaertVerdi: null,
  standpunkt: standpunktIForholdet,
} satisfies Svarlesing;

/** Innsigelsen som åpner laget for forholdet, med varselet den gjelder (OV-U32, VS-U86). */
export type ForutsetningIForholdet = { innsigelse: '32.2'; gjelder: string };

/**
 * Det standpunktet `s` i et tidligere lag rammer et senere lag i forholdet med (OV-U32): varselet
 * etter § 32.2 som byggherren gjør gjeldende at kom for sent, som i brevet (`erInnsigelse` i
 * `brevtekst.ts`). Skjemaet (`lagIForholdet` i `kommando.ts`) og visningen leser det samme. Om
 * innsigelsen har virkning og et lag, står i virkningene.
 */
export function innsigelsenIForholdet(s: Standpunkt): ForutsetningIForholdet | null {
  return s.art === 'rettidighet' && s.hjemmel === '32.2' && !s.iTide
    ? { innsigelse: s.hjemmel, gjelder: s.gjelder }
    : null;
}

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
