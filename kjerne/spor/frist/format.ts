/**
 * Formatet for fristen (#1783): skjemaene for fristkravet, standpunktene og utregningen i svaret,
 * og tilgangen til kravinnholdet og utregningen med typen for sporet. De felles modulene i
 * `format/` slår opp her.
 */

import { FRISTRESULTATER, type Fristresultat } from '../../regler/typer.ts';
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
import { VARSELSPOR } from '../../typer.ts';
import type {
  LagtTil,
  VarselOmFristen,
  Fristrad,
  Fristutregning,
  Hjemmel,
  Krav,
  Postfrist,
  Standpunkt,
  Standpunktsart,
  Standpunktsvirkning,
  Svar,
} from '../../typer.ts';
import { kontrollerRadene } from '../poster/format.ts';
import { kategori } from '../forhold/format.ts';

/** En innsigelse som gir et eget lag i fristsvaret (KA-U78, KA-U84, KA-U86). */
export function erInnsigelseIFristen(s: Standpunkt): boolean {
  return (
    (s.art === 'hindring' && !s.oppfylt) ||
    ((s.art === 'spesifisering' || s.art === 'rettidighet') && !s.iTide)
  );
}

/** En innsigelse i fristen som rammer et senere lag (KA-U78, KA-U81). */
export type InnsigelseIFristen = { innsigelse: '33.4' | '33.6.2' | '33.6.1' | 'hindring' };

/**
 * Det standpunktet `s` i et tidligere lag rammer et senere lag i fristen med (OV-U32), etter
 * sporets predikat (`erInnsigelseIFristen`). Innsigelsene i fristen gjelder hele kravet (KA-U78),
 * så skjemaet (`lagIFristen` i `kommando.ts`) og brevet (`svarlagene.ts` i visningen) leser det samme.
 */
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

/**
 * VS-U96 punkt 32: svaret gjelder varselet etter § 33.4 som står alene, ikke en kravversjon. Det har
 * bare standpunktet til varselet. Utledningen kontrollerer at `gjelder` er varselet
 * (`kontrollerSvarPaaVarselet` i `utledning/kontroller.ts`).
 */
export const svaretGjelderFristvarselet = (svar: Pick<Svar, 'standpunkter'>): boolean =>
  svar.standpunkter.length === 1 &&
  svar.standpunkter[0]!.art === 'rettidighet' &&
  svar.standpunkter[0]!.hjemmel === '33.4';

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

/** VS-U146 nr. 8–9. TE kan velge et varsel gitt etter en annen bestemmelse.
 * Nummeret er plassen i hele dokumentet, også når noen punkter ikke er valgbare. */
export function fristvarselpunkt(d: LagtTil, varsel: string) {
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
  return { id: p.id, hjemmel: p.hjemmel, nummer: d.innhold.length > 1 ? i + 1 : null };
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
      viser_til: liste(lagret ? VARSEL_OM_FRISTEN : FRISTVARSELVALG),
    },
    required: lagret ? ['frister', 'viser_til'] : ['frister'],
  };
}

/** HF-U1, LV-U18 punkt 3: forespørselen etter § 33.6.2 fristkravet svarer på. */
export const RELASJON_I_FRISTKRAVET: Record<string, Skjema> = { gjelder: ID };

/** Skjemaene for standpunktene i svaret på fristkravet, etter `STANDPUNKT`. */
export const STANDPUNKT_I_FRISTEN: Record<
  'ikke_svar' | 'hindring' | 'spesifisering' | 'dager',
  Skjema
> = {
  // VS-U95: `gjelder` er TEs begrunnelse etter § 33.6.2 annet ledd b.
  ikke_svar: objekt({ ...artfelt('ikke_svar'), gjelder: ID, hjemmel: { const: '33.6.2' } }, [
    'id',
    'art',
    'gjelder',
    'hjemmel',
  ]),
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
      maatte_forstaa: liste(
        objekt({ frist: ID, dager: { type: 'integer', minimum: 0 } }, ['frist', 'dager'])
      ),
    },
    ['id', 'art', 'gjelder', 'hjemmel', 'i_tide']
  ),
  // KA-U74: ett standpunkt om dagene for hver frist i kravet.
  dager: objekt({ ...artfelt('dager'), gjelder: ID, blir_null: { const: true } }, [
    'id',
    'art',
    'gjelder',
  ]),
};

const FRISTRESULTAT: Skjema = { enum: [...FRISTRESULTATER] };
const DAGER_I_SVARET: Skjema = { type: 'integer', minimum: 0 };

/**
 * Serverens utregning etter B-13, etter `UTREGNINGSSKJEMA`: én rad per frist, med dagene for den
 * fristen. Svaret har ingen sum (KA-U74, U-12).
 */
export const UTREGNINGSSKJEMA_I_FRISTEN: Skjema = objekt(
  {
    frister: liste(
      objekt(
        {
          gjelder: ID,
          resultat: FRISTRESULTAT,
          godkjent_dager: DAGER_I_SVARET,
          subsidiaert_resultat: FRISTRESULTAT,
          subsidiaert_godkjent_dager: DAGER_I_SVARET,
          // KA-U78, OV-U32: dagene i hvert lag. `kontrollerUtregningenIFristen` kontrollerer dem.
          lag: liste(
            objekt({ lag: { type: 'integer', minimum: 1 }, dager: DAGER_I_SVARET }, [
              'lag',
              'dager',
            ])
          ),
        },
        ['gjelder', 'resultat', 'godkjent_dager', 'lag']
      )
    ),
  },
  [],
  // VS-U96 punkt 32: svaret på varselet etter § 33.4 som står alene har ingen utregning
  // (`svaretGjelderFristvarselet`).
  [{ required: ['frister'] }, objekt({}, [])]
);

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

/** Fristkravet, etter `KRAVINNHOLD.frist`. */
export interface Fristinnhold {
  viser_til: readonly VarselOmFristen[];
  frister: FristIKravet[];
  trekker: string[];
}

/** Fristkravet i kravet. */
export const innholdIFristen = (krav: Pick<Krav, 'innhold'>): Fristinnhold => ({
  viser_til: krav.innhold.viser_til as Fristinnhold['viser_til'],
  frister: krav.innhold.frister as FristIKravet[],
  trekker: (krav.innhold.trekker as string[] | undefined) ?? [],
});

/** Fristen slik kontrakten betegner den: nummeret, når den har et, og navnet (U-1). */
export const betegnelsen = (f: { nummer?: string | null; navn: string }): string =>
  f.nummer ? `${f.nummer} ${f.navn}` : f.navn;

/**
 * Utregningen i et svar på fristen (#1777). Den lagrede formen er `Svar.utregning`, og leseren
 * kontrollerer den mot `UTREGNINGSSKJEMA` i `format/format.ts`. Frysingen før skrivingen leser
 * standpunktene med en utregning som ikke er kontrollert, så et felt kan mangle der.
 */
export const utregningIFristen = (utregning: Record<string, unknown>): Fristutregning =>
  utregning as unknown as Fristutregning;

/** Dagene byggherren godkjente for hver frist i svaret, per lag fra det første. */
export const dageneILagene = (utregning: Record<string, unknown>): Map<string, number[]> =>
  new Map(utregningIFristen(utregning).frister.map((f) => [f.gjelder, f.lag.map((l) => l.dager)]));

/**
 * Svaret godkjenner dager for en frist i et av lagene (HF-U23 punkt 1). Svaret på varselet etter
 * § 33.4 har ingen utregning og godkjenner ingen dager (VS-U96 punkt 32).
 */
export const godkjennerDagerIEtLag = (utregning: Record<string, unknown>): boolean =>
  'frister' in utregning &&
  [...dageneILagene(utregning).values()].some((lagene) => lagene.some((d) => d > 0));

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
function standpunktIFristen(e: Data, utregning: Data, sti: string): Standpunkt | null {
  const id = e.id as string;
  switch (e.art) {
    case 'ikke_svar':
      return { id, art: 'ikke_svar', gjelder: e.gjelder as string, hjemmel: '33.6.2' };
    case 'hindring':
      return { id, art: 'hindring', oppfylt: e.oppfylt as boolean };
    case 'spesifisering': {
      // VS-U4: dagene byggherren måtte forstå, står bare når spesifiseringen kom for sent.
      if (e.i_tide === 'maatte_forstaa' in e)
        throw new Uforstaatt(
          `${sti}: dagene i standpunktet etter § 33.6.1 stemmer ikke med rettidigheten`
        );
      const maatteForstaa = e.maatte_forstaa as { frist: string; dager: number }[] | undefined;
      return {
        id,
        art: 'spesifisering',
        gjelder: e.gjelder as string,
        hjemmel: '33.6.1',
        iTide: e.i_tide as boolean,
        ...(maatteForstaa ? { maatteForstaa: maatteForstaa.map((m) => ({ ...m })) } : {}),
      };
    }
    case 'dager': {
      const gjelder = e.gjelder as string;
      const rad = radenFor(utregning, gjelder, sti);
      if ((rad.subsidiaert_godkjent_dager ?? rad.godkjent_dager) === undefined)
        throw new Uforstaatt(
          `${sti}: raden for fristen ${gjelder} har ikke dagene i det siste laget`
        );
      return {
        id,
        art: 'dager',
        gjelder,
        resultat: (rad.subsidiaert_resultat ?? rad.resultat) as Fristresultat,
        vurdert: (rad.subsidiaert_godkjent_dager ?? rad.godkjent_dager) as number,
        ...(e.blir_null ? { blirNull: true } : {}),
      };
    }
    default:
      return null;
  }
}

/**
 * Rekkefølgen i svaret: rettidigheten, standpunktet om at begrunnelsen ikke er et svar, hindringen
 * og spesifiseringen én gang (VS-U17, VS-U95, KA-U78),
 * og så dagene for hver frist, én gang per frist og i samme rekkefølge som radene i utregningen.
 * Dagene byggherren måtte forstå, gjelder de samme fristene (D-5).
 */
function kontrollerStandpunkteneIFristen(ut: Standpunkt[], utregning: Data, sti: string): void {
  if (svaretGjelderFristvarselet({ standpunkter: ut })) {
    if ('frister' in utregning)
      throw new Uforstaatt(`${sti}: svaret på varselet etter § 33.4 har ingen utregning`);
    return;
  }
  if (!ut.some((s) => s.art === 'dager'))
    throw new Uforstaatt(`${sti}: svaret på frist mangler standpunktet dager`);
  if (!('frister' in utregning))
    throw new Uforstaatt(`${sti}: svaret på kravet om fristforlengelse har ingen utregning`);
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
  const dagene = ut.flatMap((s) => (s.art === 'dager' ? [s.gjelder] : []));
  const radene = utregningIFristen(utregning).frister;
  if (dagene.join() !== radene.map((r) => r.gjelder).join())
    throw new Uforstaatt(`${sti}: radene i utregningen er ikke én per frist i standpunktene`);
  for (const r of radene) {
    if ('subsidiaert_resultat' in r !== 'subsidiaert_godkjent_dager' in r)
      throw new Uforstaatt(
        `${sti}: utregningen for fristen ${r.gjelder} har bare halvparten av det subsidiære standpunktet`
      );
  }
  const spesifisering = ut.find((s) => s.art === 'spesifisering');
  const maatteForstaa =
    spesifisering?.art === 'spesifisering' ? spesifisering.maatteForstaa : undefined;
  if (maatteForstaa && maatteForstaa.map((m) => m.frist).join() !== dagene.join())
    throw new Uforstaatt(
      `${sti}: dagene byggherren måtte forstå, gjelder ikke de samme fristene som standpunktene om dagene`
    );
}

/**
 * KA-U78, OV-U32: dagene innsigelsen i laget `lag` gir fristen `d`, med lagene i `virkninger`: 0
 * for preklusjon etter § 33.4 eller § 33.6.2 og for at fremdriften ikke ble hindret, dagene
 * byggherren måtte forstå for spesifiseringen, og de vurderte dagene i laget uten innsigelse. Et
 * lag uten standpunkt gir 0.
 * Utregningen regner dagene i lagene med den (`regnUtFristen`), og lesingen kontrollerer dem.
 */
export function dagerILaget(
  standpunkter: readonly Standpunkt[],
  virkninger: readonly Standpunktsvirkning[],
  d: Extract<Standpunkt, { art: 'dager' }>,
  lag: number
): number {
  const iLaget = new Set(virkninger.flatMap((v) => (v.virkning === lag ? [v.standpunkt] : [])));
  if (!iLaget.size) return 0;
  const s = standpunkter.find((x) => iLaget.has(x.id) && erInnsigelseIFristen(x));
  if (s?.art === 'spesifisering') return s.maatteForstaa!.find((m) => m.frist === d.gjelder)!.dager;
  return s ? 0 : d.vurdert;
}

/**
 * KA-U78, OV-U32: hver rad har ett lag for hvert lag i beslutningsgrunnlaget (`kontrollerRadene`),
 * med dagene standpunktet i laget gir fristen (`dagerILaget`). Dagene er aldri upåvirket. Det
 * første laget er `godkjent_dager`, og det subsidiære står bare med mer enn ett lag.
 */
function kontrollerUtregningenIFristen(
  ut: Standpunkt[],
  utregning: Data,
  virkninger: Standpunktsvirkning[],
  sti: string
): void {
  if (svaretGjelderFristvarselet({ standpunkter: ut })) return;
  const feil = (hva: string) => new Uforstaatt(`${sti}.utregning.frister: ${hva}`);
  const dagene = ut.filter((s) => s.art === 'dager');
  const rader = utregningIFristen(utregning).frister;
  kontrollerRadene(rader, dagene, virkninger, 'dagene', feil, (r, d, i) => {
    // OV-U100.
    if (virkninger.find((v) => v.standpunkt === d.id)?.virkning === 'upaavirket')
      throw feil(`rad ${i + 1} har dagene upåvirket, men hver påberopelse i fristen rammer dem`);
    r.lag.forEach((l, n) => {
      if (l.dager !== dagerILaget(ut, virkninger, d, n + 1))
        throw feil(`rad ${i + 1} har ikke dagene standpunktet i lag ${n + 1} gir fristen`);
    });
    // Arbeidsvalget 15.11 i #1905 punkt 1.
    if (r.resultat === 'avslaatt' && r.godkjent_dager !== 0)
      throw feil(`rad ${i + 1} avslår fristen prinsipalt, men godkjenner dager`);
    if (r.subsidiaert_resultat === 'avslaatt' && r.subsidiaert_godkjent_dager !== 0)
      throw feil(`rad ${i + 1} avslår fristen subsidiært, men godkjenner dager`);
    if (r.lag[0]!.dager !== r.godkjent_dager)
      throw feil(
        `rad ${i + 1} har ikke dagene byggherren godkjenner prinsipalt i det første laget`
      );
    if (r.lag.length > 1 !== 'subsidiaert_godkjent_dager' in r)
      throw feil(
        `rad ${i + 1} har ikke det subsidiære standpunktet nøyaktig når svaret har mer enn ett lag`
      );
  });
}

/** VS-U24: ett standpunkt for hver bestemmelse, § 33.4 før § 33.6.2. */
function kontrollerHjemleneIFristen(hjemler: Hjemmel[], sti: string): void {
  if (hjemler.length > 1 && (hjemler[0] !== '33.4' || hjemler[1] !== '33.6.2'))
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
  kontrollerUtregningen: kontrollerUtregningenIFristen,
  // § 33.6.2 (VS-U17, VS-U19): fristen har også rettidigheten av svaret på forespørselen.
  rettidighet: ['33.6.2'],
  subsidiaertVerdi: null,
  kontrollerHjemlene: kontrollerHjemleneIFristen,
} satisfies Svarlesing;

/** Hjemmelen for hindringen: punkt 33.3 for force majeure, ellers 33.1. Brevet og skjemaene viser den. */
export const hindringenEtter = (paaberopelse: Krav | null | undefined): string =>
  kategori(paaberopelse).hovedkategori === 'force_majeure' ? '33.3' : '33.1';
