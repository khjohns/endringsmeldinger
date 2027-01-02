import { PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';
import type { Subsidiaergrunn } from '#kjerne/regler/forhold.ts';
import type { Kravspor, Part, Spor, Standpunkt } from '#kjerne/typer.ts';
import type { Forholdsordene } from '#kjerne/spor/forhold/tekst.ts';
import type { Brevref, Datoopplysningen, Brevinnholdet } from '../lesing';
import { iSvaretPaaForholdet, setningene, standpunkttekst, utsagnet } from './standpunkt';
import {
  I_EN_NY_SAK,
  SAKEN_ER,
  type Lukning,
  SAKSDELEN,
  SPORNAVN,
  brevref,
  brevrefStor,
} from './felles';
import { dato, haerdet, liten, oppramset } from './format';

/** Siden for forholdet (#1449, prototypen `grunnlagsoversikt.html`, OV-U76–OV-U78). */
/** Korrigeringen i en lukket sak (D-6 og U-6 i BF-02A; oppdragsgiver 06.11, #1646). */
const korrigertILukket = (lukning: Lukning) =>
  `${SAKEN_ER[lukning]} Korrigeringen endrer ikke utfallet. Byggherren kan ta stilling til den nye datoen i et innlegg.`;

export const FORHOLDET = haerdet({
  utenNavn: 'Forholdet',
  registrertTittel: (part: Part) => `Dokument fra ${PARTEN[part]}`,
  tilbake: 'Tilbake til forholdet',
  trukket: (b: Brevref | null) =>
    `Påberopelsen er trukket${b ? ` i ${brevref(b)}` : ''}, og saken er avsluttet. ${I_EN_NY_SAK}`,
  /** Avslaget på forholdet er godtatt, og saken er avsluttet (VS-U146 punkt 20). */
  avslagetGodtatt: (b: Brevref | null) =>
    `Avslaget på forholdet er godtatt${b ? ` i ${brevref(b)}` : ''}, og saken er avsluttet. ${I_EN_NY_SAK}`,
  tilknyttede: 'Tilknyttede krav',
  /** Det det er varslet eller krevd noe om, uten ordet «spor» (språkfila, «Kravet, ikke sporet»). */
  tilknyttedeKilde: (spor: readonly Kravspor[]) =>
    spor.length ? stor(oppramset(spor.map((s) => liten(SPORNAVN[s])))) : 'Ingen varsler eller krav',
  ingenKrav: 'Ingen krav om vederlagsjustering eller fristforlengelse ennå.',
  ingenKravTrukket: 'Ingen krav om vederlagsjustering eller fristforlengelse.',
  aapne: 'Åpne',
  /** Navnet på lenken for skjermleseren sier hvor den fører (språkfila), og begynner med «Åpne». */
  aapneNavn: (spor: Spor) => `Åpne ${SAKSDELEN[spor]}`,
  krevd: 'Krevd',
  byggherren: 'Byggherren',
  /** Svaret i brevet når endringsordren er byggherrens siste svar (#3728). */
  tidligereSvar: 'Tidligere svar',
  ikkeSvart: 'Svar ikke registrert',
  /** En frist byggherrens svar ikke har dager for (KA-U74). */
  ikkeISvaret: 'Ikke i svaret',
  /** Forholdet med standpunktene i svaret, med setningene i statuslinjen (#2040). */
  forholdsrot: (
    navn: string,
    svar: { rader: Brevinnholdet['standpunkter']; brev: Brevref } | null
  ) => {
    const s = svar ? setningene(svar.rader) : [];
    return svar && s.length
      ? `${navn} · ${brevrefStor(svar.brev)}: ${s.map((x, i) => (i ? stor(x) : x)).join('. ')}`
      : navn;
  },
  /** Hvorfor svaret er subsidiært til forholdet (vedtaket 05.10), som vilkår. */
  gjelderHvis: (grunner: Subsidiaergrunn[]) =>
    `Gjelder hvis ${[
      ...(grunner.includes('prekludert')
        ? ['innsigelsen mot varselet etter punkt 32.2 ikke fører frem']
        : []),
      ...(grunner.includes('avslaatt') ? ['forholdet gir grunnlag for kravet'] : []),
    ].join(' og ')}.`,
  blirSubsidiaert: (b: Brevref) =>
    `Et svar blir subsidiært så lenge byggherren står fast på ${brevref(b)}.`,
  /** GR-U30. */
  trekk: 'Trekk saken',
  /**
   * Den nye versjonen av påberopelsen, før og etter byggherrens svar (oppdragsgiver 06.11, #1631,
   * og 07.11, PR 1650).
   */
  oppdater: 'Oppdater påberopelse',
  /** BF-10 U-2: en annen hjemmel eller endringsordre går i en ny sak (GR-U22, OV-U57). */
  annen: 'Annen hjemmel eller endringsordre?',
  annenLenke: 'Opprett ny sak',
  nyFane: '(åpnes i ny fane)',
  /** BHs primærhandling i forholdet (oppdragsgiver 06.11, #1649). */
  svar: 'Svar på påberopelsen',
  svarNyVersjon: 'Svar på det nye brevet',
  handlinger: 'Det du kan gjøre nå',
  oppgitt: (hva: 'paalegg_mottatt' | 'klar_over_forholdet', d: string, part: Part) =>
    `${hva === 'paalegg_mottatt' ? 'Pålegget mottatt' : 'Klar over forholdet'} ${dato(d)} ifølge ${PARTEN[part]}.`,
  // Korrigeringen av datoen (BF-02A, MM-U59 punkt 10 og designdelen).
  korriger: 'Korriger datoen',
  /** Lenken i verktøylinja over brevet sier hvilken dato den korrigerer (#3087). */
  korrigerNaar: (hva: 'paalegg_mottatt' | 'klar_over_forholdet') =>
    hva === 'paalegg_mottatt'
      ? 'Korriger når pålegget ble mottatt'
      : 'Korriger når forholdet ble kjent',
  korrigerer: (forrige: { dato: string; brev: Brevref }) =>
    `Korrigerer datoen i ${brevref(forrige.brev)}, som var ${dato(forrige.dato)}.`,
  korrigertI: (b: Brevref) => `Korrigert i ${brevref(b)}.`,
  /** Ved et svar når TE har korrigert datoen etter svaret (designdelen i MM-U59, U-5 i BF-02A). */
  sisteOpplysningVedSvaret: (o: Pick<Datoopplysningen, 'hva' | 'dato' | 'brev' | 'korrigertI'>) =>
    `Da byggherren sendte svaret, hadde totalentreprenøren oppgitt ${dato(o.dato)} som datoen ${o.hva === 'paalegg_mottatt' ? 'pålegget ble mottatt' : 'totalentreprenøren ble klar over forholdet'} (${brevref(o.brev)}).${o.korrigertI ? ` Totalentreprenøren korrigerte datoen i ${brevref(o.korrigertI)}.` : ''}`,
  korrigerILukket: korrigertILukket,
  /**
   * Hva korrigeringen gjør med saken (D-2, D-6 og U-6 i BF-02A; oppdragsgiver 06.11, #1646),
   * og `null` når byggherren ikke har svart.
   */
  korrigeringenStaar: (lukning: Lukning | null, svar: Brevref | null): string | null =>
    lukning
      ? korrigertILukket(lukning)
      : svar
        ? `Svaret i ${brevref(svar)} står som før. Byggherren kan ta stilling til den nye datoen i et senere svar.`
        : null,
  /** Kortet under tråden på siden for forholdet, som «Kravet og svaret» i kravsporene (#3107). */
  kortet: 'Påberopelsen og svaret',
  kilde: (paaberopelse: Brevref, svar: Brevref | null) =>
    svar
      ? `Påberopelsen i ${brevref(paaberopelse)} og svaret i ${brevref(svar)}`
      : `Påberopelsen i ${brevref(paaberopelse)}`,
  ikkeBesvart: 'Byggherren har ikke svart på denne påberopelsen.',
  /**
   * Byggherrens standpunkt i svaret på forholdet, som setning (språkfila: partene fullt ut), med
   * kontraktens ord etter forholdet.
   */
  standpunkt: (s: Standpunkt, brev: Brevref | null, f: Forholdsordene): string => {
    const u = iSvaretPaaForholdet(s, brev, f);
    return u ? `Byggherren ${utsagnet(u)}.` : `${standpunkttekst(s, false)}.`;
  },
  /** Antallet poster uten fast beløp ved summen (KA-U61, KA-U72; oppdragsgiver 12.11 i #1752). */
  utenFastBeloep: (n: number) => `${n} ${n === 1 ? 'post' : 'poster'} uten fast beløp`,
  ingenFastBeloep: 'Ingen poster med fast beløp',
});
