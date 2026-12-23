import type { Kravspor, Varselhjemmel } from '#kjerne/typer.ts';
import type { VarseletErGitt } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Aarsaken } from '#lib/kjernesak/vederlagskrav.ts';
import type { Brevref } from '../lesing';
import { SAKSDELEN, brevref } from './felles';
import { haerdet, hjemmelsmerke, oppramset } from './format';
import { LEGG_TIL } from './korrespondansen';
import { liten } from './fristkrav';
import { innsigelsesordene } from './svaret';

/** Teksten før og etter lenken til et brev. */
export interface Lenketekst {
  foer: string;
  etter: string;
}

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
    ({
      foer: 'Byggherren gjorde gjeldende i',
      etter: ` at varselet etter punkt ${hjemmel} ${innsigelsesordene(hjemmel, ikkeGitt)}`,
    }) satisfies Lenketekst,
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
  /** Hvorfor innsigelsen ikke står mot kravposten, eller mot noen kravpost når den bare gjaldt varselet. */
  aarsaken: (art: Aarsaken['art'], post: string | null): Lenketekst => {
    const posten = post ?? 'Kravposten';
    switch (art) {
      case 'fjernet':
        return { foer: `${posten} er fjernet fra kravet i`, etter: '' };
      case 'ikke_med':
        return { foer: `${posten} er ikke med i det nye kravet i`, etter: '' };
      case 'annet_varsel':
        return { foer: `${posten} viser nå til varselet i`, etter: '' };
      case 'annen_oppgjoersform':
        return { foer: `${posten} fikk en annen oppgjørsform i`, etter: '' };
      case 'ingen_kravpost':
        return { foer: 'Ingen kravpost i kravet i', etter: ' viser til varselet' };
      // Linja for det siste brevet sier at ingen andre kravposter viser til varselet.
      case 'gitt_opp_i_flere_brev':
        return { foer: `Byggherren har gitt opp innsigelsen for ${posten} i`, etter: '' };
      case 'gitt_opp':
        return {
          foer: `Byggherren har gitt opp innsigelsen for ${posten} i`,
          etter: ', og ingen andre kravposter viser til varselet',
        };
    }
  },
  /** VS-U132 punkt 2: innsigelsen er gjort gjeldende mot det samme varselet for en annen kravpost. */
  uavklartInnsigelse: (poster: string) =>
    `Byggherren har ikke tatt stilling til om innsigelsen også gjelder ${poster}`,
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
