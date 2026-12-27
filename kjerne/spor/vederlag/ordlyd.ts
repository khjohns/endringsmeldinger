/** Vederlagets ordlyd i brev og i linjen for byggherrens standpunkt. */

import {
  FEILET_VED_VARSELET,
  medBeskrivelsen,
  SENT_I_LINJEN,
  SOM_FOER,
} from '../../frosset/ordlyd.ts';
import type { Setning } from '../../frosset/blankettdeler.ts';
import type {
  Blankettledd,
  Hjemmel,
  Kravpostvarselhjemmel,
  Oppgjoersform,
  Standpunkt,
  Vederlagsvarselhjemmel,
  Kravpostvarsel,
  MenerOmVarselet,
  Kravpost,
} from '../../typer.ts';

const KRAVET_OM = 'justering av vederlaget';
const RIGG = 'rigg og drift i forlenget byggetid';

/** Det særskilte kravet etter § 34.1.3 annet ledd, med ordene i bestemmelsen. */
export const PRODUKTIVITET =
  'økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid';

export const VEDERLAGSKRAVETS_ORDLYD = {
  kravetOm: KRAVET_OM,
  postbeloep: (beloep: string, post: string) => `${beloep} i ${post}`,
  /** VS-U163 punkt 2, VS-U164. */
  byggerOgsaaPaa: (kravet: string, varslene: string[]) =>
    `Kravet om vederlagsjustering i ${kravet} bygger også på varselet etter NS 8407 punkt 34.1.2 i ${varslene.join(' og ')}.`,
  kravetsBeloep: (deler: string[]) => (deler.length ? deler.join(' og ') : 'uten krevd beløp'),
};

/** Varslene i vederlaget i svaret, og hjemmelen for hvert (LV-U34, V8 i brevform C). */
const VARSELET_OG_HJEMMELEN = {
  '34.1.2': { varselet: 'varselet om vederlagsjustering', hjemmel: 'NS 8407 punkt 34.1.2' },
  '34.1.3': {
    varselet: 'varselet om særskilt vederlagsjustering',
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
  forholdet: 'Forholdet',
  varselet: 'Varselet om vederlagsjustering (punkt 34.1.2)',
  /** V5 i brevform C: overskriften er posten selv. */
  kravpostoverskrift: (navn: string, hjemmel: string) => `${navn} (punkt ${hjemmel})`,
  enigI: 'beløpet',
  varseletISvaret: medHjemmelen(VARSELET_OG_HJEMMELEN),
  /** V10 i brevform C: oppgjørsformen i cellen for en post uten fast beløp. */
  oppgjoersformICellen: {
    regningsarbeid: 'Regningsarbeid',
    enhetspriser: 'Enhetspriser',
  } satisfies Record<Beregningsregelen, string>,
  justerteEnhetspriser: 'Justerte enhetspriser',
  avslaattICellen: 'Avslått',
  /** KA-U69: byggherren krever et spesifisert tilbud for posten. */
  tilbudKrevesICellen: 'Tilbud kreves',
};

// ---------- Linjen for byggherrens standpunkt (MM-U9) ----------

const forKravpost = (post: string | null | undefined) => (post ? ` for ${post}` : '');

export const VEDERLAGSLINJENS_ORDLYD = {
  begrenset: (beloep: string, post?: string) =>
    `begrenset etter punkt 34.1.3 til ${beloep}${forKravpost(post)}`,
  kreverTilbud: (post?: string) => `krever spesifisert tilbud${forKravpost(post)}`,
  tilbudetIkkeAkseptert: (post?: string) =>
    `tilbudet${forKravpost(post)} ikke akseptert (punkt 34.2.2)`,
  beregningsregelenIkkeGodtatt: (hjemmel: string, post?: string) =>
    `beregningsregelen${forKravpost(post)} ikke godtatt (punkt ${hjemmel})`,
  beregningsregelenGodtatt: (hjemmel: string, post?: string) =>
    `beregningsregelen${forKravpost(post)} godtatt (punkt ${hjemmel})`,
  forSent: (hjemmel: Hjemmel, post?: string, mener: MenerOmVarselet = 'for_sent') =>
    `${SENT_I_LINJEN[hjemmel]}${forKravpost(post)} ${FEILET_VED_VARSELET[mener]}`,
  forSentFoer: (hjemmel: Hjemmel, post?: string) =>
    `${SENT_I_LINJEN[hjemmel]}${forKravpost(post)} kom for sent${SOM_FOER}`,
  iTide: (hjemmel: Hjemmel) => `ingen innsigelse mot varselet etter punkt ${hjemmel}`,
  gittOpp: (hjemmel: Hjemmel) => `innsigelsen mot ${SENT_I_LINJEN[hjemmel]} gitt opp`,
  /** VS-U137 punkt 12. */
  gjelderIkke: (hjemmel: Hjemmel) =>
    `innsigelsen mot ${SENT_I_LINJEN[hjemmel]} gjelder ikke kravposten`,
  justering: (godtar: boolean, post?: string) =>
    `justeringen av enhetsprisene${forKravpost(post)} ${godtar ? 'godtatt' : 'bestridt'} (punkt 34.3.2)`,
  avslaatt: (post?: string) => `avslått${forKravpost(post)}`,
  godkjent: (beloep: string, post?: string) => `godkjent med ${beloep}${forKravpost(post)}`,
};

// ---------- Blanketten (#3162) ----------

type Beregningsregelen = NonNullable<Extract<Standpunkt, { art: 'oppgjoersform' }>['oensket']>;

/** Varselet i vederlaget slik det står etter «varsler» og «varslet», med bestemmelsen. */
const VARSELET_GJELDER = {
  '34.1.2': 'krav om justering av vederlaget (punkt 34.1.2 annet ledd)',
} as const;

const varseletForPosten = (
  hjemmel: Kravpostvarsel['hjemmel'],
  post: string,
  utgifter?: Kravpost['saerskilt']
) =>
  hjemmel === '34.1.3'
    ? `særskilt krav om justering av vederlaget for ${utgifter === 'rigg_og_drift' ? RIGG : PRODUKTIVITET} i ${post} (punkt 34.1.3 annet og tredje ledd)`
    : hjemmel === '34.4'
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
  varslerForPosten: (
    hjemmel: Kravpostvarsel['hjemmel'],
    post: string,
    utgifter?: Kravpost['saerskilt']
  ) => `Totalentreprenøren varsler ${varseletForPosten(hjemmel, post, utgifter)}.`,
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
    hjemmel: Kravpostvarsel['hjemmel'],
    post: string,
    brevet: Blankettledd,
    tillegget: readonly Setning[],
    utgifter?: Kravpost['saerskilt']
  ): Setning => [
    'Totalentreprenøren varslet i ',
    brevet,
    ` ${varseletForPosten(hjemmel, post, utgifter)}.`,
    ...tillegget.flat(),
  ],
  varseletGjelder: (gjelder: string) => ` Varselet gjelder «${gjelder}».`,
  varseletGjelderUtgiftene: (gjelder: string) => ` Varselet gjelder utgiftene «${gjelder}».`,
  datoenOppgittIBrev: (brevet: Blankettledd): Setning => [
    ' Totalentreprenøren har opplyst datoen for varselet i ',
    brevet,
    '.',
  ],
  vedlagt: ' Brevet er vedlagt.',
  /** Varselet alene i brevet (eksempel 8 A, BL-23). */
  utsagnet: (
    hjemmel: Exclude<Vederlagsvarselhjemmel, '34.1.2'>,
    arbeid: string | undefined,
    utgifter?: Kravpost['saerskilt']
  ) =>
    ({
      '34.1.3': `Totalentreprenøren varsler særskilt krav om justering av vederlaget for ${utgifter === 'rigg_og_drift' ? RIGG : PRODUKTIVITET} etter NS 8407 punkt 34.1.3 annet og tredje ledd.`,
      '34.3.3': `Totalentreprenøren varsler krav om justering av enhetsprisene${medBeskrivelsen('34.3.3', arbeid)} etter NS 8407 punkt 34.3.3 første ledd.`,
      '34.4':
        arbeid === undefined
          ? 'Totalentreprenøren varsler at arbeidet utføres som regningsarbeid etter NS 8407 punkt 34.4.'
          : `Totalentreprenøren varsler at arbeidet «${arbeid}» utføres som regningsarbeid etter NS 8407 punkt 34.4.`,
    })[hjemmel],

  kolonner: { nummer: 'Nr.', post: 'Kravpost', oppgjoer: 'Oppgjør', krevd: 'Krevd' },
  /** Oppgjørsformen i kravlinjen, med bestemmelsen i kravet. */
  formen: {
    tilbud: ['Spesifisert tilbud', 'punkt 34.2.1'],
    enhetspriser: ['Enhetspriser', 'punkt 34.3.1'],
    justert: ['Justerte enhetspriser', 'punkt 34.3.2'],
    regningsarbeid: ['Regningsarbeid', 'punkt 34.4'],
    rigg_og_drift: ['Beløp', 'punkt 34.1.3 annet ledd'],
  } satisfies Record<
    Oppgjoersform | 'justert' | 'rigg_og_drift',
    readonly [string, string | undefined]
  >,
  /** «Krevd» for en kravpost uten fast beløp. */
  utenBeloep: {
    enhetspriser: 'Etter enhetspriser',
    regningsarbeid: 'Etter regning',
  } satisfies Record<Beregningsregelen, string>,
  saerskiltTillegg: {
    rigg_og_drift: 'Rigg og drift i forlenget byggetid',
    produktivitet:
      'Særskilt vederlagsjustering for nedsatt produktivitet eller forstyrrelser, punkt 34.1.3 annet ledd',
  },
  viserTilAndreUtgifter: (
    post: string,
    utgifter: NonNullable<Kravpost['saerskilt']>,
    opprinnelig: NonNullable<Kravpost['saerskilt']>,
    brevet: Blankettledd,
    tillegget: readonly Setning[]
  ): Setning => [
    `Kravpost ${post} gjelder ${utgifter === 'rigg_og_drift' ? RIGG : PRODUKTIVITET}. Totalentreprenøren viser til varselet om ${opprinnelig === 'rigg_og_drift' ? RIGG : PRODUKTIVITET} i `,
    brevet,
    '.',
    ...tillegget.flat(),
  ],
  andreUtgifterIHenv: (utgifter: NonNullable<Kravpost['saerskilt']>) =>
    ` (varselet gjelder ${utgifter === 'rigg_og_drift' ? RIGG : PRODUKTIVITET})`,
  gjelderUtgiftstype: (utgifter: NonNullable<Kravpost['saerskilt']>) =>
    ` (kravposten gjelder ${utgifter === 'rigg_og_drift' ? RIGG : PRODUKTIVITET})`,
  pns: (nummer: string) => `PNS ${nummer}`,
  /** EO-U75. */
  gjelderPosten: 'Gjelder',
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

  // Svaret
  varselet: 'Varselet',
  saerskiltVarsel: (utgifter?: Kravpost['saerskilt']) =>
    utgifter === 'rigg_og_drift'
      ? 'Varsel om rigg og drift'
      : utgifter === 'produktivitet'
        ? 'Varsel om nedsatt produktivitet eller forstyrrelser'
        : 'Særskilt varsel',
  /** «varselet i brev 2 av <dato>», uten brevet når det er kravet svaret gjelder. */
  varseletI: (varselet: string, brevet: Blankettledd | null): Setning =>
    brevet ? [`${varselet} i `, brevet] : [varselet],
  detSaerskilteVarselet: (utgifter?: Kravpost['saerskilt']) =>
    utgifter
      ? `varselet om ${utgifter === 'rigg_og_drift' ? RIGG : PRODUKTIVITET}`
      : 'det særskilte varselet',
  ogsaaVarsel: (hjemmel: Vederlagsvarselhjemmel, arbeid: string | undefined) =>
    ` (${VARSELET_OG_HJEMMELEN[hjemmel].varselet}${medBeskrivelsen(hjemmel, arbeid)})`,
  /**
   * LV-U98 punkt 2: følgen byggherren gjør gjeldende, med «derfor» eller «derfor uansett» (V14 i
   * brevform C). Punkt 34.4 har ingen følge (LV-U109). Ordene er arbeidsvalget 07.12 i #2737.
   */
  foelgen: {
    '34.1.2': (derfor: string) => `at kravet på vederlagsjustering ${derfor} er tapt`,
    '34.1.3': (derfor: string) =>
      `at totalentreprenøren ${derfor} har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet`,
    '34.3.3': (derfor: string) =>
      `at totalentreprenøren ${derfor} bare har krav på slik justering av enhetsprisen som byggherren måtte forstå at forholdet ville føre til`,
  },
  godkjennerEtterDette: ' Byggherren godkjenner etter dette:',
  ledd: { '34.1.2': ' annet ledd', '34.1.3': ' tredje ledd', '34.3.3': ' første ledd' },
  hovedforutsetningen: {
    foer: 'innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd',
    etter: ' ikke fører frem',
  },
  komITide: (hjemmel: Hjemmel) => `innsigelsen etter punkt ${hjemmel} ikke fører fram`,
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
    ' med beløpet som fremgår av svaret.',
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
  hvisJusteringen: 'enhetsprisene likevel skal justeres',
  hvisJusterteEnhetspriser: 'justerte enhetspriser legges til grunn',
  /** Varslene innsigelsen gjelder, når kravposten bygger på flere (VS-U146 punkt 15). */
  gjelderBareVarslene: (varslene: string) => ` Innsigelsen gjelder bare ${varslene}.`,
  varseletOm: (gjelder: string) => `varselet om «${gjelder}»`,
  menerJusterte: (post: string) => ` Byggherren mener at enhetsprisene skal justeres for ${post}.`,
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
  /** LV-U109: standpunktet etter punkt 34.4 står uten følge. `varselbrevet` er et annet brev enn kravet (BL-14). */
  ikkeVarslet: (foer: Blankettledd | null, varselbrevet: Blankettledd | null): Setning => [
    `Byggherren gjør gjeldende at ${IKKE_VARSLET}`,
    ...(foer ? [', jf. innsigelsen i ', foer] : []),
    '.',
    ...(varselbrevet ? [' Innsigelsen gjelder varselet i ', varselbrevet, '.'] : []),
  ],
  /** VS-U63. `post` er kravposten innsigelsen gis opp for, og `null` i svaret på et varsel som står alene. */
  girOppIkkeVarslet: (foer: Blankettledd | null, post: string | null): Setning => [
    'Byggherren gir opp innsigelsen',
    ...(foer ? [' i ', foer] : []),
    ` mot varselet før oppstart av regningsarbeidet${post === null ? '' : ` for ${post}`}.`,
  ],
  /** VS-U137 punkt 12: innsigelsen er gjort gjeldende for en annen kravpost, og er ikke gitt opp for den. */
  innsigelsenGjelderIkke: (
    foer: Blankettledd,
    hjemmel: Kravpostvarselhjemmel,
    post: string,
    annetVarsel: boolean
  ): Setning => [
    'Byggherrens innsigelse i ',
    foer,
    ` mot ${hjemmel === '34.4' ? 'varselet før oppstart av regningsarbeidet' : 'varselet om justerte enhetspriser'} gjelder ikke ${annetVarsel ? `varselet ${post} viser til nå` : post}.`,
  ],
  varselOmEnhetspriser: 'Varsel om justerte enhetspriser',
  justering: 'Justering av enhetsprisene',
  godtarJusteringen: [
    'Byggherren godtar at enhetsprisene justeres.',
    ` ${OMFATTER_IKKE.justeringen}`,
  ] as [string, string],
  bestriderJusteringen: (post: string | null, kreverTilbud = false): [string, string] => [
    'Byggherren bestrider at enhetsprisene skal justeres',
    post === null
      ? '.'
      : ` og mener at ${post} skal gjøres opp etter kontraktens enhetspriser.${kreverTilbud ? ` Byggherren krever at totalentreprenøren gir et spesifisert tilbud for ${post} (punkt 34.2.1 første ledd).` : ''}`,
  ],
  godkjentBeloep: 'Godkjent beløp',

  godkjent: 'Godkjent',
  subsidiaert: 'Subsidiært',
  sum: 'Sum med fast beløp',
  /** Fotnoten til kolonnen når flere innsigelser må falle bort (BL-3, BL-27). */
  hvisInnsigelsene: 'Hvis innsigelsene i del ',
  ikkeFrem: ' ikke fører frem.',
  /** Fotnoten til posten med to tall (BL-5): vilkåret, og stedet posten står. */
  nedenfor: ' nedenfor.',
  iDel: ' i del ',

  /** Kravet om et spesifisert tilbud uten en oppgjørsform (KA-U69), i sammendraget (oppdragsgiver 22.12, #3162). */
  kravOmTilbud: 'Krav om tilbud',
  enhetspriseneISammendraget: (justert: boolean) =>
    justert ? 'Justerte enhetspriser' : 'Kontraktens enhetspriser',
  varselISammendraget: {
    rettidigheten: (hjemmel: Hjemmel, iTide: boolean, mener?: MenerOmVarselet) =>
      iTide
        ? `Byggherren gir opp innsigelsen etter punkt ${hjemmel}.`
        : hjemmel === '34.4'
          ? `Byggherren gjør gjeldende at ${IKKE_VARSLET} (punkt 34.4).`
          : `Byggherren gjør gjeldende at varselet etter punkt ${hjemmel} ${mener === 'mangler' ? 'mangler' : mener === 'for_sent_og_mangler' ? 'mangler og uansett kom for sent' : 'kom for sent'}.`,
    /** VS-U137 punkt 12. */
    gjelderIkke: (hjemmel: Hjemmel, annetVarsel: boolean) =>
      `Byggherrens innsigelse etter punkt ${hjemmel} gjelder ikke ${annetVarsel ? 'varselet kravposten viser til nå' : 'kravposten'}.`,
    justeringen: (godtar: boolean, hvis: string | null) =>
      `Byggherren ${godtar ? 'godtar' : 'bestrider'} at enhetsprisene${godtar ? '' : ' skal'} justeres${hvis === null ? '' : ` ${hvis}`}.`,
    /** VS-U108: brevet har ikke noe standpunkt til varselet. */
    ingen: 'Byggherren har svart på varselet.',
  },
  svarerPaaVarselet: (
    hjemmel: Vederlagsvarselhjemmel,
    arbeid: string | undefined,
    brevet: Blankettledd,
    utgifter?: Kravpost['saerskilt']
  ): Setning => [
    `Byggherren svarer på ${hjemmel === '34.1.3' && utgifter ? 'varselet om ' + (utgifter === 'rigg_og_drift' ? RIGG : PRODUKTIVITET) : VARSELET_OG_HJEMMELEN[hjemmel].varselet}${medBeskrivelsen(hjemmel, arbeid)} i `,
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
