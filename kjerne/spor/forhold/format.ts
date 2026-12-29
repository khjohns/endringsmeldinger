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
  FOERST_GITT,
  MOT_VARSLENE,
  lesVarselIder,
  ID,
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
  FoerstGitt,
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

export { VARSLER_I_PAABEROPELSEN, VARSELENDRINGENE } from '../../format/varselendringer.ts';

/** Brevet eller dokumentet varselet står i. */
export const stedet = ({ henvisning: h }: VarselIPaaberopelsen): string =>
  'dokument' in h ? h.dokument : h.hendelse;

// To punkter i samme dokument kan brukes hver for seg, også etter en annen bestemmelse.
export const varselkilden = ({ id, henvisning: h }: VarselIPaaberopelsen): string =>
  'dokument' in h ? (h.element ?? id) : h.hendelse;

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
          mot_varslene: MOT_VARSLENE,
          foerst_gitt: FOERST_GITT,
        },
        ['hjemmel', 'mener', 'mot_varslene']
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
      ? {
          innsigelser: [
            {
              hjemmel: '32.2',
              mener: varselet.mener,
              mot_varslene: varselet.mot_varslene,
              foerst_gitt: varselet.foerst_gitt,
            },
          ],
        }
      : {}),
    godkjenner: { resultat: resultat === 'paalegg_frafalt' ? 'frafalt' : resultat },
  };
}

/** ID-en til standpunktet i svaret på forholdet, som et senere brev viser til (#3168). */
export const standpunktId = (svar: string, art: 'rettidighet' | 'forhold') => `${svar}/${art}`;

/**
 * Standpunktene i den tolkede formen, regnet av svaret i det nye formatet. Innsigelsen gjelder alle varslene.
 * Det første for lagene settes av saken før brevet (`oversettForholdet`).
 */
export function standpunkterINyttSvar(svar: Record<string, unknown>, sti: string): Standpunkt[] {
  const innsigelser = (svar.innsigelser ?? []) as {
    mener: MenerOmVarselet;
    mot_varslene: unknown;
    foerst_gitt: FoerstGitt[];
  }[];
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
            ...(innsigelsen
              ? {
                  foerstGitt: innsigelsen.foerst_gitt,
                  mener: innsigelsen.mener,
                  alleVarslene: lesVarselIder(innsigelsen.mot_varslene),
                }
              : {}),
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

export { varsleneEtter, varseloppslag, type KjentVarsel } from '../../format/varselendringer.ts';
