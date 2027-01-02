/** Fristens ordlyd i brev og i linjen for byggherrens standpunkt. */

import {
  BLANKETTENS_ORDLYD,
  dager,
  liste,
  opplistet,
  skillet,
  stor,
} from '../../frosset/ordlyd.ts';
import type { Setning } from '../../frosset/blankettdeler.ts';
import type { Blankettledd } from '../../typer.ts';

const foerKravet =
  'Etter NS 8407 punkt 33.6.2 kan byggherren be om antall dager så lenge totalentreprenøren ikke har fremmet krav etter punkt 33.6.1.';

export const OM_FORESPORSELEN = {
  sammeDag: 'Forespørselen og kravet er datert samme dag. Det er ukjent hva som kom først.',
  brev: 'NS 8407 punkt 33.6.2 krever at byggherren sender forespørselen per brev.',
  medDager:
    'Etter NS 8407 punkt 33.6.2 fjerde ledd skal byggherren svare etter punkt 33.7 hvis totalentreprenøren angir og begrunner antall dager i svaret på forespørselen. Byggherren kan da ikke påberope at fristen i punkt 33.6.1 er oversittet.',
  utenDager:
    'Etter NS 8407 punkt 33.6.2 femte ledd gjelder punkt 33.6.1 hvis totalentreprenøren begrunner hvorfor grunnlaget for å beregne kravet mangler.',
};

const KRAVET_OM_FRIST = 'fristforlengelse';

export const fristMedDager = (navn: string, antall: number): string =>
  `${dager(antall)} for frist ${navn}`;

/** En frist med nummer heter «frist 3 Tett bygg», en uten nummer bare navnet: «Sluttfristen» (#2857). */
const fristen = (navn: string, medNummer: boolean) => (medNummer ? `frist ${navn}` : navn);

/** Fristen inne i en setning. */
const gammelFrist = (navn: string, medNummer: boolean) =>
  medNummer ? fristen(navn, true) : navn.charAt(0).toLowerCase() + navn.slice(1);

export const FRISTKRAVETS_ORDLYD = {
  byggerOgsaaPaa: (kravet: string, varslene: string[]) =>
    `Kravet om fristforlengelse i ${kravet} bygger også på ${varslene.length === 1 ? 'varselet' : 'varslene'} etter NS 8407 punkt 33.4 i ${opplistet(varslene)}.`,
  svarPaaForesporsel: (brev: string) =>
    `Kravet er svar på byggherrens forespørsel etter NS 8407 punkt 33.6.2 i ${brev}.`,
  frist: (navn: string, medNummer: boolean, antall: number) =>
    `${stor(fristen(navn, medNummer))}: ${dager(antall)}.`,
  begrunnelse: 'Begrunnelse',
  kravetOm: KRAVET_OM_FRIST,
  fristene: opplistet,
};

export const FRISTSVARETS_ORDLYD = {
  varseletISvaret: {
    '33.4': 'varselet om fristforlengelse etter NS 8407 punkt 33.4',
    '33.6.2': 'totalentreprenørens svar på forespørselen etter NS 8407 punkt 33.6.2',
  },
  svaretGjelder: () => `kravet om ${KRAVET_OM_FRIST}`,
  forholdet: 'Forholdet',
  varselet: 'Varselet om fristforlengelse (punkt 33.4)',
  forespoerselssvaret: 'Svaret på forespørselen (punkt 33.6.2)',
  hindringen: 'Hindringen',
  spesifiseringen: 'Spesifiseringen av kravet (punkt 33.6.1)',
  dagene: (navn: string) => `Dagene for frist ${navn}`,
  enigI: 'antallet dager',
  godtatt: (navn: string, antall: number) => `${navn}. Totalentreprenøren godtar ${dager(antall)}.`,
  tapt: (navn: string) => `${navn}. Kravet er tapt.`,
  /** EO-U73 ledd 1: avslaget på kravet, og dagene postene har for fristen. */
  godtattAvslag: (navn: string, staar: { poster: string; flere: boolean; dager: number } | null) =>
    [
      `${navn}. Totalentreprenøren godtar at byggherren har avslått kravet om ${KRAVET_OM_FRIST}.`,
      ...(staar
        ? [
            `${stor(staar.poster)} gir fortsatt ${staar.flere ? 'til sammen ' : ''}${dager(staar.dager)}.`,
          ]
        : []),
    ].join(' '),
  godtattHindring: 'Totalentreprenøren godtar at forholdet ikke har hindret fremdriften.',
  godtattBegrensning: 'Totalentreprenøren godtar begrensningen etter punkt 33.6.1.',
};

const foresporsleneI = (brev: readonly Blankettledd[]): Setning => [
  brev.length > 1 ? 'forespørslene i ' : 'forespørselen i ',
  ...brev.flatMap((b, i): Setning => [skillet(i, brev.length), b]),
];

/** Fristen slik en setning omtaler den. */
export interface OmtaltFrist {
  navn: string;
  medNummer: boolean;
}

const hvisTap = (hjemler: string[]) =>
  hjemler.length > 1
    ? 'hvis én eller begge innsigelsene etter punkt 33.4 og 33.6.2 fører frem'
    : `hvis innsigelsen etter punkt ${hjemler[0]} fører frem`;

/**
 * Fristen i blankettform (eksempel 4, 5, 8 B og 10–12 i `docs/design/prototyper/brevblankett.html`).
 * En setning med en henvisning til et brev er delt i leddene, med henvisningen som `Blankettledd`.
 */
export const FRISTEN_I_BLANKETTEN = {
  overskrift: 'Fristforlengelse',
  varsel: 'Varsel om fristforlengelse',
  vilkaar: 'Vilkår for fristforlengelse',
  paaVilkaarene: 'På vilkårene i del ',
  svaretPaaForesporselen: 'Svaret på forespørselen',
  kravetOmDager: 'Kravet om antall dager',
  kolonnene: { frist: 'Frist', krevd: 'Krevd' },

  varsler: `Totalentreprenøren varsler krav om ${KRAVET_OM_FRIST} etter NS 8407 punkt 33.4.`,
  /** Varselet i et tidligere brev. */
  varslet: (brevet: Blankettledd, vedlagt: boolean): Setning => [
    ...(vedlagt ? ['Totalentreprenøren opplyser at krav'] : ['Totalentreprenøren varslet krav']),
    ` om ${KRAVET_OM_FRIST}`,
    vedlagt ? ' ble varslet i ' : ' i ',
    brevet,
    ` (punkt 33.4).${vedlagt ? ' Brevet er vedlagt.' : ''}`,
  ],
  krever: `Totalentreprenøren krever ${KRAVET_OM_FRIST} etter punkt 33.6.1.`,
  kreverFoelgende: `Totalentreprenøren krever følgende ${KRAVET_OM_FRIST} (punkt 33.6.1).`,
  kreverSomSvar: `Totalentreprenøren krever ${KRAVET_OM_FRIST}.`,
  svarPaaForesporselen:
    'Kravet er svar på byggherrens forespørsel (NS 8407 punkt 33.6.2 annet ledd bokstav a).',
  erstattetFrist: (ny: OmtaltFrist, gammel: OmtaltFrist, brevet: Blankettledd): Setning => [
    `${stor(fristen(ny.navn, ny.medNummer))} erstatter ${gammelFrist(gammel.navn, gammel.medNummer)} i `,
    brevet,
    '.',
  ],
  trukketFrist: (navn: string, medNummer: boolean, brevet: Blankettledd): Setning => [
    `${stor(fristen(navn, medNummer))}: Totalentreprenøren trekker kravet om forlengelse av fristen, fremsatt i `,
    brevet,
    '.',
  ],
  /** EO-U96: postene og avslagene i endringsordren kravet gjelder, og dagene i en post som ikke lenger er bestridt. */
  gjelderUtsagnene: (utsagn: string[], endringsordre: string) =>
    `Kravet gjelder ${liste(utsagn)} i ${endringsordre}.`,
  /** EO-U73, EO-U96: det kravet om én frist gjelder, når postene ikke viser det. */
  fristenGjelder: (frist: OmtaltFrist, utsagn: string[], endringsordre: string) =>
    `Kravet om forlengelse av ${gammelFrist(frist.navn, frist.medNummer)} gjelder ${liste(utsagn)} i ${endringsordre}.`,
  trekkerKravetFor: (poster: string[]) => `Totalentreprenøren trekker kravet for ${liste(poster)}.`,
  kommerITillegg: (poster: string[]) => `Dagene i ${liste(poster)} kommer i tillegg.`,
  trekketOgEndringsordren: ' Trekket endrer ikke fristforlengelsen i endringsordren.',

  /** EO-U84: dagene i de bestridte postene som det ikke er krevd noe for. */
  staarUendret: (
    fristene: readonly { poster: string; flere: boolean; frist: string; dager: number }[]
  ) =>
    [
      ...fristene.map(
        (f) =>
          `${stor(f.poster)} gir ${f.flere ? 'til sammen ' : ''}${fristMedDager(f.frist, f.dager)}.`
      ),
      'Totalentreprenøren krever ingen endring av disse dagene.',
    ].join(' '),
  foerKravet,
  alleredeKrevd: (frister: readonly { navn: string; dager: number }[]) =>
    frister.length
      ? [
          ...frister.map(
            (f) => `Totalentreprenøren har allerede krevd ${dager(f.dager)} for frist ${f.navn}.`
          ),
          foerKravet,
        ]
      : [],
  iDokument: (d: Blankettledd): Setning => ['Forespørselen står i ', d, '.'],
  foresporselen: 'Forespørselen',
  /** Forespørselen etter punkt 33.6.2 med begge svarmåtene, fristen og følgen (BL-26, LV-U84). */
  foresporsel: (sak: string) => ({
    ber: `Byggherren ber etter NS 8407 punkt 33.6.2 totalentreprenøren angi og begrunne det antall dager totalentreprenøren krever som ${KRAVET_OM_FRIST} som følge av forholdet i ${sak}.`,
    utenGrunnlag:
      'Har totalentreprenøren ikke grunnlag for å beregne kravet, skal totalentreprenøren i stedet begrunne hvorfor grunnlaget ikke foreligger.',
    fristOgFoelge: `Totalentreprenøren skal svare uten ugrunnet opphold etter mottak av forespørselen. Svarer ikke totalentreprenøren innen denne fristen, tapes kravet på ${KRAVET_OM_FRIST}.`,
  }),
  grunnlaget: 'Grunnlaget for å beregne kravet',
  grunnlagetMangler: `Totalentreprenøren har ikke grunnlag for å beregne kravet om ${KRAVET_OM_FRIST}`,
  grunnlagetManglerEtter: ' (NS 8407 punkt 33.6.2 annet ledd bokstav b).',

  varselet: 'Varselet',
  omVarselet: (brevene: readonly Blankettledd[]): Setning => [
    brevene.length > 1 ? 'varslene i ' : 'varselet i ',
    ...brevene.flatMap((brevet, i): Setning => [skillet(i, brevene.length), brevet]),
  ],
  svaret: 'Svaret',
  ingenInnsigelseMotSvaret: (brev: readonly Blankettledd[]): Setning => [
    'Byggherren har ingen innsigelse etter punkt 33.6.2 knyttet til ',
    ...foresporsleneI(brev),
    '.',
  ],
  omSvaret: (brev: readonly Blankettledd[], mangler: boolean): Setning => [
    mangler ? 'totalentreprenøren ikke har svart på ' : 'totalentreprenørens svar på ',
    ...foresporsleneI(brev),
  ],
  /** Følgen etter punkt 33.4 og 33.6.2 (BL-7, eksempel 11). */
  unntak: (navn: string) => ` Innsigelsen gjelder ikke fristen «${navn}».`,
  delvis: (frist: string, punkter: string[], hvis: string) =>
    ` For fristen «${frist}» gjelder ${punkter.length === 1 ? 'standpunktet' : 'standpunktene'} under ${opplistet(punkter.map((p) => `«${p}»`))} bare dersom ${hvis}.`,
  taptForFristen: (navn: string) => ` Byggherren mener at kravet er tapt for fristen «${navn}».`,
  vedTap: (navn: string, hjemler: string[], antall: Blankettledd): Setning => [
    ' Byggherren godkjenner ',
    antall,
    ` for fristen «${navn}» ${hvisTap(hjemler)}.`,
  ],
  tapt: 'Kravet er tapt',
  kravetErTapt: ` Byggherren mener derfor at kravet om ${KRAVET_OM_FRIST} er tapt.`,
  /** Følgen etter punkt 33.4 når saken har et krav svaret ikke gjelder (VS-U163 punkt 2). */
  varseletGirIkkeKrav: (kravet: Blankettledd): Setning => [
    ` Byggherren mener derfor at totalentreprenøren har tapt retten til å kreve ${KRAVET_OM_FRIST} på grunnlag av varselet. Svaret gjelder ikke kravet om ${KRAVET_OM_FRIST} i `,
    kravet,
    '.',
  ],
  ikkeSvar: (brevet: Blankettledd): Setning => [
    'Byggherren gjør gjeldende at totalentreprenørens begrunnelse i ',
    brevet,
    ' ikke er et svar på forespørselen etter punkt 33.6.2 annet ledd.',
  ],
  aarsakssammenheng: 'Årsakssammenheng',
  medHindring: 'Byggherren legger til grunn at forholdet har hindret fremdriften.',
  /** VS-U88 punkt 17: teksten nevner begge vilkårene. */
  utenHindring:
    'Byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet.',
  avslaarKravet: ` Byggherren avslår derfor kravet om ${KRAVET_OM_FRIST}.`,
  ingenInnsigelseMotDagene:
    'Byggherren har ingen innsigelse mot når kravet om antall dager ble spesifisert.',
  dageneForSent: BLANKETTENS_ORDLYD.forSent(['kravet om antall dager']),
  maatteForstaa:
    ' Byggherren mener derfor at totalentreprenøren bare har krav på den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på.',

  godkjent: 'Godkjent',
  godkjentForlengelse: 'Godkjent fristforlengelse',
  subsidiaert: 'Subsidiært',
  maatteForstaaINoten:
    'Fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på (punkt 33.6.1).',
  medBegrensningen: ', med begrensningen i punkt 33.6.1',
  hvisITillegg: 'Hvis i tillegg ',
  hvis: 'Hvis ',
  /** Det andre tallet når bare én frist har det (BL-5). De andre tallene er de samme (LV-U108). */
  hvisDageneITide: (dagene: Blankettledd, iTillegg: boolean, del: Blankettledd, andre: number) =>
    [
      dagene,
      ` hvis ${iTillegg ? 'i tillegg ' : ''}innsigelsen etter punkt 33.6.1 ikke fører frem (del `,
      del,
      `). Antallet dager for ${andre === 1 ? 'den andre fristen' : 'de andre fristene'} er da det samme.`,
    ] satisfies Setning,
  hvisTap,
  varseletISammendraget: 'Varselet om fristforlengelse',

  /** Det som må være riktig for at de neste delene skal gjelde (BL-3, BL-27, LV-U107). */
  forutsetninger: {
    '33.4': {
      foer: 'innsigelsen om for sent varsel etter punkt 33.4',
      etter: ' ikke fører frem',
      hvis: 'innsigelsen etter punkt 33.4 ikke fører frem',
    },
    manglendeVarsel: {
      foer: 'innsigelsen om manglende varsel etter punkt 33.4',
      etter: ' ikke fører frem',
      hvis: 'innsigelsen etter punkt 33.4 ikke fører frem',
    },
    manglendeSvar: {
      foer: 'innsigelsen om manglende svar på forespørselen etter punkt 33.6.2',
      etter: ' ikke fører frem',
      hvis: 'innsigelsen etter punkt 33.6.2 ikke fører frem',
    },
    '33.6.2': {
      foer: 'innsigelsen om for sent svar på forespørselen etter punkt 33.6.2',
      etter: ' ikke fører frem',
      hvis: 'innsigelsen etter punkt 33.6.2 ikke fører frem',
    },
    hindring: {
      foer: 'forholdet har hindret fremdriften',
      hvis: 'forholdet har hindret fremdriften',
    },
    spesifisering: {
      foer: 'innsigelsen etter punkt 33.6.1',
      etter: ' ikke fører frem',
      hvis: 'innsigelsen etter punkt 33.6.1 ikke fører frem',
    },
  } satisfies Record<string, { foer: string; etter?: string; hvis: string }>,
};
