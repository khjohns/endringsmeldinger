/** Fristens ordlyd i brev og i linjen for byggherrens standpunkt. */

import {
  dager,
  opplistet,
  stor,
  VARSELET_ETTER_33_4,
  varselinnsigelse,
} from '../../frosset/ordlyd.ts';
import type { Setning } from '../../frosset/blankettdeler.ts';
import type { Blankettledd } from '../../typer.ts';
import type { InnsigelseIFristen } from './format.ts';

const KRAVET_OM_FRIST = 'fristforlengelse';

/** Navnet på innsigelsen i lagslinjen (LV-U79, LV-U34). */
export const INNSIGELSENE_I_FRISTEN: Record<InnsigelseIFristen['innsigelse'], string> = {
  '33.4': varselinnsigelse('33.4'),
  '33.6.2': 'innsigelsen mot svaret på forespørselen etter punkt 33.6.2',
  '33.6.1': 'innsigelsen mot spesifiseringen etter punkt 33.6.1',
  // LV-U79: navnet dekker begge alternativene i standpunktet (KA-U81).
  hindring: 'innsigelsen mot hindringen og årsaken til den',
};

export const fristMedDager = (navn: string, antall: number): string =>
  `${dager(antall)} for frist ${navn}`;

/** En frist med nummer heter «frist 3 Tett bygg», en uten nummer bare navnet: «Sluttfristen» (#2857). */
const fristen = (navn: string, medNummer: boolean) => (medNummer ? `frist ${navn}` : navn);

/** Fristen inne i en setning. */
const gammelFrist = (navn: string, medNummer: boolean) =>
  medNummer ? fristen(navn, true) : navn.charAt(0).toLowerCase() + navn.slice(1);

export const FRISTKRAVETS_ORDLYD = {
  svarPaaForesporsel: (brev: string) =>
    `Kravet er svar på byggherrens forespørsel etter NS 8407 punkt 33.6.2 i ${brev}.`,
  varseloverskrift: 'Varselet om fristforlengelse',
  varselGittHer: 'Totalentreprenøren varsler krav om fristforlengelse etter NS 8407 punkt 33.4.',
  varselGittFoer: 'Varsel om fristforlengelse etter NS 8407 punkt 33.4',
  fristoverskrift: 'Fristforlengelse',
  fristinnledning:
    'Totalentreprenøren krever fristforlengelse etter punkt 33.6.1 for fristene under. Antall dager gjelder hver frist for seg.',
  frist: (navn: string, medNummer: boolean, antall: number) =>
    `${stor(fristen(navn, medNummer))}: ${dager(antall)}.`,
  erstattetFrist: (navn: string, medNummer: boolean, brev: string) =>
    `Fristen erstatter ${gammelFrist(navn, medNummer)} i ${brev}.`,
  trukketFrist: (navn: string, medNummer: boolean, brev: string) =>
    `${stor(fristen(navn, medNummer))}: Totalentreprenøren trekker kravet om forlengelse av fristen, fremsatt i ${brev}.`,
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
  innledning: (brev: string) =>
    `Byggherren svarer på totalentreprenørens krav om ${KRAVET_OM_FRIST} i ${brev}.`,
  forholdet: 'Forholdet',
  varselet: 'Varselet om fristforlengelse (punkt 33.4)',
  forespoerselssvaret: 'Svaret på forespørselen (punkt 33.6.2)',
  hindringen: 'Hindringen',
  spesifiseringen: 'Spesifiseringen av kravet (punkt 33.6.1)',
  dagene: (navn: string) => `Dagene for frist ${navn}`,
  enigI: 'antallet dager',
  ikkeSvar: (brev: string) =>
    `byggherren gjør gjeldende at totalentreprenørens begrunnelse i ${brev} ikke er et svar på forespørselen etter NS 8407 punkt 33.6.2 annet ledd.`,
  medHindring: (hjemmel: string) =>
    `byggherren legger til grunn at fremdriften er hindret, og at hindringen skyldes forholdet (NS 8407 punkt ${hjemmel}).`,
  utenHindring: (hjemmel: string) =>
    `byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet (NS 8407 punkt ${hjemmel}).`,
  spesifisertITide:
    'byggherren gjør ikke gjeldende at kravet om fristforlengelse ble spesifisert for sent (NS 8407 punkt 33.6.1).',
  spesifisertForSent: (fristene: string[]) =>
    `byggherren gjør gjeldende at kravet om fristforlengelse ble spesifisert for sent, og at totalentreprenøren bare har krav på den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på: ${opplistet(fristene)} (NS 8407 punkt 33.6.1).`,
  godkjent: (navn: string, antall: number) =>
    `for frist ${navn} godkjenner byggherren ${dager(antall)}.`,
  delvisGodkjent: (navn: string, antall: number, krevd: number) =>
    `for frist ${navn} godkjenner byggherren ${dager(antall)} av de krevde ${dager(krevd)}.`,
  avslaatt: (navn: string) => `for frist ${navn} avslår byggherren kravet.`,
};

export const FRISTLINJENS_ORDLYD = {
  medHindring: (hjemmel: string) => `fremdriften er hindret av forholdet (punkt ${hjemmel})`,
  utenHindring: (hjemmel: string) =>
    `avslått: fremdriften er ikke hindret, eller hindringen skyldes ikke forholdet (punkt ${hjemmel})`,
  spesifisertITide: 'ingen innsigelse om at kravet ble spesifisert for sent (punkt 33.6.1)',
  spesifisertForSentMedDager: (fristene: string[]) =>
    `godkjent med ${opplistet(fristene)} (punkt 33.6.1)`,
  spesifisertForSentUtenDager: 'avslått (punkt 33.6.1)',
  varseletKomITide: `${VARSELET_ETTER_33_4} kom i tide`,
  godkjent: (navn: string, antall: number) => `godkjent med ${dager(antall)} for frist ${navn}`,
  avslaatt: (navn: string) => `avslått for frist ${navn}`,
};

/** Fristen slik en setning omtaler den. */
export interface OmtaltFrist {
  navn: string;
  medNummer: boolean;
}

/**
 * Fristen i blankettform (eksempel 4, 5, 8 B og 10–12 i `docs/design/prototyper/brevblankett.html`).
 * En setning med en henvisning til et brev er delt i leddene, med henvisningen som `Blankettledd`.
 */
export const FRISTEN_I_BLANKETTEN = {
  overskrift: 'Fristforlengelse',
  varsel: 'Varsel om fristforlengelse',
  vilkaar: 'Vilkår for fristforlengelse',
  svaretPaaForesporselen: 'Svaret på forespørselen',
  kravetOmDager: 'Kravet om antall dager',
  kolonnene: { frist: 'Frist', krevd: 'Krevd' },

  varsler: `Totalentreprenøren varsler krav om ${KRAVET_OM_FRIST} etter NS 8407 punkt 33.4.`,
  /** Varselet i et tidligere brev. `ifoelge` er rettingen datoen i omtalen kommer fra (MM-U50, LV-U92). */
  varslet: (brevet: Blankettledd, ifoelge: Blankettledd | null, vedlagt: boolean): Setning => [
    ...(vedlagt ? ['Totalentreprenøren opplyser at krav'] : ['Totalentreprenøren varslet krav']),
    ` om ${KRAVET_OM_FRIST}`,
    ...(ifoelge ? [' ifølge ', ifoelge] : []),
    vedlagt ? ' ble varslet i ' : ' i ',
    brevet,
    ` (punkt 33.4).${vedlagt ? ' Brevet er vedlagt.' : ''}`,
  ],
  /** Datoen totalentreprenøren har rettet, når omtalen av brevet ikke har den (MM-U63). */
  varseletRettet: (brevet: Blankettledd, dato: string): Setning => [
    ' Totalentreprenøren har i ',
    brevet,
    ` opplyst at varselet ble sendt ${dato}.`,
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

  /** VS-U96 punkt 39: svaret bare på varselet i kravet. */
  bareVarselet: (brevet: Blankettledd): Setning => [
    `Byggherren svarer bare på varselet i totalentreprenørens krav om ${KRAVET_OM_FRIST} i `,
    brevet,
    '. Byggherren har ikke tatt stilling til kravet.',
  ],
  varselet: 'Varselet',
  omVarselet: (brevet: Blankettledd): Setning => ['varselet i ', brevet],
  svaret: 'Svaret',
  omSvaret: (foresporselen: Blankettledd): Setning => [
    'totalentreprenørens svar på forespørselen i ',
    foresporselen,
  ],
  /** Følgen etter punkt 33.4 og 33.6.2 (BL-7, eksempel 11). */
  kravetErTapt: ` Byggherren mener derfor at kravet om ${KRAVET_OM_FRIST} er tapt.`,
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
  dageneITide: 'Byggherren gjør ikke gjeldende at kravet om antall dager kom for sent.',
  dageneForSent: 'Byggherren gjør gjeldende at kravet om antall dager kom for sent.',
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
      ` hvis ${iTillegg ? 'i tillegg ' : ''}kravet om antall dager kom i tide (del `,
      del,
      `). Antallet dager for ${andre === 1 ? 'den andre fristen' : 'de andre fristene'} er da det samme.`,
    ] satisfies Setning,
  oevrigeISammendraget: 'Hvis kravet om antall dager kom i tide: ',
  oevrigeITilleggISammendraget: 'Hvis også kravet om antall dager kom i tide: ',
  varseletISammendraget: 'Varselet om fristforlengelse',

  /** Det som må være riktig for at de neste delene skal gjelde (BL-3, BL-27, LV-U107). */
  forutsetninger: {
    '33.4': {
      foer: 'innsigelsen om for sent varsel etter punkt 33.4',
      etter: ' ikke fører frem',
      hvis: 'varselet etter punkt 33.4 kom i tide',
    },
    '33.6.2': {
      foer: 'innsigelsen om for sent svar på forespørselen etter punkt 33.6.2',
      etter: ' ikke fører frem',
      hvis: 'svaret på forespørselen etter punkt 33.6.2 kom i tide',
    },
    hindring: {
      foer: 'forholdet har hindret fremdriften',
      hvis: 'forholdet har hindret fremdriften',
    },
    spesifisering: {
      foer: 'kravet om antall dager kom i tide',
      hvis: 'kravet om antall dager kom i tide',
    },
  } satisfies Record<string, { foer: string; etter?: string; hvis: string }>,
};
