import { PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';
import { KORRESPONDANSETYPEN } from '#kjerne/frosset/tekst.ts';
import type { Part, Sendemaate, Spor } from '#kjerne/typer.ts';
import type { Brevet, Brevref } from '../lesing';
import { FORHOLDET } from './forholdet';
import { KORRESPONDANSEN } from './korrespondansen';
import { KRAVET, brevref } from './felles';
import { SKJEMA } from './svaret';
import { TIDSLINJE } from './tidslinjen';
import { dato, kl, haerdet } from './format';

/** Sendemåten for et brev i linja ved korrespondansen, med ordene i skjemaet (OV-U79). */
const sendemaaten = (s: Sendemaate) => {
  const tekst = KORRESPONDANSEN.sendemaater.find((x) => x.verdi === s)!.tekst;
  return tekst.charAt(0).toLowerCase() + tekst.slice(1);
};

/**
 * Brevtråden, felles for sidene for forholdet, vederlaget og fristen (#1898, U-5, U-8 og U-16 i
 * BF-44, prototypen `vederlagsoversikt.html` i oppsett B).
 */
const TEKSTENE = haerdet({
  tittel: (spor: Spor) =>
    spor === 'forhold' ? 'Brevene i saken, nyeste først' : 'Brevene, nyeste først',
  /** Hva brevet er, kort: «Svar på krav om vederlagsjustering». Et registrert brev har partens beskrivelse. */
  hva: (
    b: Pick<
      Brevet,
      | 'art'
      | 'spor'
      | 'avsender'
      | 'brevtittel'
      | 'beskrivelse'
      | 'varselhjemler'
      | 'svarPaaVarselet'
    >
  ) => {
    if (b.art === 'registrert') return b.beskrivelse || FORHOLDET.registrertTittel(b.avsender);
    // MM-U47, designdelen: innlegget har tittelen parten skrev, også når det gjelder flere spor.
    if (b.art === 'innlegg' && b.brevtittel) return b.brevtittel.replace(/ i sak \S+$/, '');
    const spor = (['forhold', 'vederlag', 'frist'] as const).filter((s) => b.spor.includes(s));
    if (b.brevtittel && spor.length <= 1) return b.brevtittel.replace(/ i sak \S+$/, '');
    const krav = spor.filter((s) => s !== 'forhold').map((s) => `krav om ${KRAVET[s]}`);
    // Et svar bare på et varsel heter etter varselet, som brevtittelen (VS-U96 punkt 39, #2481).
    const besvart = spor
      .filter((s) => s !== 'forhold')
      .map((s) => b.svarPaaVarselet[s]?.tittel ?? `krav om ${KRAVET[s]}`);
    if (b.art === 'krav' && spor.length)
      return spor.includes('forhold')
        ? ['Påberopelse av forholdet', ...krav].join(' og ')
        : stor(krav.join(' og '));
    if (b.art === 'svar' && spor.length)
      return `Svar på ${[...(spor.includes('forhold') ? ['påberopelsen'] : []), ...besvart].join(' og ')}`;
    // Den frosne tittelen nevner saken, som tråden står i («Korrigering av datoen i sak KOE-17»).
    return TIDSLINJE.hva(b).replace(/ i sak \S+$/, '');
  },
  nummer: (n: number) => `brev ${n}`,
  /**
   * Linja under betegnelsen. Et innlegg etter siste brev står med parten og datoen, uten tolkning
   * (D-9 i BF-03, svaret 26.11 i #2435).
   */
  siste: (b: Brevet) =>
    b.art === 'registrert'
      ? `${stor(PARTEN[b.lagtTilAv])} la til korrespondanse ${dato(b.registrert)}.`
      : b.art === 'innlegg'
        ? `${stor(PARTEN[b.avsender])} har sendt et innlegg ${dato(b.registrert)}.`
        : `${stor(PARTEN[b.avsender])} sendte siste brev ${dato(b.registrert)}.`,
  /** Et eldre krav, oppdatert i et nytt brev med kravet (U-5 i BF-44). */
  fulgtOpp: (b: Brevref) => ` · oppdatert i ${brevref(b)}`,
  /** Avsenderen for skjermleseren, som ser ringen uten tekst (oppdragsgiver 13.11). */
  fra: (part: Part) => ` fra ${PARTEN[part]}`,
  // Samme tekst som ved brevet i skjemaene, med én kilde (#1909).
  les: SKJEMA.lesBrevetHer,
  lukk: SKJEMA.lukkBrevet,
  vises: 'Vises til høyre',
  /** Akseptfristen over handlingene ved byggherrens svar (U-11, U-16, HF-U23 punkt 4). */
  akseptfrist: 'Akseptfrist:',
  /**
   * Når brevet ble sendt og levert til Catenda, under hodet på brevet (G-5 og U-11 i BF-44,
   * HF-U23 punkt 4). Datoen står i raden, så linja har klokkeslettet, og datoen bare når
   * leveringen kom en annen dag.
   */
  levering: (sendt: string, levert: string | null) =>
    `Sendt ${kl(sendt)}. ` +
    (levert === null
      ? 'Ikke levert til Catenda ennå.'
      : `Levert til Catenda ${dato(levert) === dato(sendt) ? '' : `${dato(levert)} `}${kl(levert)}.`),
  /** Datoen TE oppgir, og avstanden til varselet, uten vurdering av fristen (U-8, MM-U50). */
  klarOver: (d: string, brev: Brevref, dager: number) =>
    `Totalentreprenøren ble klar over forholdet ${dato(d)}, ifølge ${brevref(brev)}.` +
    (dager < 0
      ? ''
      : dager === 0
        ? ' Varselet i dette brevet kom samme dag.'
        : ` Varselet i dette brevet kom ${dager} ${dager === 1 ? 'kalenderdag' : 'kalenderdager'} etter.`),
  knappenavn: (tekst: string, b: Pick<Brevet, 'nummer'>, hva: string) =>
    `${tekst}: ${b.nummer === null ? hva : `brev ${b.nummer}, ${hva}`}`,
  dokumentasjon: 'Dokumentasjon',
  /**
   * Linja ved korrespondansen lagt til: typen, avsenderen, datoen og sendemåten parten oppga, og
   * hvem som la den til og når (U-10 i BF-49).
   */
  registrert: (
    b: Pick<
      Brevet,
      'korrespondansetype' | 'sendemaate' | 'avsender' | 'lagtTilAv' | 'sendt' | 'registrert'
    >
  ) =>
    (b.korrespondansetype
      ? `${stor(KORRESPONDANSETYPEN[b.korrespondansetype].ubestemt)} fra ${PARTEN[b.avsender]}. `
      : '') +
    (b.sendt
      ? `Sendt ${dato(b.sendt)}${b.sendemaate ? ` ${sendemaaten(b.sendemaate)}` : ''}, ifølge ${PARTEN[b.lagtTilAv]}. `
      : '') +
    `Lagt til av ${PARTEN[b.lagtTilAv]} ${dato(b.registrert)}.`,
  vedlegg: (b: Pick<Brevet, 'nummer'>) =>
    b.nummer === null ? 'Vedlegg' : `Vedlegg til brev ${b.nummer}`,
  /** Brevet slik det ble sendt, i høyre kolonne og i raden under 1181 px (U-16). */
  brevet: 'Brevet',
  brevetSomSendt: (b: Pick<Brevet, 'nummer'>) =>
    b.nummer === null ? 'Brevet slik det ble sendt' : `Brev ${b.nummer} slik det ble sendt`,
});

export const TRAADEN = {
  ...TEKSTENE,
  hva: (b: Parameters<typeof TEKSTENE.hva>[0] & Pick<Brevet, 'traadtittel'>) =>
    b.traadtittel ?? TEKSTENE.hva(b),
};
