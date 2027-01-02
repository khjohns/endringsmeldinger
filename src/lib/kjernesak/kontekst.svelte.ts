/**
 * Sakskonteksten for en TS-sak (#313, #663). Journalen hentes fra TS-serveren, og
 * versjonen, visningen og handlingene regnes lokalt av kjernen fra den, ikke av
 * visningen i svaret. Serveren vurderer kommandoen på nytt og avgjør.
 */

import { harForbeholdOmForholdet } from '#kjerne/kommandoer/nyttelast.ts';
import { getContext, setContext } from 'svelte';
import { createSubscriber, SvelteSet } from 'svelte/reactivity';
import { ApiError, teamhindring } from '#lib/api/client.ts';
import { BREVFELTENE, type ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import {
  brevFor,
  brevTilGodkjenning,
  gaarTilGodkjenning,
  brevfeltene,
  harTekst,
  utledetMed,
  type Brev,
  type GjeldendeFristdato,
  type Saksmerking,
} from './brevtekst';
import type { Registrertfrist } from '#kjerne/spor/frist/format.ts';
import { datoenEtterForlengelsene } from '#kjerne/spor/frist/visning.ts';
import { SakErIkkeLest } from '#kjerne/innganger/endringsordre.ts';
import {
  bestridtEndringsordre,
  lesEndringsordrenSakenBestrider,
  lesSakIProsjektet,
  type SakIProsjektet,
} from './endringsordre';
import { somJournal } from './journal';
import { akseptEtterFristen, lagSaksbilde } from './saksbilde';
import { kanVaereLagret, sendefrist, sendForsoek, usikkertUtfall } from './forsoek';
import {
  erUsikkertUtfall,
  hentKjernesak,
  hentBrevPdf,
  hentKjernesakMedMerking,
  lastOppKjernevedlegg,
  slettKjernevedlegg,
  nyKommandoId,
  registrerLestBrev,
  sendKommando,
  type LastetKjernesak,
} from '#lib/api/kjerne.ts';
import { utledJournal, type Vedleggsoppslag } from '#kjerne/kommandoer/skriving.ts';
import { tilbudte } from '#kjerne/kommandoer/handlinger.ts';
import {
  skjemaForUtkastet,
  spoersmaalIVarselsvaret,
  type Varselskjema,
} from '#kjerne/innganger/blankett.ts';
export { erEtterBrevet } from '#kjerne/kommandoer/nyttelast.ts';
import { kunnskapsdatoEtterBrevet as kunnskapsdatoEtterBrevetIKjernen } from '#kjerne/kommandoer/nyttelast.ts';
import type { Kommando, Svarutkast } from '#kjerne/kommandoer/kommando.ts';
import type { Forholdsskjema } from '#kjerne/spor/forhold/kommando.ts';
import type { Fristskjema } from '#kjerne/spor/frist/kommando.ts';
import { vederlagsutkastet } from '#kjerne/spor/vederlag/kommando.ts';
import { visning } from '#kjerne/utledning/visning.ts';
import { KJERNE, type Kjerne } from '#kjerne/versjon.ts';
import type { Part, Spor, SvarbarVarselhjemmel } from '#kjerne/typer.ts';

/** Sporet kjernen gir hvert element i saken, for brevene i Varden (#1663). */
export { elementenesSpor } from '#kjerne/kommandoer/handlinger.ts';
export { harForbeholdOmForholdet };
export { datoenDetBleSendt } from '#kjerne/utledning/dagene.ts';
export { varseletFoerBrevet, varsleneForFristkravet } from '#kjerne/utledning/varslene.ts';
/** Byggherrens tidligere svar om varslene (VS-U178, #3661). */
export {
  endredeVarselstandpunkter,
  tidligereSvar,
  utenforInnsigelsen,
  type TidligereSvar,
} from '#kjerne/utledning/visning.ts';
/** G-10 i BF-52: datoene ved varselet, som skjemaene i Varden viser. */
export {
  datoeneVedVarselet,
  utsagnetMedDatoen,
  datoenForDokumentet,
  type DatertUtsagn,
} from '#kjerne/utledning/visning.ts';
export { svaretPaaForholdet, varselEtter3412KrevesIkke } from '#kjerne/utledning/gjeldende.ts';
export { BREVFELTENE } from '#kjerne/kommandoer/kommando.ts';

/** Akseptfristen i byggherrens gjeldende svar så lenge TE kan godta det (HF-U23), for Varden (#2120). */
export { akseptfristen } from '#kjerne/utledning/visning.ts';
export {
  sisteDatoopplysning,
  varsleneEtterDato,
  varsleneISaken,
} from '#kjerne/spor/forhold/utledning.ts';
export { varsleneSomKanVelges } from '#kjerne/utledning/visning.ts';
export {
  grunnerFraForholdet,
  betingelsenVedVisning,
  forholdetVedVisning,
  foresporslerVedSvaret,
} from '#kjerne/utledning/visning.ts';
/** Brevenes del i hvert spor i brevtråden, med tilstanden og relasjonene, for Varden (#2560). */
export { brevtraaden, type Brevtilstand, type BrevetISporet } from '#kjerne/utledning/visning.ts';
/** Om et dokument har et varsel, et krav eller et svar i sporet, for saksruta, rapporten og sakslisten (OV-U150 punkt 4). */
export { harVarselEllerKrav, iDokument, sporetTilPunktet } from '#kjerne/utledning/visning.ts';
/** Enigheten om et svar, for merknaden om det godtatte avslaget (VS-U146 punkt 20). */
export { enighetenErBetinget, enighetenOm } from '#kjerne/utledning/visning.ts';
/** Lukkingen nå og ved et sendt brev, for Varden (GR-U27, MM-U50). */
export { avsluttetAvTe, sakenErAapen, varLukketFoer } from '#kjerne/utledning/visning.ts';
/** Kravet eller påberopelsen er trukket, og ikke noe nytt er sendt (GR-U25, OV-U144). */
export { erTrukket, trekketISporet } from '#kjerne/utledning/visning.ts';
/** Utledningen med det som er falt bort der visningen viser det (OV-U144). Handlingene leser ikke den. */
export {
  alleKravene,
  beggeDelene,
  bortfalletISporet,
  gjelderAndreVarslerEtterByttet,
  nesteIRekken,
  slikDenVises,
  varseletMedId,
} from '#kjerne/utledning/visning.ts';

/** Hovedleddene i svaret (OV-U155), postenes stilling og beløpet i enigheten (EO-U73). */
export {
  oversiktenISvaret,
  tilstandenIVederlaget,
  vederlagetIEnigheten,
} from '#kjerne/utledning/visning.ts';

/** Dagene totalentreprenøren kan forsere for, og fristene i kravet (FO-U10–12). */
export { forserbareDager } from '#kjerne/utledning/visning.ts';
export { innholdIFristen } from '#kjerne/innganger/endringsordre.ts';

/** Varslene i sporet og om TEs neste krav er det første, for skjemaet for kravet (U-3 i BF-51). */
export {
  nesteKravErDetFoerste,
  varsleneISporet,
  type VarselISporet,
  // Varslene om vederlagsjustering, også de gitt med kravet, for tidslinja (G-1 i BF-52).
  varsleneForVederlagskravet,
  varsleneIVederlaget,
  type VarseletErGitt,
  type VarseletIVederlaget,
} from '#kjerne/utledning/visning.ts';

/**
 * En kommando som fikk et usikkert utfall. Den kan være lagret, så et nytt forsøk
 * sender den uendret, med samme ID og versjon, og får kvitteringen hvis den er det (#418).
 */
export interface Ventende {
  kommandoId: string;
  versjon: number;
  kommando: Record<string, unknown>;
}

/** Innledningen når serveren har avvist brevet. Brevkontrollen skiller grunnen fra den. */
export const IKKE_SENDT = 'Brevet ble ikke sendt.';

export const USIKKERT = usikkertUtfall('brevet ble lagret', 'det lagres ikke to ganger');
const IKKE_LASTET = 'Brevet er lagret, men saken kunne ikke lastes på nytt.';
const KAN_VAERE_UTDATERT = 'Saken som vises, kan være utdatert, og den kunne ikke lastes på nytt.';

/** Når serveren bekrefter at forsøket ble avvist. */
export interface Sendeavvisning {
  status: number;
  /** Forklaringen når lista over teamene hindret sendingen (DL-U21). */
  teamhindring?: string;
  /** Serverens grunn når brevet eller saken hindret sendingen, ikke tilgangen eller en serverfeil. */
  grunnen?: string;
  /** Saken er endret siden den ble hentet. */
  versjonskonflikt?: true;
}

export function sendeavvisningFra(feil: unknown): Sendeavvisning | null {
  return feil instanceof ApiError && !erUsikkertUtfall(feil)
    ? {
        status: feil.status,
        teamhindring: teamhindring(feil) ?? undefined,
        grunnen: feil.status === 400 || feil.status === 409 ? feil.message : undefined,
        versjonskonflikt:
          (feil.data as { error?: unknown } | undefined)?.error === 'VERSJONSKONFLIKT' || undefined,
      }
    : null;
}

/**
 * Et lagret brev mangler i saken som vises (#3380): det siste, sendt herfra eller lagt til som
 * korrespondanse, eller et tidligere når en senere sending ikke er lagret.
 */
export type Mangler = 'sendt' | 'lagtTil' | 'tidligere';

export interface Kjernesakvalg {
  sakId: string;
  /** Prosjektet fra ruta, for lesingen og kommandoene (#743). */
  prosjektId: string;
  /**
   * Siden brevteksten forhåndsvises for, før saken er lastet eller i prøvene. Uten
   * den brukes leserens side fra serveren (#705). Uten side tilbys ingen handling.
   */
  part?: Part | null;
  /** Saken og merkingen brevteksten lages med (LV-U44). */
  hent?: typeof hentKjernesakMedMerking;
  /** En annen sak i prosjektet, til EO-saken saken bestrider noe i (`lesEndringsordrenSakenBestrider`). */
  lesSak?: (sakId: string) => Promise<SakIProsjektet>;
  send?: typeof sendKommando;
  lastOppVedlegg?: typeof lastOppKjernevedlegg;
  slettVedlegg?: typeof slettKjernevedlegg;
  registrerLesing?: typeof registrerLestBrev;
  kjerne?: Kjerne;
  /** Kommandoen med usikkert utfall fra et tidligere forsøk, som i utkastet for opprettelsen. */
  ventende?: Ventende | null;
}

/** Reglene der en annen sak, eller EO-saken, er grunnen til avvisningen (`sperrenForPosten`, EO-U92). */
const ANNEN_SAK_ER_GRUNNEN = new Set<unknown>([
  'UTSAGNET_ER_BESTRIDT',
  'UTSAGNET_ER_GJORT_OPP',
  'SAK_IKKE_FORSTAATT',
]);

const regelen = (e: ApiError) => (e.data as { rule?: unknown } | undefined)?.rule;

/**
 * En konflikt, et brev serveren ville laget annerledes (`ANNEN_BREVTEKST`), for eksempel fordi en
 * annen sak har fått nummeret (LV-U46), eller en annen sak som hindrer brevet. Saken lastes da på
 * nytt, og serverens melding står.
 */
const maaLastesPaaNytt = (e: unknown) =>
  (e instanceof ApiError && (e.status === 409 || ANNEN_SAK_ER_GRUNNEN.has(regelen(e)))) ||
  tekstenKanVaereUtdatert(e);

/**
 * Brevet eller nummeret kan være utdatert (MM-U58, LV-U46). Kjernen avviser brevet (regelen
 * `ANNEN_BREVTEKST` i `rule`), også når appen er en annen versjon, eller serveren avviser
 * nummeret (`LOEPENUMMER_TATT`). Om nummeret er endret, avgjøres av teksten bygget på nytt.
 */
export const tekstenKanVaereUtdatert = (e: unknown) => {
  if (!(e instanceof ApiError)) return false;
  const svar = e.data as { error?: unknown } | undefined;
  return regelen(e) === 'ANNEN_BREVTEKST' || svar?.error === 'LOEPENUMMER_TATT';
};

const meldingFra = (e: unknown, reserve: string | null) =>
  e instanceof ApiError ? e.message : reserve;

/** Meldingen til brukeren, med årsaken fra serveren eller lastingen etter når den finnes. */
const melding = (hva: string, aarsak: string | null) => (aarsak ? `${hva} ${aarsak}` : hva);

/** Kjernen kastet i stedet for å lage brevet eller avvise kommandoen (#695 p3, #865). */
export type Programfeil = { programfeil: string };

export const PROGRAMFEIL =
  'Appen kunne ikke lage brevet på grunn av en feil i appen. Kravet er ikke avvist, men det kan ikke sendes nå.';

/** EO-saken saken bestrider noe i, kunne ikke leses, så sperren for posten kan ikke prøves (EO-U92). */
export const ENDRINGSORDREN_IKKE_LEST =
  'Endringsordren som er bestridt i denne saken, kunne ikke hentes. Brevet kan derfor ikke lages nå. Last siden på nytt og prøv igjen.';

/** En annen sak som kan ha bestridt den samme posten, kunne ikke leses (EO-U92). */
export const SAKEN_IKKE_LEST =
  'En annen sak som har bestridt noe i den samme endringsordren, kunne ikke hentes. Det er derfor uklart om det samme er bestridt der. Last siden på nytt og prøv igjen.';

/**
 * Årsaken til at brevet ikke kan sendes, før det er vist (#1264); `null` når det kan sendes.
 * `hva` er innledningen, som ved sendingen er at brevet ikke ble sendt.
 */
export function brevaarsak(
  brev: Brev | Programfeil | null,
  hva = 'Brevet kan ikke sendes ennå.'
): string | null {
  if (!brev || 'avsnitt' in brev) return null;
  return 'programfeil' in brev ? brev.programfeil : melding(hva, brev.avvisning.melding);
}

/** Det som hindrer at brevet sendes, eller `null` når det har en tekst eller ikke lager en. */
export const brevhindring = (brev: Brev | Programfeil) => brevaarsak(brev, IKKE_SENDT);

/**
 * En avvisning før brevet vises som gjelder ett felt i skjemaet (#1264). `feltmelding` står
 * ved feltet uten innledningen, som står øverst (#1273). `melding` er hele meldingen, der
 * skjemaet ikke har et felt. Kjernen avviser et svar eller krav uten utdypning med disse reglene.
 */
export class Feltavvisning extends Error {
  constructor(
    readonly feltmelding: string,
    melding: string
  ) {
    super(melding);
  }
}

const GJELDER_UTDYPNINGEN = new Set(['BEGRUNNELSE_MANGLER', 'BESKRIVELSE_MANGLER']);

/** Avvisningen før brevet vises, som feil: ved feltet når den gjelder utdypningen. */
export function avvisningFoerBrevet(brev: Brev | Programfeil): Error | null {
  const aarsak = brevaarsak(brev);
  if (aarsak === null) return null;
  return 'avvisning' in brev && GJELDER_UTDYPNINGEN.has(brev.avvisning.regel)
    ? new Feltavvisning(brev.avvisning.melding, aarsak)
    : new Error(aarsak);
}

/**
 * Pausene før leveringen hentes på nytt mens et brev i saken venter på leveringen til Catenda,
 * om lag to minutter i alt (#2856). En ny lasting av saken, også etter et sendt brev, begynner
 * pausene på nytt.
 */
export const LEVERINGSPAUSENE_MS: readonly number[] = [
  2_000, 3_000, 5_000, 10_000, 10_000, 15_000, 15_000, 20_000, 20_000, 30_000,
];

// Et registrert brev har ikke noe dokument å levere (LV-U87 punkt 9), men vedleggene leveres (#2028).
const venterPaaLevering = (s: LastetKjernesak | null) =>
  !!s?.leveringsoppdrag.some(
    (o) =>
      !o.stanset &&
      ((o.filnavn !== null && o.levert === null) || o.vedlegg.some((v) => v.levert === null))
  );

export function lagKjernesak(valg: Kjernesakvalg) {
  const { sakId } = valg;
  const hent = valg.hent ?? hentKjernesakMedMerking;
  // Leveringen trenger ikke merkingen og fristtabellen.
  const hentLeveringsoppdrag = valg.hent ?? hentKjernesak;
  const lesSak = valg.lesSak ?? ((id: string) => lesSakIProsjektet(id, valg.prosjektId));
  const send = valg.send ?? sendKommando;
  const kjerne = valg.kjerne ?? KJERNE;

  let sak = $state<LastetKjernesak | null>(null);
  let feil = $state<string | null>(null);
  let sender = $state(false);
  let sendeavvisning = $state<Sendeavvisning | null>(null);
  let sistSendteHendelse = $state<string | null>(null);
  let finnes = $state<boolean | null>(null);
  let lasteutfall = $state<'utilgjengelig' | 'ugyldig' | 'nettverk' | 'server' | null>(null);
  let hindring = $state<string | null>(null);
  let ventende = $state<Ventende | null>(valg.ventende ?? null);
  let forsoeket = $state.raw<Ventende | null>(null);
  // Saken som vises, er utdatert til den er lastet på nytt: `fordi` er et lagret brev eller en
  // sending serveren avviste mot saken slik den er lastet, og `aarsak` den siste lastefeilen.
  // `mangler` er det lagrede som ikke vises.
  let utdatert = $state<{ fordi: string; aarsak: string | null; mangler?: Mangler } | null>(null);
  const utdatertAarsak = $derived(utdatert && melding(utdatert.fordi, utdatert.aarsak));
  const part = $derived(valg.part !== undefined ? valg.part : (sak?.part ?? null));

  const journal = $derived(sak ? somJournal(sakId, sak.journal) : []);
  const utledning = $derived(sak ? utledJournal(journal, kjerne) : null);
  const vist = $derived(
    utledning ? visning(utledning, kjerne.regler, sak?.leveringsoppdrag) : null
  );
  const kontraktAktiv = $derived(sak?.kontrakt_aktiv ?? true);
  // Serveren og basen avviser de andre handlingene i en inaktiv kontrakt (DL-U17 punkt 10).
  const tilbudt = $derived(
    utledning && part
      ? tilbudte(utledning, part).filter((h) => kontraktAktiv || h.noekkel === 'sende_innlegg')
      : []
  );
  const noeklene = $derived(tilbudt.map((h) => h.noekkel));
  const bilde = $derived(utledning && vist ? lagSaksbilde(utledning, vist) : null);

  let lastinger = 0;
  let gjeldende: Promise<boolean> = Promise.resolve(false);
  let lastefeil: string | null = null;

  // Leveringen følges bare mens noe i visningen leser saken, og bare leveringsoppdragene byttes,
  // så journalen, feilen og skjemaene står urørt (#2856).
  let leveringenFoelges = false;
  let leveringsforsoek = 0;
  let leveringstidtaker: ReturnType<typeof setTimeout> | undefined;
  let lagredeLastinger = 0;

  function stoppLeveringen() {
    clearTimeout(leveringstidtaker);
    leveringstidtaker = undefined;
  }

  function foelgLeveringen() {
    if (!leveringenFoelges || leveringstidtaker !== undefined || !venterPaaLevering(sak)) return;
    const pause = LEVERINGSPAUSENE_MS[leveringsforsoek];
    if (pause !== undefined) leveringstidtaker = setTimeout(hentLeveringen, pause);
  }

  async function hentLeveringen() {
    leveringstidtaker = undefined;
    leveringsforsoek++;
    const nr = lastinger;
    const lagret = lagredeLastinger;
    try {
      const hentet = await hentLeveringsoppdrag(sakId, valg.prosjektId);
      // En lasting som startet eller ble lagret mens denne ventet, kan ha nyere opplysninger.
      if (nr === lastinger && lagret === lagredeLastinger && sak)
        sak.leveringsoppdrag = hentet.leveringsoppdrag;
    } catch {
      // Et forsøk som feiler, teller mot taket.
    }
    foelgLeveringen();
  }

  const lesSaken = createSubscriber(() => {
    leveringenFoelges = true;
    leveringsforsoek = 0;
    foelgLeveringen();
    return () => {
      leveringenFoelges = false;
      stoppLeveringen();
    };
  });

  const bekreftetLest = new SvelteSet<string>();
  const paagaaendeLesinger = new SvelteSet<string>();
  const lesteBrev = $derived(
    sak?.leste_brev === undefined ? null : new SvelteSet([...sak.leste_brev, ...bekreftetLest])
  );

  async function merkBrevLest(id: string): Promise<boolean> {
    if (!lesteBrev || lesteBrev.has(id) || paagaaendeLesinger.has(id)) return true;
    paagaaendeLesinger.add(id);
    try {
      await (valg.registrerLesing ?? registrerLestBrev)(sakId, id, valg.prosjektId);
      bekreftetLest.add(id);
      return true;
    } catch {
      return false;
    } finally {
      paagaaendeLesinger.delete(id);
    }
  }

  /**
   * Laster saken. `true` når den er lastet. Bare det siste kallet skriver saken, så et
   * eldre svar som kommer sist, overskriver ikke et nyere; et eldre kall gir utfallet
   * til det siste (#695).
   */
  function last(etterLagring = false): Promise<boolean> {
    const nr = ++lastinger;
    gjeldende = hentOgSkriv(nr, etterLagring);
    return gjeldende;
  }

  /** Meldingen som står når ingen annen feil vises (#719, #816, #882). */
  const staaende = () => (ventende ? USIKKERT : utdatertAarsak);

  /**
   * Saken med EO-saken den bestrider noe i, som kjernen prøver et krav og en aksept mot (EO-U92).
   * Kan den ikke leses, lastes saken likevel, og `brev` sier det når brevet må prøves mot den.
   */
  async function medEndringsordren(
    hentet: LastetKjernesak,
    merking: Saksmerking
  ): Promise<LastetKjernesak> {
    try {
      const endringsordren = await lesEndringsordrenSakenBestrider(
        sakId,
        somJournal(sakId, hentet.journal),
        lesSak
      );
      return { ...hentet, merking: { ...merking, endringsordren } };
    } catch (e) {
      console.error(e);
      return hentet;
    }
  }

  /**
   * `etterLagring` er lastingen etter et lagret brev. Feiler den, eller en senere lasting
   * mens saken er utdatert, er årsaken til at saken er utdatert den siste lastefeilen.
   */
  async function hentOgSkriv(nr: number, etterLagring: boolean): Promise<boolean> {
    try {
      const svaret = await hent(sakId, valg.prosjektId);
      const avsenderen = valg.part === undefined ? svaret.part : valg.part;
      const hentet =
        svaret.merking &&
        avsenderen === 'TE' &&
        bestridtEndringsordre(somJournal(sakId, svaret.journal))
          ? await medEndringsordren(svaret, svaret.merking)
          : svaret;
      if (nr !== lastinger) return gjeldende;
      sak = hentet;
      finnes = true;
      lasteutfall = null;
      utdatert = null;
      // Et usikkert utfall står til «Prøv igjen» har fått svar (#816).
      feil = staaende();
      lagredeLastinger++;
      leveringsforsoek = 0;
      stoppLeveringen();
      foelgLeveringen();
      return true;
    } catch (e) {
      if (nr !== lastinger) return gjeldende;
      const status = e instanceof ApiError ? e.status : null;
      // En 404 etter at saken er lastet, er en lastefeil (#719).
      if (status === 404 && finnes !== true) finnes = false;
      if (status === 403 || (status === 404 && finnes === false)) {
        finnes = false;
        lasteutfall = 'utilgjengelig';
        sak = null;
      } else if (status === 400 || status === 422) lasteutfall = 'ugyldig';
      else lasteutfall = status === 0 ? 'nettverk' : 'server';
      const aarsak = meldingFra(e, 'Saken kunne ikke hentes.');
      hindring = teamhindring(e);
      lastefeil = aarsak;
      // Kommer lastefeilen etter fristen, er det alt ført hva som mangler.
      if (etterLagring) utdatert = { ...utdatert, fordi: IKKE_LASTET, aarsak };
      else if (utdatert) utdatert = { ...utdatert, aarsak };
      feil = utdatertAarsak ?? aarsak;
      return false;
    }
  }

  /**
   * Brevet for kommandoen mot saken slik den er lastet: den låste teksten eller
   * avvisningen. En programfeil i kjernen blir en melding, så visningen ikke velter.
   * `null` før saken er lastet og uten side. `sendes` som i `brevFor`.
   */
  function brev(
    kommando: Record<string, unknown>,
    vedlegg?: Vedleggsoppslag,
    sendes = false
  ): Brev | Programfeil | null {
    if (!sak?.merking || !part) return null;
    try {
      return brevFor(kommando, sakId, part, sak.merking, journal, kjerne, vedlegg, sendes);
    } catch (e) {
      if (e instanceof SakErIkkeLest)
        return {
          programfeil: e.hva === 'endringsordren' ? ENDRINGSORDREN_IKKE_LEST : SAKEN_IKKE_LEST,
        };
      console.error(e);
      return { programfeil: PROGRAMFEIL };
    }
  }

  /** Brevet i en pakke til godkjenning, som `brev` (`brevTilGodkjenning`). */
  function tilGodkjenning(
    kommando: Record<string, unknown>,
    underskriften: Parameters<typeof brevTilGodkjenning>[5]
  ): Brev | Programfeil | null {
    if (!sak?.merking || part !== 'BH') return null;
    try {
      return brevTilGodkjenning(kommando, sakId, sak.merking, journal, kjerne, underskriften);
    } catch (e) {
      console.error(e);
      return { programfeil: PROGRAMFEIL };
    }
  }

  /** Som `gaarTilGodkjenning`. En programfeil kastes, så svaret aldri sendes utenom godkjenningen. */
  const maaGodkjennes = (kommando: Record<string, unknown>, vedlegg?: Vedleggsoppslag): boolean =>
    !!sak?.merking &&
    !!part &&
    gaarTilGodkjenning(kommando, sakId, part, sak.merking, journal, kjerne, vedlegg);

  /**
   * Spørsmålene og vilkårene i et svar BH ennå fyller ut, regnet av kjernen (#1400,
   * M-2 i BF-08 for forholdet og M-8 i BF-20 for fristen).
   * `spor` gir typen for skjemaet, og et utkast i et annet spor kaster.
   */
  function svarskjema(utkast: Svarutkast, spor: 'forhold'): Forholdsskjema | null;
  function svarskjema(utkast: Svarutkast, spor: 'frist'): Fristskjema | null;
  function svarskjema(utkast: Svarutkast, spor: 'forhold' | 'frist') {
    if (!utledning) return null;
    if (utkast.spor !== spor) throw new Error(`Utkastet gjelder ${utkast.spor}, ikke ${spor}`);
    try {
      return skjemaForUtkastet(utkast, utledning, kjerne.regler);
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  /**
   * Spørsmålene i svaret på et varsel som står alene, lest av kjernen med de samme kontrollene
   * som sendingen (#2821). `null` før saken er lastet og ved en programfeil i kjernen.
   */
  function varselskjema(
    utkast: Svarutkast,
    varselet: { id: string; hjemmel: SvarbarVarselhjemmel }
  ): Varselskjema | null {
    if (!utledning) return null;
    try {
      return spoersmaalIVarselsvaret(utkast, varselet, utledning);
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  /** VS-U83, #2821: `kunnskapsdatoEtterBrevet` i kjernen. */
  function kunnskapsdatoEtterBrevet(k: Kommando, brevetsDato: string): boolean {
    try {
      return kunnskapsdatoEtterBrevetIKjernen(k, brevetsDato) !== null;
    } catch (e) {
      console.error(e);
      return false;
    }
  }

  /**
   * Saken med raden kommandoen ville gitt, som `utledetMed`. `null` før saken er lastet,
   * uten side, når kjernen avviser kommandoen og ved en programfeil i kjernen.
   */
  function forhaandsvist(kommando: Record<string, unknown>, vedlegg?: Vedleggsoppslag) {
    if (!sak?.merking || !part) return null;
    try {
      return utledetMed(kommando, sakId, part, sak.merking, journal, kjerne, vedlegg);
    } catch (e) {
      if (!(e instanceof SakErIkkeLest)) console.error(e);
      return null;
    }
  }

  /**
   * Akseptfristen i svaret aksepten i `kommando` godtar, når aksepten ville blitt registrert etter
   * den (HF-U23 punkt 7). Dagen er den brevkontrollen lager teksten med (U-4 og U-5 i BF-46).
   * Ellers `null`.
   */
  function akseptfristenAkseptenOversitter(kommando: Record<string, unknown>, spor: Spor) {
    const etter = forhaandsvisning(kommando);
    return etter ? akseptEtterFristen(etter.utledning, etter.visning, spor) : null;
  }

  /** Saken og visningen med raden kommandoen ville gitt, eller `null` som `forhaandsvist`. */
  function forhaandsvisning(kommando: Record<string, unknown>) {
    const utledning = forhaandsvist(kommando);
    return utledning
      ? { utledning, visning: visning(utledning, kjerne.regler, sak?.leveringsoppdrag) }
      : null;
  }

  /**
   * Sender kommandoen med brevet. `true` når serveren lagret den; `utdatert`
   * sier om saken ikke kunne lastes på nytt etterpå. Med `sett` sendes brevet
   * avsenderen har kontrollert (MM-U58, LV-U2). Uten `sett` sendes ingenting kjernen avviser (#695). Er det samme
   * kommandoen mot samme versjon som en ventende, er det samme brukerhandling, og den
   * sendes med samme ID. `vedlegg` er vedleggene et registrert brev viser til, som
   * kjernen trenger for å godta det uten tekst (MM-U17 (opphevet av MM-U50)).
   */
  async function sendMedBrev(
    kommando: Record<string, unknown>,
    sett?: ForhaandsvistBrev,
    vedlegg?: Vedleggsoppslag
  ): Promise<boolean> {
    if (sender) {
      feil = 'Et brev sendes allerede. Vent til det er ferdig.';
      return false;
    }
    sendeavvisning = null;
    if (!sak) {
      feil = 'Saken er ikke lastet. Last den på nytt og prøv igjen.';
      return false;
    }
    let brevet = sett;
    if (!sett) {
      if (!part) {
        feil = 'Du har ingen kontraktsside i saken og kan ikke sende brev i den.';
        return false;
      }
      const vurdert = brev(kommando, vedlegg)!;
      if (!('avsnitt' in vurdert)) {
        feil = brevhindring(vurdert);
        return false;
      }
      if (harTekst(vurdert)) brevet = brevfeltene(vurdert);
    }
    // Kommandoen kan komme fra tilstanden i et skjema; det som sendes, er verdiene, ikke proxyene.
    const ren = $state.snapshot(kommando) as Record<string, unknown>;
    const innhold = { ...ren, ...brevet };
    const igjen =
      ventende?.versjon === sak.versjon &&
      JSON.stringify(ventende.kommando) === JSON.stringify(innhold);
    return sendBrev(
      igjen && ventende
        ? ventende
        : { kommandoId: nyKommandoId(), versjon: sak.versjon, kommando: innhold }
    );
  }

  /** Sender den ventende kommandoen uendret, med samme ID. `false` uten ventende kommando. */
  async function provIgjen(): Promise<boolean> {
    return ventende && !sender ? sendBrev(ventende) : false;
  }

  /**
   * Om kommandoen er lagret, eller `null` når det ikke er kjent. Saken må ha en nyere versjon enn
   * kommandoen. Da skriver ikke serveren den: den svarer med kvitteringen, eller at saken er endret.
   */
  async function erSendt(f: Ventende): Promise<boolean | null> {
    if (!sak || sak.versjon <= f.versjon) return null;
    try {
      await sendefrist()(send(sakId, f.versjon, f.kommandoId, f.kommando, valg.prosjektId));
    } catch (e) {
      if (kanVaereLagret(e, true)) return null;
      avklart(f);
      return false;
    }
    avklart(f);
    return true;
  }
  function avklart(f: Ventende) {
    if (ventende?.kommandoId !== f.kommandoId) return;
    ventende = null;
    feil = staaende();
  }

  async function sendBrev(forsoek: Ventende): Promise<boolean> {
    forsoeket = forsoek;
    sender = true;
    sistSendteHendelse = null;
    feil = null;
    sendeavvisning = null;
    const innenFristen = sendefrist();
    const lastInnenFristen = (etterLagring: boolean) =>
      innenFristen(last(etterLagring)).catch(() => false);
    try {
      const utfall = await sendForsoek(
        forsoek,
        (f) => innenFristen(send(sakId, f.versjon, f.kommandoId, f.kommando, valg.prosjektId)),
        ventende?.kommandoId === forsoek.kommandoId
      );
      if (utfall.lagret) {
        ventende = null;
        sistSendteHendelse = utfall.svar.event_id;
        // Et nyere kall som feilet, gir utfallet uten å vite om lagringen.
        if (!(await lastInnenFristen(true))) {
          const medBrevtekst = BREVFELTENE.some((felt) => felt in forsoek.kommando);
          const mangler = medBrevtekst ? 'sendt' : 'lagtTil';
          utdatert = { fordi: IKKE_LASTET, aarsak: lastefeil, mangler };
          feil = utdatertAarsak;
        }
        return true;
      }
      ventende = utfall.ventende;
      if (utdatert?.mangler) utdatert = { ...utdatert, mangler: 'tidligere' };
      const e = utfall.feil;
      const hva = ventende ? USIKKERT : IKKE_SENDT;
      const aarsak = ventende ? null : meldingFra(e, null);
      // Saken er endret siden den ble lastet, eller en annen sak har fått nummeret i teksten
      // (LV-U46). Den lastes på nytt med nummeret, og meldingen skal stå etterpå.
      const lastet = maaLastesPaaNytt(e) ? await lastInnenFristen(false) : true;
      // Saken som vises, er den serveren avviste sendingen mot (#877 p15).
      if (!lastet && !utdatert) utdatert = { fordi: KAN_VAERE_UTDATERT, aarsak: lastefeil };
      // Lastefeilen alene: meldingen om et tidligere lagret brev står etter Avbryt.
      feil = melding(melding(hva, aarsak), lastet ? null : lastefeil);
      // Settes etter lastingen, så `fjernFeil` mens den pågår ikke fjerner den.
      sendeavvisning = sendeavvisningFra(e);
      return false;
    } finally {
      sender = false;
    }
  }

  /**
   * Fjerner feilen når brukeren avbryter (#719). Meldingen om et usikkert utfall står til
   * «Prøv igjen» har fått svar, for kommandoen kan være lagret. Ellers står årsaken til at
   * saken er utdatert.
   */
  function fjernFeil() {
    sendeavvisning = null;
    feil = staaende();
  }

  return {
    sakId,
    hentPdf: valg.hent ? undefined : (id: string) => hentBrevPdf(sakId, id, valg.prosjektId),
    get part() {
      return part;
    },
    /**
     * Saken slik den sist ble hentet. Mens en effekt leser den og et brev venter på leveringen
     * til Catenda, hentes leveringen på nytt etter `LEVERINGSPAUSENE_MS` (#2856).
     */
    get sak() {
      lesSaken();
      return sak;
    },
    /**
     * Fristtabellen for prosjektet, som kravet om fristforlengelse velger fra (KA-U79), eller
     * `null` når den ikke kunne hentes.
     */
    get kontraktsfrister(): readonly Registrertfrist[] | null {
      return sak?.merking?.kontraktsfrister ?? null;
    },
    /**
     * Datoen og dagmulkten for fristene i tabellen, med gjeldende frist uten dagene i denne saken
     * regnet av kjernen (`datoenEtterForlengelsene`, KA-U77, HF-U5, MM-U2). Tom når merkingen ikke
     * har dem.
     */
    get fristdatoer(): readonly GjeldendeFristdato[] {
      const ikkeForstaatt = sak?.merking?.sakerIkkeForstaatt ?? [];
      return (sak?.merking?.fristdatoer ?? []).map((d) => ({
        ...d,
        sakId,
        utenNyFrist: d.sakerUtenNyFrist?.includes(sakId) ?? false,
        forlengelserIAndreSaker: (d.forlengelser ?? []).filter((f) => f.sakId !== sakId),
        utenforDatoenIAndreSaker: (d.utenforDatoen ?? []).filter((f) => f.sakId !== sakId),
        gjeldende: datoenEtterForlengelsene(
          d.dato,
          d.fristId,
          (d.forlengelser ?? []).map((f) => ({ ...f, fristId: d.fristId })),
          ikkeForstaatt,
          sakId
        ),
      }));
    },
    get versjon() {
      return utledning?.versjon ?? null;
    },
    get journal() {
      return journal;
    },
    get utledning() {
      return utledning;
    },
    get visning() {
      return vist;
    },
    get kontraktAktiv() {
      return kontraktAktiv;
    },
    get handlinger() {
      return noeklene;
    },
    /** Handlingene med sporet og det hver gjelder, så visningen ikke deler nøkkelen (#1703). */
    get tilbudte() {
      return tilbudt;
    },
    /** Regelversjonen brevet forhåndsvises med, som aksepten bærer (KA-U10, MM-U50). */
    get regelversjon() {
      return kjerne.regler.versjon;
    },
    /** Regelsettet kjernen regner BHs svar med før brevet (#1301). */
    get regler() {
      return kjerne.regler;
    },
    get saksbilde() {
      return bilde;
    },
    vederlagsutkastet(utkast: Svarutkast) {
      if (!utledning) return null;
      try {
        return vederlagsutkastet(utkast, utledning, kjerne.regler);
      } catch (e) {
        console.error(e);
        return null;
      }
    },
    skjemaForUtkastet: svarskjema,
    varselskjema,
    kunnskapsdatoEtterBrevet,
    get lasteutfall() {
      return lasteutfall;
    },
    /** Forklaringen når lista over teamene hindret den siste lastingen (DL-U21). */
    get teamhindring() {
      return hindring;
    },
    /**
     * `false` når saken ikke er en TS-sak i prosjektet: serveren svarte 404. `null`
     * før svaret, og når serveren svarte med en annen feil.
     */
    get finnes() {
      return finnes;
    },
    get feil() {
      return feil;
    },
    get usikkertUtfall() {
      return ventende !== null;
    },
    /** Den ventende kommandoen er `kommando`, uten feltene fra brevet som ble sendt. */
    venterPaa(kommando: Record<string, unknown>) {
      const utenBrev = (k: Record<string, unknown>) =>
        JSON.stringify(
          Object.fromEntries(Object.entries(k).filter(([felt]) => !BREVFELTENE.includes(felt)))
        );
      return !!ventende && utenBrev(ventende.kommando) === utenBrev($state.snapshot(kommando));
    },
    get sendeavvisning() {
      return sendeavvisning;
    },
    get sistSendteHendelse() {
      return sistSendteHendelse;
    },
    get sender() {
      return sender;
    },
    /** Kommandoen med usikkert utfall, som «Prøv igjen» sender på nytt, eller `null`. */
    get ventende() {
      return ventende;
    },
    /** Den siste kommandoen som er sendt, også mens den sendes. */
    get forsoeket() {
      return forsoeket;
    },
    erSendt,
    /**
     * Saken som vises, er utdatert: den kunne ikke lastes på nytt etter et lagret brev, eller
     * etter en sending serveren avviste mot saken slik den er lastet.
     */
    get utdatert() {
      return utdatertAarsak !== null;
    },
    get manglerBrev() {
      return utdatert?.mangler ?? null;
    },
    get lesteBrev() {
      return lesteBrev;
    },
    merkBrevLest,
    last: () => last(),
    brev,
    tilGodkjenning,
    maaGodkjennes,
    forhaandsvist,
    forhaandsvisning,
    akseptfristenAkseptenOversitter,
    send: sendMedBrev,
    /** Laster opp filen til mellomlageret i saken, i prosjektet fra ruta (#743). */
    lastOppVedlegg: (fil: File) =>
      (valg.lastOppVedlegg ?? lastOppKjernevedlegg)(sakId, fil, valg.prosjektId),
    /** Sletter et ubundet vedlegg fra mellomlageret i saken. Serveren avviser et bundet. */
    slettVedlegg: (vedleggId: string) =>
      (valg.slettVedlegg ?? slettKjernevedlegg)(sakId, vedleggId, valg.prosjektId),
    provIgjen,
    fjernFeil,
  };
}

export type Kjernesakkontekst = ReturnType<typeof lagKjernesak>;

const NOEKKEL = Symbol('kjernesak');

export const settKjernesak = (kontekst: Kjernesakkontekst) => setContext(NOEKKEL, kontekst);

export function hentKjernesakkontekst(): Kjernesakkontekst {
  const kontekst = getContext<Kjernesakkontekst | undefined>(NOEKKEL);
  if (!kontekst) throw new Error('Sakskonteksten for TS-saken er ikke satt.');
  return kontekst;
}
