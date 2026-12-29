/**
 * Formatet for forholdet (#1783): skjemaene for påberopelsen og standpunktet i svaret, datoen
 * TE oppgir etter VS-U26, og tilgangen til kravinnholdet med typen for sporet. De felles
 * modulene i `format/` slår opp her.
 */

import { varsleneEtter } from '../../format/varselendringer.ts';
import { foersteUnderkategori } from '../../regler/forhold.ts';
import type { Forholdsresultat } from '../../regler/typer.ts';
import {
  HOVEDKATEGORIER,
  KATEGORIER,
  UNDERKATEGORIER,
  type Hovedkategori,
  type Underkategori,
} from '../../format/koder.ts';
import {
  DATO,
  FOERST_GITT,
  MOT_VARSLENE,
  lesVarselIder,
  ID,
  objekt,
  tekst,
  TEKST,
  type Skjema,
  Uforstaatt,
} from '../../format/skjema.ts';
import type {
  Dokument,
  Krav,
  FoerstGitt,
  MenerOmVarselet,
  OppgittDatofelt,
  Standpunkt,
  VarselIPaaberopelsen,
} from '../../typer.ts';
import { MENER_OM_VARSELET } from '../../typer.ts';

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

export { VARSLER_I_PAABEROPELSEN, VARSELENDRINGENE } from '../../format/varselendringer.ts';

/** Brevet eller dokumentet varselet står i. */
export const stedet = ({ henvisning: h }: VarselIPaaberopelsen): string =>
  'dokument' in h ? h.dokument : h.hendelse;

// To punkter i samme dokument kan brukes hver for seg, også etter en annen bestemmelse.
export const varselkilden = ({ id, henvisning: h }: VarselIPaaberopelsen): string =>
  'dokument' in h ? (h.element ?? id) : h.hendelse;

/**
 * Varslene påberopelsen `krav` bygger på, det som ble sendt først, først. Samme dag avgjør rekkefølgen i
 * journalen (OV-U104). Et bytte og en rettet dato er med (VS-U146 punkt 11). Et dokument har ingen plass i den når utfallet utledes, så det står foran brevene.
 */
export function ordnedeVarsler(
  brev: readonly Dokument[],
  krav: Pick<Krav, 'id' | 'varsler'> | null | undefined
): VarselIPaaberopelsen[] {
  const rekken = brev.map((h) => h.id);
  const plassen = (v: VarselIPaaberopelsen) =>
    'dokument' in v.henvisning ? -1 : rekken.indexOf(v.henvisning.hendelse);
  return [...varsleneEtter(krav ?? {}, brev)].sort(
    (a, b) => a.henvisning.dato.localeCompare(b.henvisning.dato) || plassen(a) - plassen(b)
  );
}

/** Elementet i hvert brev, eller varsel-ID-en når varselet står i et dokument. */
export function varselkilder(
  brev: readonly Dokument[],
  krav: Pick<Krav, 'id' | 'varsler'> | null | undefined
): string[] {
  return ordnedeVarsler(brev, krav).map((v) => elementetMedVarselet(v, brev)?.id ?? v.id);
}

/**
 * Varselutsagnet, eller påberopelsen som selv er varselet, i et tidligere brev fra totalentreprenøren.
 * Med `element` er det et varsel etter en annen bestemmelse, eller et krav.
 */
export function elementetMedVarselet(
  v: VarselIPaaberopelsen,
  brev: Iterable<Dokument>
): Pick<Krav, 'id' | 'dokument'> | undefined {
  const { henvisning } = v;
  if ('dokument' in henvisning) return undefined;
  for (const d of brev) {
    if (d.id !== henvisning.hendelse) continue;
    const { element } = henvisning;
    const varselet =
      element !== undefined
        ? [...d.utsagn.filter((u) => u.art === 'varsel'), ...d.krav].find((x) => x.id === element)
        : varseletEtter322(d, v.id);
    return varselet && { id: varselet.id, dokument: d.id };
  }
  return undefined;
}

/** Varselet etter § 32.2 med ID-en i brevet: et utsagn, eller påberopelsen som selv er varselet. */
const varseletEtter322 = (d: Dokument, id: string): { id: string } | undefined =>
  d.utsagn.find((u) => u.art === 'varsel' && u.hjemmel === '32.2' && u.id === id) ??
  d.krav.find((k) => k.varsler?.some((x) => x.id === id && stedet(x) === d.id));

/**
 * FM-60. Varslingsplikten ved sending og innsigelsen etter punkt 32.2 er uavhengige (VS-U167).
 */
export const NYTT_SVAR_PAA_FORHOLDET: Skjema = objekt(
  {
    id: ID,
    spor: { const: 'forhold' },
    gjelder: ID,
    erstatter: ID,
    regelversjon: { type: 'integer', minimum: 1 },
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

/** FM-60. Ett samlet svar og høyst én innsigelse mot alle varslene. */
export interface SvarPaaForholdet {
  godkjenner: { resultat: 'godkjent' | 'avslaatt' | 'frafalt' };
  innsigelser?: {
    hjemmel: '32.2';
    mener: MenerOmVarselet;
    mot_varslene: string[] | 'uten_varsel';
    foerst_gitt?: FoerstGitt[];
  }[];
}

export const godkjennerForholdet = (resultat: unknown, innsigelse: boolean) =>
  resultat === 'godkjent' && !innsigelse;

/** Samme identitet i brevet og i senere henvisninger (#3168). */
export function rettidighetEtter322(
  svar: string,
  gjelder: string,
  innsigelse?: NonNullable<SvarPaaForholdet['innsigelser']>[number]
): Standpunkt {
  return {
    id: `${svar}/rettidighet`,
    art: 'rettidighet',
    gjelder,
    hjemmel: '32.2',
    iTide: !innsigelse,
    ...(innsigelse && {
      mener: innsigelse.mener,
      alleVarslene: lesVarselIder(innsigelse.mot_varslene),
      ...(innsigelse.foerst_gitt && { foerstGitt: innsigelse.foerst_gitt }),
    }),
  };
}

export function standpunktenePaaForholdet(
  svar: SvarPaaForholdet,
  id: string,
  varsel: string,
  omVarselet: boolean,
  sti: string
): Standpunkt[] {
  const { godkjenner, innsigelser = [] } = svar;
  if (innsigelser.length > 1)
    throw new Uforstaatt(
      `${sti}: byggherren har én innsigelse etter punkt 32.2 for alle varslene (VS-U146)`
    );
  const resultat: Forholdsresultat =
    godkjenner.resultat === 'frafalt' ? 'paalegg_frafalt' : godkjenner.resultat;
  return [
    ...(innsigelser.length || omVarselet ? [rettidighetEtter322(id, varsel, innsigelser[0])] : []),
    { id: `${id}/forhold`, art: 'forhold', resultat },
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

export type ForutsetningIForholdet = { innsigelse: '32.2'; gjelder: string };

export function innsigelsenIForholdet(s: Standpunkt): ForutsetningIForholdet | null {
  return s.art === 'rettidighet' && s.hjemmel === '32.2' && !s.iTide
    ? { innsigelse: s.hjemmel, gjelder: s.gjelder }
    : null;
}

export { varsleneEtter, varseloppslag, type KjentVarsel } from '../../format/varselendringer.ts';
