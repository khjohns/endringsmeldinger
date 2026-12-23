import type { Kravspor, Varselhjemmel } from '#kjerne/typer.ts';
import type { VarseletErGitt } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Brevref } from '../lesing';
import { SAKSDELEN, brevref } from './felles';
import { haerdet, hjemmelsmerke, oppramset } from './format';
import { LEGG_TIL } from './korrespondansen';
import { liten } from './fristkrav';
import { innsigelsesordene } from './svaret';

const VARSLENE_GITT = {
  kravet: 'Gitt med kravet i',
  sendt: 'Sendt i',
  lagt_til: 'Lagt til som',
} satisfies Record<VarseletErGitt, string>;

/**
 * Tidslinja «Varsler og datoer» og blokken «Varsler du kan sende» på sidene for vederlaget og
 * fristen, og tidslinja på siden for forholdet (BF-52). Navnene er de samme som når et varsel
 * legges til (`LEGG_TIL.varselnavn`, U-2), som har kjernens navn på varslene i vederlaget.
 */
export const VARSLENE = haerdet({
  tittel: 'Varsler og datoer',
  blokk: 'Varsler du kan sende',
  navn: (hjemmel: Varselhjemmel) => LEGG_TIL.varselnavn[hjemmel],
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
    registrere: (spor: Kravspor) =>
      `Er varselet sendt på annen måte, legger du det til med «${LEGG_TIL.tittel}» på siden for ${SAKSDELEN[spor]}.`,
    lenke: (spor: Kravspor) => `Gå til siden for ${SAKSDELEN[spor]}`,
  },
  bareLeggeTil: `Et varsel som er sendt på annen måte, legger du til med «${LEGG_TIL.tittel}» øverst i brevtråden.`,
  /**
   * U-3: brevet varselet er gitt i, før lenken til brevet i tråden. Påberopelsen er varselet etter
   * punkt 32.2 der punktet gjelder (U-9, GR-U11, GR-U31).
   */
  gittI: (hjemmel: Varselhjemmel, gitt: VarseletErGitt) =>
    hjemmel === '32.2' && gitt === 'kravet' ? 'Gitt med påberopelsen i' : VARSLENE_GITT[gitt],
  /** Innsigelsen som ikke står mot noen kravpost, med det brevet sier (VS-U121, VS-U131). */
  innsigelse: (hjemmel: '34.3.3' | '34.4', ikkeGitt: boolean) =>
    `Byggherren gjorde gjeldende at varselet etter punkt ${hjemmel} ${innsigelsesordene(hjemmel, ikkeGitt)}`,
  /** Det innsigelsen gjaldt da den ble fremsatt: kravpostene i kravet, ellers arbeidet i varselet. */
  innsigelsenGjaldt: (kravposter: string[], arbeid: string | null) =>
    kravposter.length
      ? {
          etikett: kravposter.length === 1 ? 'For kravpost:' : 'For kravpostene:',
          navn: oppramset(kravposter),
        }
      : arbeid
        ? { etikett: 'Arbeidet varselet gjelder:', navn: arbeid }
        : null,
  /** Før lenken til brevet. */
  innsigelsenUtenKravpost: 'Gjelder ingen kravpost i kravet nå. Fremsatt i',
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
