/**
 * Formatet for fristen (#1783): skjemaene for fristkravet, standpunktene og utregningen i svaret,
 * og tilgangen til kravinnholdet og utregningen med typen for sporet. De felles modulene i
 * `format/` slår opp her.
 */

import {
  artfelt,
  KALENDERDAG,
  ID,
  liste,
  objekt,
  TEKST,
  Uforstaatt,
  type Skjema,
  type Svarlesing,
} from '../../format/skjema.ts';
import { FRISTINNSIGELSER } from '../../typer.ts';
import type {
  Foresporselshenvisning,
  VarselOmFristen,
  Fristrad,
  Fristutregning,
  Hjemmel,
  Krav,
  Postfrist,
  Standpunkt,
  Standpunktsart,
  Fristinnsigelse,
  Svar,
} from '../../typer.ts';
import { kategori } from '../forhold/format.ts';

/** En innsigelse i fristsvaret (KA-U78, KA-U84, KA-U86). */
export function erInnsigelseIFristen(s: Standpunkt): boolean {
  return (
    (s.art === 'hindring' && !s.oppfylt) ||
    ((s.art === 'spesifisering' || s.art === 'rettidighet') && !s.iTide)
  );
}

/** En innsigelse i fristen som gir et vilkår (KA-U78, KA-U81). */
export type InnsigelseIFristen = { innsigelse: '33.4' | '33.6.2' | '33.6.1' | 'hindring' };

export function innsigelsenIFristen(s: Standpunkt): InnsigelseIFristen | null {
  if (!erInnsigelseIFristen(s)) return null;
  if (s.art === 'rettidighet')
    return s.hjemmel === '33.4' || s.hjemmel === '33.6.2' ? { innsigelse: s.hjemmel } : null;
  if (s.art === 'spesifisering') return { innsigelse: '33.6.1' };
  if (s.art === 'hindring') return { innsigelse: 'hindring' };
  return null;
}

/** Et standpunkt som vises én gang for hele fristkravet (BF-45, U-3 og U-4). */
export function gjelderHeleFristkravet(s: Standpunkt): boolean {
  return (
    s.art === 'hindring' ||
    s.art === 'rettidighet' ||
    s.art === 'ikke_svar' ||
    (s.art === 'spesifisering' && !erInnsigelseIFristen(s))
  );
}

/** Standpunktene i svaret på fristkravet, etter `TILLATTE_STANDPUNKTER`. */
export const TILLATTE_STANDPUNKTER_I_FRISTEN: { art: Standpunktsart; paakrevd: boolean }[] = [
  // § 33.4, så § 33.6.2 (VS-U17). Én for hver hjemmel (`kontrollerHjemleneIFristen`).
  { art: 'rettidighet', paakrevd: false },
  { art: 'rettidighet', paakrevd: false },
  // VS-U95: i stedet for rettidigheten etter § 33.6.2 (`kontrollerStandpunkteneIFristen`).
  { art: 'ikke_svar', paakrevd: false },
  { art: 'hindring', paakrevd: false },
  { art: 'spesifisering', paakrevd: false },
  // Påkrevd i svaret på kravet, ikke i svaret på varselet (`kontrollerStandpunkteneIFristen`).
  { art: 'dager', paakrevd: false },
];

/** VS-U146 punkt 8 og 16. Hjemmelen skiller varsler med samme utsagns-ID. */
export function fristvarseletsHjemmel({ standpunkter }: Pick<Svar, 'standpunkter'>) {
  if (standpunkter.length !== 1) return null;
  const p = standpunkter[0]!;
  if (p.art === 'spesifisering' || p.art === 'ikke_svar') return p.hjemmel;
  return p.art === 'rettidighet' && (p.hjemmel === '33.4' || p.hjemmel === '33.6.2')
    ? p.hjemmel
    : null;
}

export const svaretGjelderFristvarselet = (svar: Pick<Svar, 'standpunkter'>): boolean =>
  fristvarseletsHjemmel(svar) !== null;

const DAGER: Skjema = { type: 'integer', minimum: 1 };

/**
 * Én frist i kravet med dagene for den (KA-U73, KA-U74, KA-U79): en frist i fristtabellen for
 * prosjektet (`frist_id`), eller en frist som ikke er registrert, med nummeret og navnet
 * kontrakten gir den. I kommandoen sender klienten bare `frist_id` og dagene for en registrert
 * frist, og `id` bare for å erstatte en frist som ikke er registrert. Serveren setter `id`, og
 * nummeret og navnet fra fristtabellen (`kommandoer/skriving.ts`). Kravet har ingen sum (U-1).
 */
function fristIKravet(lagret: boolean): Skjema {
  return {
    anyOf: [
      objekt(
        {
          id: ID,
          frist_id: { type: 'integer', minimum: 1 },
          ...(lagret ? { nummer: TEKST, navn: TEKST } : {}),
          dager: DAGER,
        },
        lagret ? ['id', 'frist_id', 'navn', 'dager'] : ['frist_id', 'dager']
      ),
      objekt(
        { id: ID, nummer: TEKST, navn: TEKST, dager: DAGER },
        lagret ? ['id', 'navn', 'dager'] : ['navn', 'dager']
      ),
    ],
  };
}

const DOKUMENT = { dokument: ID, dato: KALENDERDAG };
export const FRISTDOKUMENTVALG = objekt({ varsel: ID, ...DOKUMENT }, [
  'varsel',
  'dokument',
  'dato',
]);
const FRISTVARSELVALG = {
  anyOf: [objekt({ kravet: { const: true } }, ['kravet']), FRISTDOKUMENTVALG],
};
const I_DOKUMENT = objekt({ ...DOKUMENT, element: ID }, ['dokument', 'dato']);
export const FRISTVARSEL_I_DOKUMENT = objekt(
  { id: ID, hjemmel: { const: '33.4' }, henvisning: I_DOKUMENT },
  ['id', 'hjemmel', 'henvisning']
);
const VARSEL_OM_FRISTEN = objekt(
  {
    id: ID,
    hjemmel: { const: '33.4' },
    henvisning: {
      anyOf: [I_DOKUMENT, objekt({ hendelse: ID, dato: KALENDERDAG }, ['hendelse', 'dato'])],
    },
  },
  ['id', 'hjemmel', 'henvisning']
);

export const FORESPORSLER = liste(
  objekt({ hendelse: ID, element: ID, dato: KALENDERDAG }, ['hendelse', 'element', 'dato'])
);

/**
 * Innholdet i fristkravet, lagret eller i kommandoen, etter `KRAVINNHOLD`. `trekker` er fristene
 * fra forrige versjon TE trekker (KA-U76).
 */
export function fristinnhold(lagret: boolean): {
  properties: Skjema;
  required: string[];
  anyOf?: Skjema[];
} {
  return {
    properties: {
      frister: liste(fristIKravet(lagret)),
      trekker: liste(ID),
      svarer_paa: FORESPORSLER,
      viser_til: liste(lagret ? VARSEL_OM_FRISTEN : FRISTVARSELVALG),
    },
    required: lagret ? ['frister', 'viser_til'] : ['frister'],
  };
}

/** Skjemaene for standpunktene i svaret på fristkravet, etter `STANDPUNKT`. */
const DAGER_I_SVARET: Skjema = { type: 'integer', minimum: 0 };

export const STANDPUNKT_I_FRISTEN: Record<
  'ikke_svar' | 'hindring' | 'spesifisering' | 'dager',
  Skjema
> = {
  // VS-U95: `gjelder` er TEs begrunnelse etter § 33.6.2 annet ledd b.
  ikke_svar: objekt(
    {
      ...artfelt('ikke_svar'),
      foresporsler: FORESPORSLER,
      gjelder: ID,
      hjemmel: { const: '33.6.2' },
    },
    ['foresporsler', 'id', 'art', 'gjelder', 'hjemmel']
  ),
  hindring: objekt({ ...artfelt('hindring'), oppfylt: { type: 'boolean' } }, [
    'id',
    'art',
    'oppfylt',
  ]),
  // `gjelder` er kravet. Dagene byggherren måtte forstå, står for hver frist i kravet (D-5).
  spesifisering: objekt(
    {
      ...artfelt('spesifisering'),
      gjelder: ID,
      hjemmel: { const: '33.6.1' },
      i_tide: { type: 'boolean' },
    },
    ['id', 'art', 'gjelder', 'hjemmel', 'i_tide']
  ),
  dager: objekt(
    {
      ...artfelt('dager'),
      gjelder: ID,
      dager: DAGER_I_SVARET,
      hvis_tapt: DAGER_I_SVARET,
      dager_maatte_forstaa: DAGER_I_SVARET,
      gjelder_ikke: liste({ enum: [...FRISTINNSIGELSER] }),
      blir_null: { const: true },
    },
    ['id', 'art', 'gjelder', 'dager']
  ),
};

/** En frist i fristtabellen for prosjektet, slik serveren gir den i `Kontekst` (GFK-U18). */
export interface Registrertfrist {
  fristId: number;
  /** `null` når kontrakten ikke nummererer fristen. */
  nummer: string | null;
  navn: string;
}

/** En frist i en lagret kravversjon, med dagene for den (KA-U74, KA-U79). */
export interface FristIKravet {
  id: string;
  /** Fristen i fristtabellen, eller ingen når fristen ikke er registrert. */
  frist_id?: number;
  nummer?: string;
  navn: string;
  dager: number;
}

/** En frist i en ny kravversjon, lagret eller i kommandoen, der feltene ikke er kontrollert. */
export type Fristinndata = { id?: unknown; frist_id?: unknown; nummer?: unknown; navn?: unknown };

/**
 * Samme frist i kontrakten: den samme fristen i fristtabellen, eller samme nummer og navn for en
 * frist som ikke er registrert. Løsningen skiller ikke en skrivefeil fra en annen frist (KA-U79).
 */
export const fristnoekkel = (p: Fristinndata): string =>
  p.frist_id !== undefined ? `registrert ${p.frist_id}` : `angitt ${p.nummer ?? ''}\u0000${p.navn}`;

/** Fristkravet, etter `KRAVINNHOLD.frist`. */
export interface Fristinnhold {
  svarer_paa: Foresporselshenvisning[];
  viser_til: readonly VarselOmFristen[];
  frister: FristIKravet[];
  trekker: string[];
}

/** Fristkravet i kravet. */
export const innholdIFristen = (krav: Pick<Krav, 'innhold'>): Fristinnhold => ({
  svarer_paa: (krav.innhold.svarer_paa as Foresporselshenvisning[] | undefined) ?? [],
  viser_til: krav.innhold.viser_til as Fristinnhold['viser_til'],
  frister: krav.innhold.frister as FristIKravet[],
  trekker: (krav.innhold.trekker as string[] | undefined) ?? [],
});

/** Fristen slik kontrakten betegner den: nummeret, når den har et, og navnet (U-1). */
export const betegnelsen = (f: { nummer?: string | null; navn: string }): string =>
  f.nummer ? `${f.nummer} ${f.navn}` : f.navn;

/** Det utledede svaret, med en rad per frist i kravets rekkefølge. */
export const utregningIFristen = (utregning: Record<string, unknown>): Fristutregning =>
  utregning as unknown as Fristutregning;

export const dagtallene = (utregning: Record<string, unknown>): Map<string, number[]> =>
  new Map(
    utregningIFristen(utregning).frister.map((f) => [f.gjelder, f.alternativer.map((l) => l.dager)])
  );

/**
 * Svaret godkjenner dager for en frist i minst ett alternativ (HF-U23 punkt 1). Svaret på varselet etter
 * § 33.4 har ingen utregning og godkjenner ingen dager (VS-U96 punkt 32).
 */
export const godkjennerDager = (utregning: Record<string, unknown>): boolean =>
  'frister' in utregning &&
  [...dagtallene(utregning).values()].some((tall) => tall.some((d) => d > 0));

/**
 * Det svaret prinsipalt sier om en frist i kravet. `avslaatt` er at kravet om fristen er avslått,
 * også når varselet kom for sent (EO-U73 ledd 1).
 */
export type Dagsvaret = Postfrist & { avslaatt: boolean };

/** Dagsvarene i svaret på kravversjonen, i kravets rekkefølge. Tomt uten en utregning. */
export function dagsvarene(krav: Krav, { utregning }: Pick<Svar, 'utregning'>): Dagsvaret[] {
  if (!('frister' in utregning)) return [];
  return innholdIFristen(krav).frister.map((f) => {
    const { resultat, godkjent_dager: dager } = radenFor(utregning, f.id, 'svaret');
    return { ...f, dager, avslaatt: resultat === 'avslaatt' };
  });
}

type Data = Record<string, unknown>;

/** Raden for fristen `gjelder` i utregningen. */
const radenFor = (utregning: Data, gjelder: string, sti: string): Fristrad => {
  const rad =
    'frister' in utregning
      ? utregningIFristen(utregning).frister.find((r) => r.gjelder === gjelder)
      : undefined;
  if (!rad) throw new Uforstaatt(`${sti}: utregningen har ingen rad for fristen ${gjelder}`);
  return rad;
};

/** Standpunktene som er fristens egne, lest av det lagrede svaret. Rettidigheten leses felles. */
function standpunktIFristen(e: Data): Standpunkt | null {
  const id = e.id as string;
  switch (e.art) {
    case 'ikke_svar':
      return {
        id,
        art: 'ikke_svar',
        foresporsler: e.foresporsler as Foresporselshenvisning[],
        gjelder: e.gjelder as string,
        hjemmel: '33.6.2',
      };
    case 'hindring':
      return { id, art: 'hindring', oppfylt: e.oppfylt as boolean };
    case 'spesifisering':
      return {
        id,
        art: 'spesifisering',
        gjelder: e.gjelder as string,
        hjemmel: '33.6.1',
        iTide: e.i_tide as boolean,
      };
    case 'dager':
      return {
        id,
        art: 'dager',
        gjelder: e.gjelder as string,
        vurdert: e.dager as number,
        ...('hvis_tapt' in e ? { hvisTapt: e.hvis_tapt as number } : {}),
        ...('dager_maatte_forstaa' in e
          ? { dagerMaatteForstaa: e.dager_maatte_forstaa as number }
          : {}),
        ...('gjelder_ikke' in e ? { gjelderIkke: [...(e.gjelder_ikke as Fristinnsigelse[])] } : {}),
        ...(e.blir_null ? { blirNull: true } : {}),
      };
    default:
      return null;
  }
}

/**
 * Rekkefølgen i svaret: rettidigheten, standpunktet om at begrunnelsen ikke er et svar, hindringen
 * og spesifiseringen én gang (VS-U17, VS-U95, KA-U78),
 * og så dagene én gang per frist. Kravets rekkefølge prøves mot kravversjonen.
 */
function kontrollerStandpunkteneIFristen(ut: Standpunkt[], _utregning: Data, sti: string): void {
  if (svaretGjelderFristvarselet({ standpunkter: ut })) return;
  for (const art of ['hindring', 'spesifisering', 'dager'])
    if (!ut.some((s) => s.art === art))
      throw new Uforstaatt(`${sti}: svaret på frist mangler standpunktet ${art}`);
  if (!ut.some((s) => s.art === 'rettidighet' && s.hjemmel === '33.4'))
    throw new Uforstaatt(`${sti}: svaret mangler standpunktet etter punkt 33.4`);
  const rekkefoelge = ['rettidighet', 'ikke_svar', 'hindring', 'spesifisering', 'dager'];
  let forrige = 0;
  for (const s of ut) {
    const plass = rekkefoelge.indexOf(s.art);
    if (plass < forrige || (plass === forrige && s.art !== 'rettidighet' && s.art !== 'dager'))
      throw new Uforstaatt(`${sti}: standpunktet ${s.art} står i feil rekkefølge i fristen`);
    forrige = plass;
  }
  // VS-U88 punkt 8, VS-U95: ett standpunkt etter § 33.6.2 om begrunnelsen.
  if (
    ut.some((s) => s.art === 'ikke_svar') &&
    ut.some((s) => s.art === 'rettidighet' && s.hjemmel === '33.6.2')
  )
    throw new Uforstaatt(`${sti}: svaret har to standpunkter etter § 33.6.2`);
}

/** VS-U163 punkt 3 og 5. Unntaket gjelder bare den nevnte innsigelsen. */
function gjelderFristen(p: Standpunkt, unntak: readonly Fristinnsigelse[] = []): boolean {
  const i = innsigelsenIFristen(p)?.innsigelse;
  return i !== undefined && (i === 'hindring' || !unntak.includes(i));
}

/** LV-U107. En innsigelse betinger bare standpunktet der begge gjelder samme frist. */
export function vilkaarMedFrister(
  standpunkter: readonly Standpunkt[],
  punkt: Standpunkt,
  avvist: boolean,
  utenVirkning: readonly string[] = []
) {
  if (utenVirkning.includes(punkt.id)) return null;
  const innsigelse = erInnsigelseIFristen(punkt);
  const frister = punkt.art === 'dager' ? [punkt] : standpunkter.filter((p) => p.art === 'dager');
  const aktuelle = innsigelse
    ? frister.filter((d) => gjelderFristen(punkt, d.gjelderIkke))
    : frister;
  if (frister.length && !aktuelle.length) return null;
  const foran = [];
  for (const p of standpunkter) {
    if (p === punkt || p.art === 'dager') break;
    if (utenVirkning.includes(p.id)) continue;
    const felles = aktuelle.filter((d) => gjelderFristen(p, d.gjelderIkke));
    if (felles.length) foran.push({ punkt: p, frister: felles.map((d) => d.gjelder) });
  }
  return punkt.art === 'dager' ||
    innsigelse ||
    (punkt.art === 'hindring' && avvist) ||
    foran.some((v) => v.punkt.art === 'rettidighet')
    ? foran
    : null;
}

/** Grunnene som må falle før standpunktet får virkning (KA-U84, VS-U95). */
export function vilkaarForFriststandpunkt(
  standpunkter: readonly Standpunkt[],
  punkt: Standpunkt,
  avvist: boolean,
  utenVirkning: readonly string[] = []
): Standpunkt[] | null {
  return vilkaarMedFrister(standpunkter, punkt, avvist, utenVirkning)?.map((v) => v.punkt) ?? null;
}

/** VS-U24: ett standpunkt for hver bestemmelse, § 33.4 før § 33.6.2. */
function kontrollerHjemleneIFristen(hjemler: Hjemmel[], sti: string): void {
  if (
    hjemler.length > 2 ||
    (hjemler.length > 1 && (hjemler[0] !== '33.4' || hjemler[1] !== '33.6.2'))
  )
    throw new Uforstaatt(
      `${sti}: rettidigheten står ${hjemler.map((h) => `etter § ${h}`).join(', ')}, men bare § 33.4 og deretter § 33.6.2 er lov`
    );
}

/** Lesingen av svaret på fristkravet, etter `SVARLESING` i `format/leser.ts`. */
export const LESING_I_FRISTEN = {
  standpunkt: standpunktIFristen,
  // KA-U74: dagene gjentar seg per frist, så rekkefølgen kontrolleres av
  // `kontrollerStandpunkteneIFristen`.
  gjentas: true,
  kontrollerStandpunktene: kontrollerStandpunkteneIFristen,
  // § 33.6.2 (VS-U17, VS-U19): fristen har også rettidigheten av svaret på forespørselen.
  rettidighet: ['33.6.2'],
  subsidiaertVerdi: null,
  kontrollerHjemlene: kontrollerHjemleneIFristen,
} satisfies Svarlesing;

/** Hjemmelen for hindringen: punkt 33.3 for force majeure, ellers 33.1. Brevet og skjemaene viser den. */
export const hindringenEtter = (paaberopelse: Krav | null | undefined): string =>
  kategori(paaberopelse).hovedkategori === 'force_majeure' ? '33.3' : '33.1';
