/**
 * Lagringsformatet for hendelsene TS-kjernen skriver og leser (B-10, #273,
 * designnotatet `docs/design-hendelsesformat-2026-10-09.md`). Én rad per
 * dokument. Hvert krav, svar, utsagn og hver opplysning har en UUID fra
 * serveren, og relasjonene står som `gjelder` og `erstatter`.
 *
 * Utenom brevhodet og rammeteksten har `data` ingen `null` eller tom liste, og ingen tom streng. Et felt som
 * mangler, betyr at parten ikke har sagt det, eller at det ikke hører til arten.
 * Et ukjent felt, en ukjent art eller et felt arten krever som mangler, gjør
 * raden ikke forstått (4.4, MM-U2). Skjemaene her er formen, sammen med skjemaene for et spor
 * i `spor/<spor>/format.ts` som de slår opp i (#1783); lesereglene som går på tvers av radene,
 * står i `utledning/kontroller.ts`.
 *
 * Registeret over typene og artene er `docs/datamodell/kjernehendelser.toml`
 * (#320), og en vakttest holder det likt med det som eksporteres her.
 */

import {
  artfelt,
  DATO,
  ID,
  KALENDERDAG,
  liste,
  FOERST_GITT,
  MOT_VARSLENE,
  objekt,
  TEKST,
  type Skjema,
} from './skjema.ts';
import {
  FORHOLDSINNHOLD,
  STANDPUNKT_I_FORHOLDET,
  VARSELENDRINGENE,
  VARSLER_I_PAABEROPELSEN,
  TILLATTE_STANDPUNKTER_I_FORHOLDET,
} from '../spor/forhold/format.ts';
import {
  fristinnhold,
  RELASJON_I_FRISTKRAVET,
  STANDPUNKT_I_FRISTEN,
  TILLATTE_STANDPUNKTER_I_FRISTEN,
  UTREGNINGSSKJEMA_I_FRISTEN,
} from '../spor/frist/format.ts';
import {
  STANDPUNKT_I_VEDERLAGET,
  TILLATTE_STANDPUNKTER_I_VEDERLAGET,
  UTREGNINGSSKJEMA_I_VEDERLAGET,
  vederlagsinnhold,
  VISER_TIL_VARSEL,
} from '../spor/vederlag/format.ts';
import {
  VARSELSPOR,
  PUNKTARTER,
  RELASJONSARTER,
  SAKSTYPENE,
  SPOR,
  type Hjemmel,
  type Spor,
  type Standpunktsart,
  type Utsagnsart,
  DOKUMENTTYPER,
  KORRESPONDANSETYPER,
  SENDEMAATER,
  erKravspor,
} from '../typer.ts';
import { MENER_OM_VARSELET } from '../typer.ts';

/** Formatversjonen kjernen skriver. Står i kolonnen `format`. */
export const FORMAT = 5;

export const FORMAT_MED_BREVOPPBYGNING = 2;
export const FORMAT_MED_BREVHODE = 2;
/** LV-U100: ordene rundt brevteksten og ledetekstene i punktene fryses med brevet. */
export const FORMAT_MED_RAMMETEKST = 3;
/** LV-U103: opplysningene om avsenderen fryses med brevhodet. */
export const FORMAT_MED_PARTSOPPLYSNINGER = 4;
/** #3160: deler i blankettform (`Blankett`) og ordene rundt dem (`Blankettramme`). */
export const FORMAT_MED_BLANKETT = 5;

/**
 * Det høyeste formatet kjernen leser. Et nytt format leses i én versjon av
 * kjernen før det skrives i den neste, så en tilbakerulling ett trinn ikke
 * stopper noen sak (B-10, #316). `FORMAT` er aldri høyere.
 */
export const LESERFORMAT = 5;

export const HENDELSESTYPER = [
  'sak_opprettet',
  'dokument_registrert',
  'dokument_lagt_til',
  'henvisning_fra_sak',
] as const;

/** Hjemmelen for rettidigheten i sporet: § 32.2 i forholdet, § 34.1.2 i vederlaget, § 33.4 i fristen. */
export const HJEMMEL: Record<Spor, Hjemmel> = {
  forhold: '32.2',
  vederlag: '34.1.2',
  frist: '33.4',
};

/**
 * Standpunktene et svar i sporet kan ha, i rekkefølgen brevet setter dem.
 * Rekkefølgen avgjør hva som er prinsipalt og subsidiært (vedtaket 05.10 om
 * avslag sammen med § 32.2). Arten i sporet uten `?` må finnes.
 */
export const TILLATTE_STANDPUNKTER: Record<Spor, { art: Standpunktsart; paakrevd: boolean }[]> = {
  forhold: TILLATTE_STANDPUNKTER_I_FORHOLDET,
  vederlag: TILLATTE_STANDPUNKTER_I_VEDERLAGET,
  frist: TILLATTE_STANDPUNKTER_I_FRISTEN,
};

/**
 * Innholdet i en kravversjon per spor, uten `id`, `spor` og `erstatter`.
 * Kommandoen bruker det samme. Et krav på 0 kr eller 0 dager er ikke et krav om
 * noe (KA-U8). Kategorien har kjernens koder, ikke katalogens (#335). TEs
 * beskrivelse av forholdet står bare i brevteksten, som kravets utdypning (A8 i
 * paragrafmatrisen).
 */
export const KRAVINNHOLD: Record<
  Spor,
  { properties: Skjema; required: string[]; anyOf?: Skjema[] }
> = {
  forhold: FORHOLDSINNHOLD,
  vederlag: vederlagsinnhold(true),
  frist: fristinnhold(true),
};

/** Relasjonene i en kravversjon ut over `erstatter`, per spor. */
const RELASJONER_I_KRAVET: Record<Spor, Record<string, Skjema>> = {
  forhold: VARSLER_I_PAABEROPELSEN,
  vederlag: {},
  frist: RELASJON_I_FRISTKRAVET,
};

const sporfelt = (spor: Spor) => ({ id: ID, spor: { const: spor } });

export const KRAV: Record<Spor, Skjema> = Object.fromEntries(
  SPOR.map((s) => [
    s,
    objekt(
      {
        ...sporfelt(s),
        erstatter: ID,
        ...RELASJONER_I_KRAVET[s],
        ...KRAVINNHOLD[s].properties,
      },
      ['id', 'spor', ...KRAVINNHOLD[s].required],
      KRAVINNHOLD[s].anyOf
    ),
  ])
) as Record<Spor, Skjema>;

export const STANDPUNKT: Record<Standpunktsart, Skjema> = {
  rettidighet: objekt(
    {
      ...artfelt('rettidighet'),
      gjelder: ID,
      hjemmel: { enum: ['32.2', '33.4', '33.6.2', '34.1.2', '34.1.3', '34.3.3', '34.4'] },
      i_tide: { type: 'boolean' },
      // VS-U5, OV-U22: beløpet byggherren godkjenner for posten etter begrensningen etter § 34.1.3.
      begrenset_beloep: { type: 'number', minimum: 0 },
      mener: { enum: [...MENER_OM_VARSELET] },
      mot_varslene: MOT_VARSLENE,
      foerst_gitt: FOERST_GITT,
      utpekt: { const: true },
    },
    ['id', 'art', 'gjelder', 'hjemmel', 'i_tide']
  ),
  ...STANDPUNKT_I_FORHOLDET,
  ...STANDPUNKT_I_VEDERLAGET,
  ...STANDPUNKT_I_FRISTEN,
};

/** Serverens utregning etter B-13. Forholdet har ingen. */
export const UTREGNINGSSKJEMA: Record<Spor, Skjema | null> = {
  forhold: null,
  vederlag: UTREGNINGSSKJEMA_I_VEDERLAGET,
  frist: UTREGNINGSSKJEMA_I_FRISTEN,
};

export const BESLUTNINGSGRUNNLAG: Skjema = objekt(
  {
    regelversjon: { type: 'integer' },
    // Tom når ingen standpunkter har et lag, som i svaret på varselet etter § 34.4 (KA-U64, VS-U79).
    virkninger: {
      type: 'array',
      items: objekt({ standpunkt: ID, lag: { type: 'integer', minimum: 1 } }, [
        'standpunkt',
        'lag',
      ]),
    },
    upaavirket: liste(ID),
    uten_virkning: liste(ID),
    linje: TEKST,
    sammenfall: { type: 'boolean' },
    varslingsplikt: { type: 'boolean' },
    // MM-U69: står ikke når svaret ikke ble lest med noen innsigelse, som i et svar lagret før feltet.
    innsigelser_lest_med: {
      type: 'array',
      minItems: 1,
      items: objekt(
        {
          gjelder: ID,
          hjemmel: {
            enum: ['34.1.2', '34.3.3', '34.4'],
          },
        },
        ['gjelder', 'hjemmel']
      ),
    },
  },
  ['regelversjon', 'virkninger', 'linje']
);

export const SVAR: Record<Spor, Skjema> = Object.fromEntries(
  SPOR.map((s) => {
    const utregning = UTREGNINGSSKJEMA[s];
    return [
      s,
      objekt(
        {
          ...sporfelt(s),
          gjelder: ID,
          erstatter: ID,
          // HF-U23 punkt 1 og 2: akseptfristen, bare i et svar på vederlag eller frist.
          ...(erKravspor(s) ? { paaberopelse: ID, akseptfrist: KALENDERDAG } : {}),
          // VS-U96 punkt 38: svaret bare på varselet i kravversjonen.
          ...(s === 'frist' ? { bare_varselet: { const: true } } : {}),
          ...(s === 'frist'
            ? { godkjenner_hele_kravet: { type: 'boolean' }, maa_godtas_paa_nytt: { const: true } }
            : {}),
          standpunkter: { type: 'array', minItems: 1 },
          ...(utregning ? { utregning } : {}),
          beslutningsgrunnlag: BESLUTNINGSGRUNNLAG,
        },
        ['id', 'spor', 'gjelder', 'standpunkter', 'beslutningsgrunnlag'].concat(
          utregning ? ['utregning'] : [],
          s === 'forhold' ? [] : ['paaberopelse']
        )
      ),
    ];
  })
) as Record<Spor, Skjema>;

/** VS-U146 punkt 16 og MM-U79: et eget varselsvar har bare standpunktene og brevets identitet og regelversjon. */
const vederlagssvar = {
  ...sporfelt('vederlag'),
  gjelder: ID,
  erstatter: ID,
  paaberopelse: ID,
  standpunkter: { type: 'array', minItems: 1 },
  regelversjon: { type: 'integer', minimum: 1 },
} as const;
const paakrevdIVederlagssvaret = [
  'id',
  'spor',
  'gjelder',
  'paaberopelse',
  'standpunkter',
  'regelversjon',
];
export const SVAR_PAA_VEDERLAGSVARSEL = objekt(vederlagssvar, paakrevdIVederlagssvaret);

/** VS-U165: svaret på kravet lagrer også plikten og godkjenningen. */
export const NYTT_SVAR_I_VEDERLAGET = objekt(
  {
    ...vederlagssvar,
    akseptfrist: KALENDERDAG,
    svarplikt_3412: { type: 'boolean' },
    godkjenner_hele_kravet: { type: 'boolean' },
    maa_godtas_paa_nytt: { const: true },
  },
  [...paakrevdIVederlagssvaret, 'svarplikt_3412', 'godkjenner_hele_kravet']
);

/** Feltene i en post om vederlaget, i utsagnet og i kommandoen (EO-U43, GFK-U37, GFK-U38, punkt 24). */
export const VEDERLAG_I_POSTEN = {
  saerskilt: { const: 'produktivitet' },
  oppgjoersform: { enum: ['tilbud', 'enhetspriser', 'regningsarbeid'] },
  justert: { const: true },
  beloep: { type: 'number' },
  fradrag: { const: true },
  overslag: { type: 'number', exclusiveMinimum: 0 },
};

/** Dagene i en post om fristen. 0 dager er lov (EO-U49 punkt 21). */
const DAGER_I_POSTEN = { type: 'integer', minimum: 0 };
const FRIST_ID = { type: 'integer', minimum: 1 };

/** En frist i kontrakten med dagene i en post om fristen (`Postfrist`). */
export const POSTFRIST = objekt(
  { frist_id: FRIST_ID, nummer: TEKST, navn: TEKST, dager: DAGER_I_POSTEN },
  ['navn', 'dager']
);

/**
 * En frist i posten i kommandoen: en registrert frist med `frist_id`, eller en frist som ikke er
 * registrert, med nummeret og navnet. Kjernen fyller inn nummeret og navnet fra fristtabellen.
 */
export const POSTFRIST_I_KOMMANDOEN = {
  anyOf: [
    objekt({ frist_id: FRIST_ID, dager: DAGER_I_POSTEN }, ['frist_id', 'dager']),
    objekt({ nummer: TEKST, navn: TEKST, dager: DAGER_I_POSTEN }, ['navn', 'dager']),
  ],
};

/** EO-U49 punkt 39 og 40, EO-U59 regel 1: utsagnene i tidligere endringsordrer en post erstatter. */
const ERSTATTER = { type: 'array', minItems: 1, items: ID };

/** En post som står bak et bestridt utsagn (`StaaendePost`). */
const STAAENDE_POST = {
  anyOf: [
    objekt(
      {
        id: ID,
        navn: TEKST,
        endringsordre: TEKST,
        spor: { const: 'vederlag' },
        oppgjoersform: VEDERLAG_I_POSTEN.oppgjoersform,
        justert: VEDERLAG_I_POSTEN.justert,
        beloep: VEDERLAG_I_POSTEN.beloep,
        fradrag: VEDERLAG_I_POSTEN.fradrag,
      },
      ['id', 'navn', 'endringsordre', 'spor', 'oppgjoersform']
    ),
    objekt(
      {
        id: ID,
        navn: TEKST,
        endringsordre: TEKST,
        spor: { const: 'frist' },
        frister: { type: 'array', minItems: 1, items: POSTFRIST },
      },
      ['id', 'navn', 'endringsordre', 'spor', 'frister']
    ),
  ],
};

/** Konsekvensene av endringen i endringsordren (BF-06), i utsagnet og i kommandoen. */
export const KONSEKVENSER = objekt(
  {
    sha: { type: 'boolean' },
    kvalitet: { type: 'boolean' },
    annet: { type: 'boolean' },
    beskrivelse: TEKST,
  },
  ['sha', 'kvalitet', 'annet']
);

const FALLER_BORT = { type: 'array', minItems: 1, items: ID };

/** `Forholdsutfall`. */
const FORHOLDSUTFALL = {
  anyOf: [
    objekt({ forholdet: { const: 'tapt' }, faller_bort: FALLER_BORT }, ['forholdet']),
    objekt({ saken: { const: 'avsluttet' }, faller_bort: FALLER_BORT }, ['saken']),
  ],
};

const OPPGJOER_I_UTFALLET = {
  anyOf: [
    objekt({ beloep: { type: 'number' } }, ['beloep']),
    objekt({ dager: { type: 'integer', minimum: 0 } }, []),
    objekt(
      {
        form: { enum: ['enhetspriser', 'regningsarbeid', 'avslaatt', 'tapt', 'ikke_sagt'] },
        justert: { const: true },
        begrenset_av: liste({ enum: ['34.1.3', '34.3.3'] }),
        staar_igjen: TEKST,
      },
      ['form']
    ),
  ],
};
const BREVUTFALL = {
  anyOf: [
    ...FORHOLDSUTFALL.anyOf,
    objekt({ kravet: { const: 'trukket' } }, ['kravet']),
    objekt(
      {
        betinget: { const: true },
        poster: liste(
          objekt(
            {
              gjelder: ID,
              krevd: OPPGJOER_I_UTFALLET,
              godtatt: {
                anyOf: [
                  ...OPPGJOER_I_UTFALLET.anyOf,
                  objekt({ venter_paa: { const: 'tilbud' } }, ['venter_paa']),
                ],
              },
              innsigelser: liste(
                objekt({ hjemmel: TEKST, gjelder: ID, mot_varslene: liste(ID) }, ['hjemmel'])
              ),
            },
            ['gjelder', 'krevd', 'godtatt']
          )
        ),
      },
      ['poster']
    ),
  ],
};

export const UTSAGN: Record<Utsagnsart, Skjema> = {
  // VS-U48, VS-U52: varslene etter § 34.3.3 første ledd og § 34.4.
  // VS-U86 punkt 12: datoen TE ble klar over at utgiftene ville påløpe, bare etter § 34.1.3.
  // VS-U87 punkt 27: arbeidet bare etter § 34.3.3 og § 34.4.
  varsel: objekt(
    {
      ...artfelt('varsel'),
      hjemmel: { enum: ['32.2', '33.4', '34.1.2', '34.1.3', '34.3.3', '34.4'] },
      klar_over_utgiftene: KALENDERDAG,
      arbeid: { type: 'string', minLength: 1 },
      gjelder: { type: 'string', minLength: 1 },
      utgifter: { enum: ['produktivitet', 'rigg_og_drift'] },
    },
    ['id', 'art', 'hjemmel'],
    [
      { properties: { hjemmel: { const: '34.1.3' }, arbeid: { enum: [] } } },
      {
        properties: {
          hjemmel: { enum: ['34.3.3', '34.4'] },
          klar_over_utgiftene: { enum: [] },
          gjelder: { enum: [] },
          utgifter: { enum: [] },
        },
      },
      {
        properties: {
          arbeid: { enum: [] },
          klar_over_utgiftene: { enum: [] },
          gjelder: { enum: [] },
          utgifter: { enum: [] },
        },
      },
    ]
  ),
  trekk: objekt({ ...artfelt('trekk'), gjelder: ID, utfall: BREVUTFALL }, ['id', 'art', 'gjelder']),
  aksept: objekt(
    {
      ...artfelt('aksept'),
      gjelder: ID,
      regelversjon: { type: 'integer' },
      utfall: BREVUTFALL,
    },
    ['id', 'art', 'gjelder', 'regelversjon']
  ),
  foresporsel: objekt({ ...artfelt('foresporsel'), hjemmel: { const: '33.6.2' } }, [
    'id',
    'art',
    'hjemmel',
  ]),
  foresporselssvar: objekt({ ...artfelt('foresporselssvar'), gjelder: ID }, [
    'id',
    'art',
    'gjelder',
  ]),
  // Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): datoen står i samme felt som
  // i kravet, og korrigeringen har nøyaktig én av dem.
  korrigering: objekt(
    {
      ...artfelt('korrigering'),
      gjelder: ID,
      paalegg_mottatt: DATO,
      klar_over_forholdet: DATO,
    },
    ['id', 'art', 'gjelder'],
    [
      { required: ['paalegg_mottatt'], properties: { klar_over_forholdet: { enum: [] } } },
      { required: ['klar_over_forholdet'], properties: { paalegg_mottatt: { enum: [] } } },
    ]
  ),
  ...VARSELENDRINGENE,
  viser_til_varsel: VISER_TIL_VARSEL,
  // VS-U86 punkt 14 (VS-U82): datoen står i samme felt som i varselet.
  kunnskapsdato: objekt(
    { ...artfelt('kunnskapsdato'), gjelder: ID, klar_over_utgiftene: KALENDERDAG },
    ['id', 'art', 'gjelder', 'klar_over_utgiftene']
  ),
  innlegg: objekt({ ...artfelt('innlegg'), gjelder: ID }, ['id', 'art', 'gjelder']),
  // GR-U34 punkt 6: et dokument i saken, eller dokumenttypen, datoen og identifikasjonen.
  henvisning_til_svar: objekt(
    {
      ...artfelt('henvisning_til_svar'),
      gjelder: ID,
      korrespondanse: ID,
      dokumenttype: { enum: [...DOKUMENTTYPER] },
      dato: KALENDERDAG,
      identifikasjon: TEKST,
    },
    ['id', 'art', 'gjelder'],
    [
      {
        required: ['korrespondanse'],
        properties: {
          dokumenttype: { enum: [] },
          dato: { enum: [] },
          identifikasjon: { enum: [] },
        },
      },
      {
        required: ['dokumenttype', 'dato', 'identifikasjon'],
        properties: { korrespondanse: { enum: [] } },
      },
    ]
  ),
  // EO-U49 punkt 5 og 20: ingen, én eller flere KOE-saker, og én beskrivelse.
  endringsordre: objekt(
    {
      ...artfelt('endringsordre'),
      omfatter: { type: 'array', items: ID },
      beskrivelse: TEKST,
      konsekvenser: KONSEKVENSER,
    },
    ['id', 'art', 'omfatter', 'beskrivelse']
  ),
  // EO-U49 punkt 21–24, EO-U43, GFK-U37 og GFK-U38: posten om vederlaget eller fristen.
  post: objekt(
    {
      ...artfelt('post'),
      spor: { enum: ['vederlag', 'frist'] },
      gjelder: { type: 'array', items: ID },
      omtale: TEKST,
      ...VEDERLAG_I_POSTEN,
      frister: { type: 'array', minItems: 1, items: POSTFRIST },
      gjengir: ID,
      erstatter: ERSTATTER,
    },
    ['id', 'art', 'spor', 'gjelder'],
    [
      {
        required: ['oppgjoersform'],
        properties: { spor: { const: 'vederlag' }, frister: { enum: [] }, gjengir: { enum: [] } },
      },
      {
        required: ['frister'],
        properties: {
          spor: { const: 'frist' },
          ...Object.fromEntries(Object.keys(VEDERLAG_I_POSTEN).map((f) => [f, { enum: [] }])),
        },
      },
    ]
  ),
  // EO-U49 punkt 69 og 70: avslaget på et krav eller en kravpost uten post.
  avslag: objekt(
    {
      ...artfelt('avslag'),
      gjelder: ID,
      saerskilt: { const: 'produktivitet' },
    },
    ['id', 'art', 'gjelder']
  ),
  // EO-U54, EO-U55: utsagnene i endringsordren i EO-saken som KOE-en bestrider.
  bestridelse_av_utsagn: objekt(
    {
      ...artfelt('bestridelse_av_utsagn'),
      endringsordre: ID,
      utsagn: {
        type: 'array',
        minItems: 1,
        items: objekt(
          {
            id: ID,
            spor: { enum: ['vederlag', 'frist'] },
            saerskilt: { const: 'produktivitet' },
            staar: { type: 'array', minItems: 1, items: STAAENDE_POST },
          },
          ['id', 'spor']
        ),
      },
    },
    ['id', 'art', 'endringsordre', 'utsagn']
  ),
};

export const STANDPUNKTSARTER = Object.keys(STANDPUNKT) as Standpunktsart[];
export const UTSAGNSARTER = Object.keys(UTSAGN) as Utsagnsart[];

const AVSNITTSDEL: Skjema = {
  anyOf: [
    objekt({ art: { const: 'tekst' }, tekst: TEKST }, ['art', 'tekst']),
    objekt({ art: { const: 'lagslinje' }, etikett: TEKST, fortsettelse: TEKST }, [
      'art',
      'etikett',
    ]),
    objekt({ art: { const: 'kravpost' }, betegnelse: TEKST, fortsettelse: TEKST }, [
      'art',
      'betegnelse',
    ]),
  ],
};

const STANDPUNKTLEDD = { standpunkt: { const: true } };
const BLANKETTLEDD: Skjema = {
  anyOf: [
    objekt({ art: { const: 'tekst' }, tekst: TEKST, ...STANDPUNKTLEDD }, ['art', 'tekst']),
    objekt(
      { art: { const: 'beloep' }, beloep: { type: 'number' }, tekst: TEKST, ...STANDPUNKTLEDD },
      ['art', 'beloep', 'tekst']
    ),
    objekt(
      {
        art: { const: 'dager' },
        dager: { type: 'integer', minimum: 0 },
        tekst: TEKST,
        ...STANDPUNKTLEDD,
      },
      ['art', 'dager', 'tekst']
    ),
    objekt(
      {
        art: { const: 'brevhenvisning' },
        tekst: TEKST,
        kilde: objekt({ dokument: ID, element: ID }, ['dokument']),
        erklaering: { enum: ['fastholder', 'endrer'] },
        ...STANDPUNKTLEDD,
      },
      ['art', 'tekst', 'kilde']
    ),
    objekt(
      {
        art: { const: 'delhenvisning' },
        del: { type: 'integer', minimum: 1 },
        ...STANDPUNKTLEDD,
      },
      ['art', 'del']
    ),
  ],
};
const BLANKETTEKST = liste(BLANKETTLEDD);
/** Merket for en fotnote, som «*» og «**» (BL-3). */
const FOTNOTEMERKE: Skjema = { type: 'string', pattern: '^[*]+$' };
/** Skilletegnene i den låste teksten står ikke i en celle. */
const CELLETEKST: Skjema = { type: 'string', pattern: '^[^\\t\\n\\r\\f\\v]+$' };
const BLANKETTCELLE = objekt(
  {
    ledetekst: CELLETEKST,
    tekst: { type: 'array', items: BLANKETTLEDD },
    merke: FOTNOTEMERKE,
    tillegg: CELLETEKST,
  },
  ['tekst']
);
const BLANKETTRADRUTER: Skjema[] = [
  objekt(
    {
      art: { const: 'felt' },
      ledetekst: TEKST,
      tillegg: TEKST,
      tekst: BLANKETTEKST,
      verdi: BLANKETTEKST,
    },
    ['art', 'tekst']
  ),
  objekt({ art: { const: 'tallrad' }, ledetekst: TEKST, vilkaar: TEKST, verdi: BLANKETTEKST }, [
    'art',
    'ledetekst',
    'verdi',
  ]),
  objekt(
    {
      art: { const: 'utdypning' },
      ledetekst: TEKST,
      tekster: liste(objekt({ noekkel: ID, navn: TEKST, tekst: TEKST }, ['noekkel', 'tekst'])),
    },
    ['art', 'ledetekst', 'tekster']
  ),
];
const BLANKETTRAD = objekt(
  { noekkel: ID, celler: liste(BLANKETTCELLE), ruter: liste({ anyOf: BLANKETTRADRUTER }) },
  ['noekkel', 'celler']
);
const BLANKETTRUTE: Skjema = {
  anyOf: [
    ...BLANKETTRADRUTER,
    objekt(
      {
        art: { const: 'forutsetning' },
        tekst: BLANKETTEKST,
        deler: liste({ type: 'integer', minimum: 1 }),
      },
      ['art', 'tekst', 'deler']
    ),
    objekt({ art: { const: 'post' }, gjelder: { enum: ['kravpost', 'frist'] }, rad: BLANKETTRAD }, [
      'art',
      'gjelder',
      'rad',
    ]),
    objekt(
      {
        art: { const: 'tabell' },
        gjelder: { enum: ['kravpost', 'frist', 'del'] },
        kolonner: liste(
          objekt(
            {
              overskrift: CELLETEKST,
              merke: FOTNOTEMERKE,
              vilkaar: { enum: ['overskriften', 'fotnoten'] },
            },
            ['overskrift']
          )
        ),
        rader: liste(BLANKETTRAD),
        sum: liste(BLANKETTCELLE),
        fotnoter: liste(objekt({ merke: FOTNOTEMERKE, tekst: BLANKETTEKST }, ['merke', 'tekst'])),
      },
      ['art', 'gjelder', 'kolonner', 'rader']
    ),
  ],
};

export const AVSNITTSOPPBYGNING: Skjema = {
  anyOf: [
    objekt(
      {
        art: { const: 'blankett' },
        del: { type: 'integer', minimum: 1 },
        ruter: liste(BLANKETTRUTE),
      },
      ['art', 'ruter']
    ),
    objekt({ art: { const: 'avsnitt' }, deler: liste(AVSNITTSDEL) }, ['art']),
    objekt(
      {
        art: { const: 'tabell' },
        rader: {
          type: 'array',
          // LV-U97 punkt 1: overskriften og én post, uten sum.
          minItems: 2,
          items: {
            type: 'array',
            minItems: 2,
            items: { type: 'string', pattern: '^[^\\t\\n\\r\\f\\v]+$' },
          },
        },
      },
      ['art', 'rader']
    ),
  ],
};

/**
 * Brevteksten i et brev appen sender (LV-U2, LV-U3, #369): ett avsnitt per element, eller per
 * punkt i et element med punkter (LV-U70), med den låste delen og utdypningen hver for
 * seg (B-13 om begrunnelsestekst).
 */
export const BREVTEKST: Skjema = liste(
  objekt(
    {
      gjelder: ID,
      punkt: ID,
      overskrift: TEKST,
      laast: TEKST,
      utdypning: TEKST,
      poster: liste(ID),
      oppbygning: AVSNITTSOPPBYGNING,
      ledetekst: TEKST,
    },
    ['gjelder', 'laast']
  )
);

const TITTEL_OPPLYSNINGER: Skjema = objekt(
  {
    sak: objekt({ kode: { enum: ['koe', 'eo'] }, loepenummer: { type: 'integer', minimum: 1 } }, [
      'kode',
      'loepenummer',
    ]),
    paaberopt_forhold: ID,
  },
  ['sak']
);

/**
 * Et vedlegg i brevet (LV-U14). Summen er SHA-256 av innholdet, som mellomlageret har den:
 * 64 hex-tegn med små bokstaver, som `vedlegg_sum_form` i basen.
 */
export const VEDLEGG: Skjema = objekt(
  { vedlegg_id: ID, filnavn: TEKST, innhold_sha256: { type: 'string', pattern: '^[0-9a-f]{64}$' } },
  ['vedlegg_id', 'filnavn', 'innhold_sha256']
);

const HODETEKST = { type: ['string', 'null'], minLength: 1 };
const PART_I_HODET = { navn: HODETEKST, organisasjon: HODETEKST };
/** Et objekt der hvert felt står, med `null` for det som mangler. */
const alleFelt = (felt: Record<string, Skjema>): Skjema => objekt(felt, Object.keys(felt));
const ADRESSE: Skjema = {
  anyOf: [
    { type: 'null' },
    alleFelt({ adresse: HODETEKST, postnummer: HODETEKST, poststed: HODETEKST }),
  ],
};
/** LV-U103: opplysningene om avsenderen i format 4, med null for det som mangler. */
const PARTSOPPLYSNINGER: Skjema = alleFelt({
  organisasjonsnummer: HODETEKST,
  organisasjonsform: HODETEKST,
  forretningsadresse: ADRESSE,
  postadresse: ADRESSE,
  epost: HODETEKST,
  telefon: HODETEKST,
});

/**
 * LV-U88: kildene til brevhodet i format 2, med tom liste og null for manglende opplysninger.
 * Avsenderens `opplysninger` står i format 4 og senere, og bare der (LV-U103, kontrollert i leseren).
 */
export const BREVHODE: Skjema = objekt(
  {
    prosjektnavn: HODETEKST,
    kontraktsnavn: HODETEKST,
    websak_saksnummer: HODETEKST,
    avsender: objekt({ ...PART_I_HODET, opplysninger: PARTSOPPLYSNINGER }, [
      'navn',
      'organisasjon',
    ]),
    mottaker: objekt({ ...PART_I_HODET, stilling: HODETEKST }, [
      'navn',
      'stilling',
      'organisasjon',
    ]),
    kopi: {
      type: 'array',
      items: objekt({ navn: TEKST, organisasjon: TEKST }, ['navn', 'organisasjon']),
    },
  },
  ['prosjektnavn', 'kontraktsnavn', 'websak_saksnummer', 'avsender', 'mottaker', 'kopi']
);

const HODELINJER: Skjema = {
  type: 'array',
  items: objekt({ tekst: TEKST, dempet: { type: 'boolean' } }, ['tekst']),
};
const REFERANSEFELT: Skjema = objekt({ etikett: TEKST, verdier: { type: 'array', items: TEKST } }, [
  'etikett',
  'verdier',
]);
const VALGFRITT_REFERANSEFELT = { anyOf: [{ type: 'null' }, REFERANSEFELT] };

/**
 * LV-U100: ordene rundt brevteksten i format 3, med tom liste og null der brevet ikke har dem,
 * som brevhodet.
 */
export const RAMMETEKST: Skjema = objekt(
  {
    avsender: HODELINJER,
    mottaker: HODELINJER,
    deres: REFERANSEFELT,
    vaar: REFERANSEFELT,
    dato: REFERANSEFELT,
    prosjekt: HODETEKST,
    hilsen: HODETEKST,
    underskrift: { type: 'array', items: TEKST },
    kopi: VALGFRITT_REFERANSEFELT,
  },
  ['avsender', 'mottaker', 'deres', 'vaar', 'dato', 'prosjekt', 'hilsen', 'underskrift', 'kopi']
);

/** Ordene rundt brevteksten i et brev i blankettform (#3160). Det brevet ikke har, er `null` eller tomt. */
export const BLANKETTRAMME: Skjema = alleFelt({
  prosjekt: HODETEKST,
  kontrakt: HODETEKST,
  merknad: HODETEKST,
  sak: REFERANSEFELT,
  brev: REFERANSEFELT,
  dato: REFERANSEFELT,
  fra: REFERANSEFELT,
  til: REFERANSEFELT,
  viser_til: { type: 'array', items: alleFelt({ etikett: TEKST, linjer: liste(BLANKETTEKST) }) },
  underskrift: alleFelt({
    overskrift: TEKST,
    navn: {
      type: 'array',
      items: alleFelt({
        etikett: HODETEKST,
        navn: TEKST,
        stilling: HODETEKST,
        telefon: HODETEKST,
      }),
    },
    bekreftelse: HODETEKST,
  }),
  vedlegg: VALGFRITT_REFERANSEFELT,
  kopi: VALGFRITT_REFERANSEFELT,
  bunntekst: { type: 'array', items: TEKST },
});

/** `data` i `dokument_registrert`, som er et brev sendt fra løsningen. Elementene kontrolleres hver for seg etter `spor` eller `art`. */
export const DOKUMENT: Skjema = objekt(
  {
    krav: { type: 'array', minItems: 1 },
    svar: { type: 'array', minItems: 1 },
    utsagn: { type: 'array', minItems: 1 },
    dokumentasjon: liste(VEDLEGG),
    brevtekst: BREVTEKST,
    brevtittel: TEKST,
    brevhode: BREVHODE,
    rammetekst: RAMMETEKST,
    blankettramme: BLANKETTRAMME,
    tittelopplysninger: TITTEL_OPPLYSNINGER,
    traadtittel: TEKST,
    brevnummer: { type: 'integer', minimum: 1 },
    merking: TEKST,
    deres_ref: liste(TEKST),
  },
  []
);

/** Feltene i et punkt i et dokument (`Dokumentpunkt`). Kommandoen har de samme uten `varsel_id`. */
export const PUNKTFELT = {
  id: ID,
  avsender: { enum: ['TE', 'BH'] },
  art: { enum: [...PUNKTARTER] },
  spor: { enum: [...SPOR] },
  hjemmel: { enum: Object.keys(VARSELSPOR) },
  gjelder: TEKST,
  utgifter: { enum: ['produktivitet', 'rigg_og_drift'] },
  svarer_paa: objekt({ hendelse: ID, element: ID, dato: KALENDERDAG }, ['hendelse', 'dato']),
  varsel_id: ID,
};
const DOKUMENTPUNKT: Skjema = objekt(PUNKTFELT, ['id', 'avsender', 'art']);

/** `data` i `dokument_lagt_til`: dokumentet med det partene har sagt i det, og filen (OV-U150, OV-U153). */
export const LAGT_TIL: Skjema = objekt(
  {
    innhold: liste(DOKUMENTPUNKT),
    dokumentasjon: liste(VEDLEGG),
    sendt: KALENDERDAG,
    beskrivelse: TEKST,
    korrespondansetype: { enum: [...KORRESPONDANSETYPER] },
    sendemaate: { enum: [...SENDEMAATER] },
    samme_korrespondanse: ID,
    retter: ID,
  },
  ['innhold', 'dokumentasjon', 'sendt', 'beskrivelse', 'korrespondansetype']
);

/** `data` i `dokument_lagt_til` når dokumentet ikke hører til saken (OV-U18). */
export const IKKE_I_SAKEN: Skjema = objekt({ retter: ID, ikke_i_saken: { const: true } }, [
  'retter',
  'ikke_i_saken',
]);

/** `data` i `sak_opprettet`, med en sakstype kjernen har regler for (MM-U2, #2997). */
export const SAK_OPPRETTET: Skjema = objekt(
  { sakstittel: TEKST, sakstype: { enum: [...SAKSTYPENE] } },
  ['sakstittel', 'sakstype']
);

/** Henvisningsraden (#2998): arten, saken handlingen ble gjort i og raden der. Ingen brevinnhold. */
export const HENVISNING_FRA_SAK: Skjema = objekt(
  {
    art: { enum: [...RELASJONSARTER] },
    fra_sak: ID,
    fra_hendelse: ID,
    utsagn: { type: 'array', minItems: 1, items: ID },
  },
  ['art', 'fra_sak', 'fra_hendelse'],
  [
    { required: ['utsagn'], properties: { art: { const: 'bestridt_i_krav_om_endringsordre' } } },
    { properties: { art: { const: 'inngaar_i_endringsordre' }, utsagn: { enum: [] } } },
  ]
);
