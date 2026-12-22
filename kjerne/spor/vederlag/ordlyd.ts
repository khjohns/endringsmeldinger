/** Vederlagets ordlyd i brev og i linjen for byggherrens standpunkt. */

import { medBeskrivelsen, SENT_I_LINJEN, SOM_FOER } from '../../frosset/ordlyd.ts';
import type { Setning } from '../../frosset/blankettdeler.ts';
import type {
  Blankettledd,
  Hjemmel,
  Kravpostvarselhjemmel,
  Oppgjoersform,
  Standpunkt,
  Vederlagsvarselhjemmel,
} from '../../typer.ts';

const KRAVET_OM = 'justering av vederlaget';
const SAERSKILT_JUSTERING = 'Særskilt vederlagsjustering';
const SAERSKILT_POST = 'den særskilte vederlagsjusteringen';
/** «eks. mva.» én gang i brevet: i innledningen til svaret (V12 i brevform C). */
const BELOEPENE_EKS_MVA = 'Beløpene i brevet er eks. mva.';

/** Det særskilte kravet etter § 34.1.3 annet ledd, med ordene i bestemmelsen. */
export const PRODUKTIVITET =
  'økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid';

export const VEDERLAGSKRAVETS_ORDLYD = {
  kravetOm: KRAVET_OM,
  saerskiltOverskrift: SAERSKILT_JUSTERING,
  saerskiltPost: SAERSKILT_POST,
  postbeloep: (beloep: string, post: string) => `${beloep} i ${post}`,
  saerskiltBeloep: (beloep: string) => `${beloep} etter NS 8407 punkt 34.1.3 annet ledd`,
  riggbeloep: (beloep: string) => `${beloep} for rigg og drift`,
  kravetsBeloep: (deler: string[]) => (deler.length ? deler.join(' og ') : 'uten krevd beløp'),
};

/** Metoden byggherren mener vederlaget skal justeres etter, når tilbudet ikke er akseptert. */
const METODEN = {
  enhetspriser: 'etter enhetspriser (NS 8407 punkt 34.3)',
  regningsarbeid: 'som regningsarbeid (NS 8407 punkt 34.4)',
} as const satisfies Record<
  NonNullable<Extract<Standpunkt, { art: 'oppgjoersform' }>['oensket']>,
  string
>;

/** Oppgjøret byggherren mener, når tilbudet om fast sum ikke er akseptert (#2588, V9 i brevform C). */
const OPPGJOERET_BYGGHERREN_MENER = {
  enhetspriser: 'etter enhetsprisene i kontrakten (NS 8407 punkt 34.3)',
  regningsarbeid: 'som regningsarbeid (NS 8407 punkt 34.4)',
} as const satisfies Record<keyof typeof METODEN, string>;

/** TEs beregningsregel i standpunktet, etter hjemmelen. */
const REGELEN = {
  '34.3': METODEN.enhetspriser,
  '34.4': METODEN.regningsarbeid,
} as const;

/**
 * Standpunktet til beregningsregelen for en kravpost (KA-U54, OV-U115 punkt 5) og kravet om
 * spesifisert tilbud (KA-U69, KA-U71). Ordlyden er design (prototype v3, `#svar`).
 */
export function beregningsregeltekst(
  hjemmel: keyof typeof REGELEN,
  aksepterer: boolean,
  oensket: keyof typeof METODEN | undefined,
  kreverTilbud: boolean | undefined,
  post: string | null,
  ukjentPost: 'kravposten' | 'saerskilt'
): string {
  const forPosten = forKravpost(post);
  const regelen = REGELEN[hjemmel];
  if (aksepterer)
    return `byggherren godtar at ${post ?? 'vederlaget'} gjøres opp ${regelen}. Byggherren godkjenner ikke mengder, priser, kostnader eller noe beløp.`;
  const mener = oensket ? `, og mener det skal justeres ${METODEN[oensket]}` : '';
  const tilbud = kreverTilbud
    ? ` Byggherren krever at totalentreprenøren gir et spesifisert tilbud for ${post ?? (ukjentPost === 'saerskilt' ? SAERSKILT_POST : 'kravposten')} (NS 8407 punkt 34.2.1 første ledd).`
    : '';
  return `byggherren godtar ikke at vederlaget${forPosten} justeres ${regelen}${mener}.${tilbud}`;
}

/**
 * Standpunktet til justeringen av enhetsprisene (KA-U68, OV-U115 punkt 5), for kravposten `post`,
 * eller i svaret på varselet etter § 34.3.3 når `post` er `null` (VS-U77 punkt 30). Standpunktet
 * godkjenner ingen priser, mengder eller beløp.
 */
export function justeringstekst(godtar: boolean, post: string | null): string {
  const forPosten = forKravpost(post);
  if (godtar)
    return `byggherren godtar at enhetsprisene${forPosten} justeres (NS 8407 punkt 34.3.2). Byggherren godkjenner ikke priser, mengder eller beløp.`;
  return post
    ? `byggherren bestrider at enhetsprisene for ${post} skal justeres (NS 8407 punkt 34.3.2), og mener ${post} skal gjøres opp etter kontraktens enhetspriser.`
    : 'byggherren bestrider at enhetsprisene skal justeres (NS 8407 punkt 34.3.2).';
}

/** Varslene i vederlaget i svaret, og hjemmelen for hvert (LV-U34, V8 i brevform C). */
const VARSELET_OG_HJEMMELEN = {
  '34.1.2': { varselet: 'varselet om vederlagsjustering', hjemmel: 'NS 8407 punkt 34.1.2' },
  '34.1.3': {
    varselet: 'varselet om særskilt justering for nedsatt produktivitet eller forstyrrelser',
    hjemmel: 'NS 8407 punkt 34.1.3 tredje ledd',
  },
  '34.3.3': {
    varselet: 'varselet om justering av enhetsprisene',
    hjemmel: 'NS 8407 punkt 34.3.3 første ledd',
  },
  '34.4': { varselet: 'varselet om regningsarbeid', hjemmel: 'NS 8407 punkt 34.4' },
} as const satisfies Partial<Record<Hjemmel, { varselet: string; hjemmel: string }>>;

const medHjemmelen = <T extends Record<string, { varselet: string; hjemmel: string }>>(
  varslene: T
): Record<keyof T, string> =>
  Object.fromEntries(
    Object.entries(varslene).map(([h, v]) => [h, `${v.varselet} etter ${v.hjemmel}`])
  ) as Record<keyof T, string>;

export const VEDERLAGSSVARETS_ORDLYD = {
  svaretGjelder: () => `kravet om ${KRAVET_OM}`,
  innledning: (brev: string) =>
    `Byggherren svarer på totalentreprenørens krav om ${KRAVET_OM} i ${brev}. ${BELOEPENE_EKS_MVA}`,
  forholdet: 'Forholdet',
  varselet: 'Varselet om vederlagsjustering (punkt 34.1.2)',
  /** V5 i brevform C: overskriften er posten selv. */
  kravpostoverskrift: (navn: string, hjemmel: string) => `${navn} (punkt ${hjemmel})`,
  saerskiltOverskrift: `${SAERSKILT_JUSTERING} (punkt 34.1.3 annet ledd)`,
  enigI: 'beløpet',
  varseletISvaret: medHjemmelen(VARSELET_OG_HJEMMELEN),
  /** V8 i brevform C: varselet uten hjemmelen, som står i parentes sist i setningen. */
  varseletOgHjemmelen: VARSELET_OG_HJEMMELEN,
  /**
   * LV-U98 punkt 2: følgen byggherren gjør gjeldende, med «derfor» eller «derfor uansett» (V14 i
   * brevform C). Punkt 34.4 har ingen følge (LV-U109). Ordene er arbeidsvalget 07.12 i #2737, etter kontraktsteksten.
   */
  foelgenAvSentVarsel: {
    '34.1.2': (derfor: string) => `at kravet på vederlagsjustering ${derfor} er tapt`,
    '34.1.3': (derfor: string) =>
      `at totalentreprenøren ${derfor} har tapt retten til å påberope seg påløpte utgifter som grunnlag for krav på vederlagsjustering`,
    '34.3.3': (derfor: string) =>
      `at totalentreprenøren ${derfor} bare har krav på slik justering av enhetsprisen som byggherren måtte forstå at forholdet ville føre til`,
  },
  /** LV-U98 punkt 3: avslaget av forholdet, etter setningen om det (arbeidsvalget 07.12 i #2737). */
  ikkeGrunnlag: 'Byggherren mener derfor at det ikke er grunnlag for kravet om vederlagsjustering.',
  fastSum: (aksepterer: boolean, post: string | null, oensket?: keyof typeof METODEN) =>
    aksepterer
      ? `byggherren godkjenner oppgjør som fast sum${post ? ` for ${post}` : ''} med beløpet og forbeholdene som ellers fremgår av svaret i dette brevet.`
      : `byggherren aksepterer ikke tilbudet${post ? ` for ${post}` : ''} (NS 8407 punkt 34.2.2 første ledd). Byggherren mener ${post ?? 'vederlaget'} skal gjøres opp ${OPPGJOERET_BYGGHERREN_MENER[oensket!]}.`,
  oversiktPost: 'Post',
  oversiktKrevd: 'Krevd',
  /** V7 i brevform C: laget i overskriften, og uten lag bare «Godkjent». */
  oversiktGodkjent: (laget: string | null) => (laget ? `Godkjent ${laget}` : 'Godkjent'),
  oversiktSum: 'Sum',
  /** V10 i brevform C: oppgjørsformen i cellen for en post uten fast beløp. */
  oppgjoersformICellen: {
    regningsarbeid: 'Regningsarbeid',
    enhetspriser: 'Enhetspriser',
  } satisfies Record<keyof typeof METODEN, string>,
  /** LV-U97 punkt 5: posten har ikke noe standpunkt i laget, fordi en innsigelse rammer den. */
  ikkeILagetICellen: '–',
  /** KA-U69: byggherren krever et spesifisert tilbud for posten. */
  tilbudKrevesICellen: 'Tilbud kreves',
};

// ---------- Linjen for byggherrens standpunkt (MM-U9) ----------

const forKravpost = (post: string | null | undefined) => (post ? ` for ${post}` : '');

export const VEDERLAGSLINJENS_ORDLYD = {
  saerskilt: 'særskilt justering (punkt 34.1.3 annet ledd)',
  justeringenEllers: 'justeringen ellers',
  begrenset: (beloep: string) => `begrenset etter punkt 34.1.3 til ${beloep}`,
  tilbudetIkkeAkseptert: (post?: string) =>
    `tilbudet${forKravpost(post)} ikke akseptert (punkt 34.2.2)`,
  beregningsregelenIkkeGodtatt: (hjemmel: string, post?: string) =>
    `beregningsregelen${forKravpost(post)} ikke godtatt (punkt ${hjemmel})`,
  forSent: (hjemmel: Hjemmel, post?: string) =>
    `${SENT_I_LINJEN[hjemmel]}${forKravpost(post)} kom for sent`,
  forSentFoer: (hjemmel: Hjemmel, post?: string) =>
    `${SENT_I_LINJEN[hjemmel]}${forKravpost(post)} kom for sent${SOM_FOER}`,
  iTide: (hjemmel: Hjemmel) => `${SENT_I_LINJEN[hjemmel]} kom i tide`,
  gittOpp: (hjemmel: Hjemmel) => `innsigelsen mot ${SENT_I_LINJEN[hjemmel]} gitt opp`,
  justeringBestridt: (post?: string) =>
    `justeringen av enhetsprisene${forKravpost(post)} bestridt (punkt 34.3.2)`,
  justering: (godtar: boolean) =>
    `justeringen av enhetsprisene ${godtar ? 'godtatt' : 'bestridt'} (punkt 34.3.2)`,
  avslaatt: (post?: string) => `avslått${forKravpost(post)}`,
  godkjent: (beloep: string, post?: string) => `godkjent med ${beloep}${forKravpost(post)}`,
};

// ---------- Blanketten (#3162) ----------

type Beregningsregelen = keyof typeof METODEN;

/** Varselet i vederlaget slik det står etter «varsler» og «varslet», med bestemmelsen. */
const VARSELET_GJELDER = {
  '34.1.2': 'krav om justering av vederlaget (punkt 34.1.2 annet ledd)',
  '34.1.3': `særskilt krav om justering av vederlaget for ${PRODUKTIVITET} (punkt 34.1.3 annet og tredje ledd)`,
} as const;

const varseletForPosten = (hjemmel: Kravpostvarselhjemmel, post: string) =>
  hjemmel === '34.4'
    ? `at arbeidet i ${post} utføres som regningsarbeid (punkt 34.4)`
    : `krav om justering av enhetsprisene for ${post} (punkt 34.3.3 første ledd)`;

const OPPGJOERET_MENES = {
  enhetspriser: (post: string) =>
    ` og mener at kontraktens enhetspriser er anvendelige for ${post} (punkt 34.3.1)`,
  regningsarbeid: (post: string) =>
    ` og mener at ${post} skal gjøres opp som regningsarbeid (punkt 34.4)`,
} satisfies Record<Beregningsregelen, (post: string) => string>;

const OMFATTER_IKKE = {
  regelen: 'Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.',
  justeringen: 'Godkjenningen omfatter ikke priser, mengder eller beløp.',
};

const IKKE_VARSLET = 'totalentreprenøren ikke varslet før arbeidet ble igangsatt';

/** Ordene i kravet, svaret og varslene i blankettform. */
export const VEDERLAGET_I_BLANKETTEN = {
  overskrift: 'Vederlagsjustering',
  varslene: 'Varsler',
  innsigelser: 'Innsigelser mot hele kravet',
  kravpostene: 'De enkelte kravpostene',
  varseletForPostene: 'Varsel for kravpostene',
  /** Varselet alene i en del (BL-18). */
  varselnavn: {
    '34.1.2': 'Varsel om vederlagsjustering',
    '34.1.3': 'Varsel om særskilt vederlagsjustering',
    '34.3.3': 'Varsel om justering av enhetsprisene',
    '34.4': 'Varsel før regningsarbeidet settes i gang',
  } satisfies Record<Vederlagsvarselhjemmel, string>,

  // Kravet
  krever: 'Totalentreprenøren krever justering av vederlaget.',
  /** Varselet etter punkt 34.1.2 alene, i delen med kravet (eksempel 8 A og 10). */
  varslerVederlag:
    'Totalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt 34.1.2.',
  varsler: (hjemmel: keyof typeof VARSELET_GJELDER) =>
    `Totalentreprenøren varsler ${VARSELET_GJELDER[hjemmel]}.`,
  varslerForPosten: (hjemmel: Kravpostvarselhjemmel, post: string) =>
    `Totalentreprenøren varsler ${varseletForPosten(hjemmel, post)}.`,
  /** Varselet gitt før kravet, i preteritum med brevet som kilde (BL-19). */
  varslet: (
    hjemmel: keyof typeof VARSELET_GJELDER,
    brevet: Blankettledd,
    tillegget: readonly Setning[]
  ): Setning => [
    'Totalentreprenøren varslet i ',
    brevet,
    ` ${VARSELET_GJELDER[hjemmel]}.`,
    ...tillegget.flat(),
  ],
  varsletForPosten: (
    hjemmel: Kravpostvarselhjemmel,
    post: string,
    brevet: Blankettledd,
    tillegget: readonly Setning[]
  ): Setning => [
    'Totalentreprenøren varslet i ',
    brevet,
    ` ${varseletForPosten(hjemmel, post)}.`,
    ...tillegget.flat(),
  ],
  varseletGjelder: (arbeid: string) => ` Varselet gjelder arbeidet «${arbeid}».`,
  vedlagt: ' Brevet er vedlagt.',
  rettet: (brevet: Blankettledd, dato: string): Setning => [
    ' Totalentreprenøren har i ',
    brevet,
    ` opplyst at varselet ble sendt ${dato}.`,
  ],
  /** MM-U50, LV-U92: datoen i omtalen av varselet er den rettede. */
  datoenErRettet: (brevet: Blankettledd): Setning => [
    ' Totalentreprenøren har opplyst datoen for varselet i ',
    brevet,
    '.',
  ],
  /** Varselet alene i brevet (eksempel 8 A, BL-23). */
  utsagnet: (hjemmel: Exclude<Vederlagsvarselhjemmel, '34.1.2'>, arbeid: string | undefined) =>
    ({
      '34.1.3': `Totalentreprenøren varsler særskilt krav om justering av vederlaget for ${PRODUKTIVITET} etter NS 8407 punkt 34.1.3 annet og tredje ledd.`,
      '34.3.3': `Totalentreprenøren varsler krav om justering av enhetsprisene${medBeskrivelsen('34.3.3', arbeid)} etter NS 8407 punkt 34.3.3 første ledd.`,
      '34.4':
        arbeid === undefined
          ? 'Totalentreprenøren varsler at arbeidet utføres som regningsarbeid etter NS 8407 punkt 34.4.'
          : `Totalentreprenøren varsler at arbeidet «${arbeid}» utføres som regningsarbeid etter NS 8407 punkt 34.4.`,
    })[hjemmel],
  ogsaaEtter3412: 'Dette er også et varsel om vederlagsjustering etter NS 8407 punkt 34.1.2.',

  kolonner: { nummer: 'Nr.', post: 'Kravpost', oppgjoer: 'Oppgjør', krevd: 'Krevd' },
  /** Oppgjørsformen i kravlinjen, med bestemmelsen i kravet. */
  formen: {
    tilbud: ['Spesifisert tilbud', 'punkt 34.2.1'],
    enhetspriser: ['Enhetspriser', 'punkt 34.3.1'],
    justert: ['Justerte enhetspriser', 'punkt 34.3.2'],
    regningsarbeid: ['Regningsarbeid', 'punkt 34.4'],
    rigg: ['Fast sum', undefined],
  } satisfies Record<Oppgjoersform | 'justert' | 'rigg', readonly [string, string | undefined]>,
  /** «Krevd» for en kravpost uten fast beløp. */
  utenBeloep: {
    enhetspriser: 'Etter enhetspriser',
    regningsarbeid: 'Etter regning',
  } satisfies Record<Beregningsregelen, string>,
  saerskiltNavn: 'Nedsatt produktivitet eller forstyrrelser på annet arbeid',
  saerskiltTillegg: 'Særskilt vederlagsjustering, punkt 34.1.3 annet ledd',
  rigg: 'Rigg og drift i forlenget byggetid',
  pns: (nummer: string) => `PNS ${nummer}`,
  anslag: 'Anslag',
  kostnadsoverslag: 'Kostnadsoverslag',
  sumKrevd: 'Sum krevd med fast beløp',
  iTillegg: {
    enhetspriser: 'oppgjør etter kontraktens enhetspriser',
    justert: 'oppgjør etter justerte enhetspriser',
    regningsarbeid: 'oppgjør etter regning',
  } satisfies Record<Beregningsregelen | 'justert', string>,
  kreverITillegg: (oppgjoer: string) => `Totalentreprenøren krever i tillegg ${oppgjoer}.`,
  oppgjoeretFor: (oppgjoeret: string, postene: string) => `${oppgjoeret} for ${postene}`,
  /** OV-U115 punkt 3. */
  saerskiltITillegg: (postene: string, iSummen: boolean) =>
    `Den særskilte vederlagsjusteringen kommer i tillegg til ${postene}${iSummen ? ' og er med i summen' : ''}.`,
  /** OV-U115 punkt 4. */
  ikkeTilbud: (postene: string, flere: boolean) =>
    `Kravet for ${postene} er ikke et tilbud, fordi ${flere ? 'postene' : postene} gjøres opp etter en beregningsregel.`,
  trekker: (post: string, brevet: Blankettledd): Setning => [
    `Totalentreprenøren trekker kravet i ${post}, fremsatt i `,
    brevet,
    '.',
  ],
  trekkerSaerskilt: (brevet: Blankettledd): Setning => [
    'Totalentreprenøren trekker kravet om særskilt justering av vederlaget (punkt 34.1.3 annet ledd), fremsatt i ',
    brevet,
    '.',
  ],

  // Svaret
  varselet: 'Varselet',
  saerskiltVarsel: 'Særskilt varsel',
  /** «varselet i brev 2 av <dato>», uten brevet når det er kravet svaret gjelder. */
  varseletI: (varselet: string, brevet: Blankettledd | null): Setning =>
    brevet ? [`${varselet} i `, brevet] : [varselet],
  detSaerskilteVarselet: 'det særskilte varselet',
  ogsaaVarsel: (hjemmel: Vederlagsvarselhjemmel, arbeid: string | undefined) =>
    ` (${VARSELET_OG_HJEMMELEN[hjemmel].varselet}${medBeskrivelsen(hjemmel, arbeid)})`,
  foelgen: {
    ...VEDERLAGSSVARETS_ORDLYD.foelgenAvSentVarsel,
    '34.1.3': (derfor: string) =>
      `at totalentreprenøren ${derfor} har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet`,
  },
  godkjennerEtterDette: ' Byggherren godkjenner etter dette:',
  ledd: { '34.1.2': ' annet ledd', '34.1.3': ' tredje ledd', '34.3.3': ' første ledd' },
  hovedforutsetningen: {
    foer: 'innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd',
    etter: ' ikke fører frem',
  },
  komITide: (hjemmel: Hjemmel) => `varselet etter punkt ${hjemmel} kom i tide`,
  leggesTilGrunn: {
    enhetspriser: 'oppgjør etter enhetspriser legges til grunn',
    regningsarbeid: 'oppgjør som regningsarbeid legges til grunn',
  } satisfies Record<Beregningsregelen, string>,
  /** LV-U107: standpunktene til posten som forutsetter at innsigelsene foran ikke fører frem. */
  resten: (post: string | null, vilkaarene: string) =>
    `Svaret nedenfor${post === null ? '' : ` for ${post}`} gjelder bare dersom ${vilkaarene}.`,

  oppgjoer: 'Oppgjør',
  godkjennerFastSum: [
    'Byggherren godkjenner oppgjør som fast sum',
    ' med beløpet og forbeholdene som fremgår av svaret.',
  ] as [string, string],
  aksepterIkkeTilbudet: (post: string, oensket: Beregningsregelen): [string, string] => [
    'Byggherren aksepterer ikke tilbudet',
    ` (punkt 34.2.2 første ledd)${OPPGJOERET_MENES[oensket](post)}.`,
  ],
  godtarRegelen: {
    regningsarbeid: [
      'Byggherren godtar regningsarbeid.',
      ` Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. ${OMFATTER_IKKE.regelen}`,
    ],
    enhetspriser: [
      'Byggherren godtar oppgjør etter kontraktens enhetspriser.',
      ` ${OMFATTER_IKKE.regelen}`,
    ],
  } satisfies Record<Beregningsregelen, [string, string]>,
  godtarIkkeRegelen: (
    regelen: Beregningsregelen,
    post: string,
    oensket: Beregningsregelen | undefined,
    kreverTilbud: boolean
  ): [string, string] => [
    `Byggherren godtar ikke ${regelen === 'regningsarbeid' ? 'regningsarbeid' : 'oppgjør etter kontraktens enhetspriser'}`,
    `${oensket ? OPPGJOERET_MENES[oensket](post) : ''}.${
      kreverTilbud
        ? ` Byggherren krever at totalentreprenøren gir et spesifisert tilbud for ${post} (punkt 34.2.1 første ledd).`
        : ''
    }`,
  ],
  varselFoerOppstart: 'Varsel før oppstart',
  /** LV-U109: standpunktet etter punkt 34.4 står uten følge. */
  ikkeVarslet: (foer: Blankettledd | null): Setning => [
    `Byggherren gjør gjeldende at ${IKKE_VARSLET}`,
    ...(foer ? [', jf. innsigelsen i ', foer] : []),
    '.',
  ],
  /** VS-U63. */
  girOppIkkeVarslet: (foer: Blankettledd | null): Setning => [
    'Byggherren gir opp innsigelsen',
    ...(foer ? [' i ', foer] : []),
    ' mot varselet før oppstart av regningsarbeidet.',
  ],
  varselOmEnhetspriser: 'Varsel om justerte enhetspriser',
  justering: 'Justering av enhetsprisene',
  godtarJusteringen: [
    'Byggherren godtar at enhetsprisene justeres.',
    ` ${OMFATTER_IKKE.justeringen}`,
  ] as [string, string],
  bestriderJusteringen: (post: string | null): [string, string] => [
    'Byggherren bestrider at enhetsprisene skal justeres',
    post === null ? '.' : ` og mener at ${post} skal gjøres opp etter kontraktens enhetspriser.`,
  ],
  godkjentBeloep: 'Godkjent beløp',

  godkjent: 'Godkjent',
  subsidiaert: 'Subsidiært',
  sum: 'Sum med fast beløp',
  /** Fotnoten til kolonnen når flere innsigelser må falle bort (BL-3, BL-27). */
  hvisInnsigelsene: 'Hvis innsigelsene i del ',
  ikkeFrem: ' ikke fører frem.',
  /** Fotnoten til posten med to tall (BL-5): vilkåret, og stedet posten står. */
  hvisSaerskiltITide: (ogsaa: boolean) =>
    ` hvis ${ogsaa ? 'også ' : ''}varselet etter punkt 34.1.3 kom i tide. Se ${SAERSKILT_POST}`,
  nedenfor: ' nedenfor.',
  iDel: ' i del ',

  enhetspriseneISammendraget: (justert: boolean) =>
    justert ? 'Justerte enhetspriser' : 'Kontraktens enhetspriser',
  varselISammendraget: {
    rettidigheten: (hjemmel: Hjemmel, iTide: boolean) =>
      iTide
        ? `Byggherren gir opp innsigelsen etter punkt ${hjemmel}.`
        : hjemmel === '34.4'
          ? `Byggherren gjør gjeldende at ${IKKE_VARSLET} (punkt 34.4).`
          : `Byggherren gjør gjeldende at varselet etter punkt ${hjemmel} kom for sent.`,
    justeringen: (godtar: boolean, hvis: string | null) =>
      `Byggherren ${godtar ? 'godtar' : 'bestrider'} at enhetsprisene${godtar ? '' : ' skal'} justeres${hvis === null ? '' : ` ${hvis}`}.`,
    /** VS-U108: brevet har ikke noe standpunkt til varselet. */
    ingen: 'Byggherren har svart på varselet.',
  },
  svarerPaaVarselet: (
    hjemmel: Vederlagsvarselhjemmel,
    arbeid: string | undefined,
    brevet: Blankettledd
  ): Setning => [
    `Byggherren svarer på ${VARSELET_OG_HJEMMELEN[hjemmel].varselet}${medBeskrivelsen(hjemmel, arbeid)} i `,
    brevet,
    '.',
  ],
  /** VS-U96 punkt 39. */
  svarerBarePaaVarselet: (brevet: Blankettledd): Setning => [
    `Byggherren svarer bare på varselet i totalentreprenørens krav om ${KRAVET_OM} i `,
    brevet,
    '. Byggherren har ikke tatt stilling til kravet.',
  ],
  /** VS-U113: `gitt` er brevet varselet for posten ble gitt i, eller `null` for kravet. */
  svarerPaaVarslenePerPost: (
    varslene: readonly (readonly [post: string, gitt: Blankettledd | null])[],
    kravet: Blankettledd
  ): Setning => [
    'Byggherren svarer bare på ',
    ...varslene.flatMap(
      ([post, gitt], i): Setning => [
        i === 0 ? '' : i === varslene.length - 1 ? ', og ' : ', ',
        `varselet for ${post}, som ble gitt i `,
        gitt ?? 'kravet',
      ]
    ),
    `. Byggherren har ikke tatt stilling til totalentreprenørens krav om ${KRAVET_OM} i `,
    kravet,
    '.',
  ],
};
