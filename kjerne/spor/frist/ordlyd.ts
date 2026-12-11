/** Fristens ordlyd i brev og i linjen for byggherrens standpunkt. */

import {
  dager,
  opplistet,
  stor,
  VARSELET_ETTER_33_4,
  varselinnsigelse,
} from '../../frosset/ordlyd.ts';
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

export const FRISTKRAVETS_ORDLYD = {
  svarPaaForesporsel: (brev: string) =>
    `Kravet er svar på byggherrens forespørsel etter NS 8407 punkt 33.6.2 i ${brev}.`,
  varseloverskrift: 'Varselet om fristforlengelse',
  varselGittHer: 'Totalentreprenøren varsler krav om fristforlengelse etter NS 8407 punkt 33.4.',
  varselGittFoer: 'Varsel om fristforlengelse etter NS 8407 punkt 33.4',
  fristoverskrift: 'Fristforlengelse',
  fristinnledning:
    'Totalentreprenøren krever fristforlengelse etter NS 8407 punkt 33.6.1 for fristene under. Antall dager gjelder hver frist for seg.',
  frist: (navn: string, medNummer: boolean, antall: number) =>
    `${stor(fristen(navn, medNummer))}: ${dager(antall)}.`,
  erstattetFrist: (navn: string, medNummer: boolean, brev: string) =>
    `Fristen erstatter ${medNummer ? fristen(navn, true) : navn.charAt(0).toLowerCase() + navn.slice(1)} i ${brev}.`,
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
