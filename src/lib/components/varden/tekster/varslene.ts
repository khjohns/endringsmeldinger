import type { Kravspor, Varselhjemmel } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import type { Varselkilde } from '../varsellinjene';
import { SAKSDELEN, VARSELNAVN, brevref } from './felles';
import { haerdet, hjemmelsmerke } from './format';
import { liten } from './fristkrav';

/** Teksten før og etter lenken til et brev. */
export interface Lenketekst {
  foer: string;
  etter: string;
}

const VARSLENE_GITT = {
  kravet: 'Gitt med kravet i',
  sendt: 'Sendt i',
  dokument: 'Gitt i',
} satisfies Record<Varselkilde, string>;

/**
 * Tidslinja «Varsler og datoer» og blokken «Varsler du kan sende» på sidene for vederlaget og
 * fristen, og tidslinja på siden for forholdet (BF-52). Navnene er de samme som når et varsel
 * legges til i et dokument (`VARSELNAVN`, U-2), som har kjernens navn på varslene i vederlaget.
 */
export const VARSLENE = haerdet({
  tittel: 'Varsler og datoer',
  blokk: 'Varsler du kan sende',
  navn: (hjemmel: Varselhjemmel) => VARSELNAVN[hjemmel],
  punkt: hjemmelsmerke,
  send: 'Send varsel',
  /** U-4: navnet for skjermleseren sier hvilket varsel. */
  sendNavn: (navn: string) => `Send ${liten(navn)}`,
  /**
   * Svar 1 A i #2697: kravskjemaet sender kravet og sier hvor totalentreprenøren varsler, og
   * siden for sporet viser veien for et varsel som bare kan legges til.
   */
  iKravskjemaet: {
    sende: (spor: Kravspor) => `Et varsel uten krav sender du fra siden for ${SAKSDELEN[spor]}.`,
    lenke: (spor: Kravspor) => `Gå til siden for ${SAKSDELEN[spor]}`,
  },
  /**
   * U-3: brevet varselet er gitt i, før lenken til brevet i tråden. Påberopelsen er varselet etter
   * punkt 32.2 der punktet gjelder (U-9, GR-U11, GR-U31).
   */
  gittI: (hjemmel: Varselhjemmel, gitt: Varselkilde) =>
    hjemmel === '32.2' && gitt === 'kravet' ? 'Gitt med påberopelsen i' : VARSLENE_GITT[gitt],
  /** Lenken til brevet i tråden. */
  brev: brevref,
  akseptfrist: 'Akseptfrist for byggherrens svar',
  /** U-9: på siden for forholdet sier akseptfristen hvilket krav svaret gjelder (språkfila). */
  akseptfristPaaKravet: {
    vederlag: 'Akseptfrist for svaret på kravet om vederlagsjustering',
    frist: 'Akseptfrist for svaret på kravet om fristforlengelse',
  } satisfies Record<Kravspor, string>,
  akseptfristKilde: (b: Brevref) => `Svaret i ${brevref(b)}`,
});
