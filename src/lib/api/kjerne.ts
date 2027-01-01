/**
 * Klienten mot TS-serveren for KOE-sakene (B-17, B-18). Serveren står bak samme
 * vert under `/api/kjerne/`, med samme sesjon og CSRF-token som resten av appen.
 */

import { ApiError, apiFetch, hentFil, prosjekthode } from '#lib/api/client.ts';
import type { ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import type { Saksmerking } from '#lib/kjernesak/brevtekst.ts';
import type {
  Brevhode,
  Journalrad,
  Korrespondansetype,
  Sendemaate,
  Part,
  Sakskode,
  Vedlegg,
} from '#kjerne/typer.ts';
import type { Fristtabellsvar } from '#kjerne/spor/frist/visning.ts';
import type { Saksavslutning, Visning } from '#kjerne/utledning/visning.ts';

/** Navnet er slått opp ved visning; uten treff er det `aktor_id` (#820). */
export type Journallinje = Pick<
  Journalrad,
  'event_id' | 'versjon' | 'event_type' | 'tidsstempel' | 'aktor_rolle' | 'format' | 'data'
> & { aktor_navn?: string };

export interface Leveringsoppdrag {
  id: string;
  event_id: string;
  dokumentnoekkel: string;
  filnavn: string | null;
  innhold_sha256: string;
  opprettet: string;
  /** Tidspunktet dokumentreferansen på topicen ble kvittert, eller `null` (#764). */
  levert: string | null;
  /** Vedleggene i brevet, i brevets rekkefølge, hvert med sin `levert` (#2028). */
  vedlegg: { vedlegg_id: string; levert: string | null }[];
  /** Leveringsjobben er parkert og prøves ikke igjen før driften starter den på nytt (#1046). */
  stanset: boolean;
}

/** En knyttet sak slik den er når saken leses. */
export interface KnyttetSak {
  sak_id: string;
  sakskode: Sakskode | null;
  sakstittel: string | null;
  /** Er den usann, sier ikke `avslutning: null` at saken er åpen. */
  forstaatt: boolean;
  avslutning: Saksavslutning | null;
}

export interface Kjernesak {
  versjon: number;
  /** Leserens kontraktsside etter Catenda-teamet, `null` uten side (#705). */
  part: Part | null;
  /** Usann når kontrakten er inaktiv: da kan partene lese, og bare sende innlegg (DL-U17 punkt 10). */
  kontrakt_aktiv: boolean;
  sakskode: Sakskode | null;
  kontraktsforkortelse: string | null;
  brevhode: Brevhode | null;
  /** Tidspunktet i basen i UTC, som brevkontrollen lager teksten med (U-5 i BF-46). */
  klokka_i_basen: string;
  kan_foreslaa_sakskode: boolean;
  visning: Visning;
  journal: Journallinje[];
  leveringsoppdrag: Leveringsoppdrag[];
  leste_brev?: string[];
  /** Saken denne ble opprettet fra (GR-U40 punkt 9). */
  opprettet_fra?: KnyttetSak | null;
  /** Sakene som er opprettet fra denne, i rekkefølgen de ble opprettet. */
  nye_saker?: KnyttetSak[];
  /**
   * Lenken til saken i Catenda, eller `null` når driften ikke har satt `CATENDA_NETTADRESSE`,
   * saken ennå ikke har en topic i Catenda, eller oppslaget feilet (#1985).
   */
  catenda_lenke: string | null;
}

const SAKER = '/api/kjerne/saker';

/**
 * Kommando-ID-en for én brukerhandling. Serveren gir kvitteringen når samme ID kommer
 * igjen med samme innhold, så et nytt forsøk på samme handling sender samme ID (#418).
 */
export const nyKommandoId = () => crypto.randomUUID();

/**
 * Svaret kom ikke fram, serveren svarte `UTFALL_USIKKERT`, eller det kom en serverfeil
 * (5xx) uten kode, som fra en proxy. Kommandoen kan være lagret, så et nytt forsøk
 * sender samme kommando med samme ID (#418), og serveren gir kvitteringen. Serveren
 * avgjør: en annen kode er sikker, og feilen vises (oppdragsgiver 19.10, #816).
 */
export const erUsikkertUtfall = (e: unknown) => {
  if (!(e instanceof ApiError)) return false;
  const kode = (e.data as { error?: unknown } | undefined)?.error;
  return (
    e.status === 0 || kode === 'UTFALL_USIKKERT' || (e.status >= 500 && typeof kode !== 'string')
  );
};

const sti = (sakId: string) => `${SAKER}/${encodeURIComponent(sakId)}`;

export const hentBrevPdf = (sakId: string, brevId: string, prosjektId: string): Promise<Blob> =>
  hentFil(
    `${sti(sakId)}/brev/${encodeURIComponent(brevId)}`,
    prosjektId,
    'application/pdf',
    'Kunne ikke hente brevet som PDF.'
  );

export const hentKjernesak = (sakId: string, prosjektId: string) =>
  apiFetch<Kjernesak>(sti(sakId), { headers: prosjekthode(prosjektId) });

/** Svaret fra leseinngangene for sakens kode (LV-U46). */
interface Sakskodesvar {
  kode: 'koe' | 'eo';
  loepenummer: number;
  tildelt: boolean;
  kontraktsforkortelse: string | null;
  brevhode: Brevhode | null;
  klokka_i_basen: string;
}

const somMerking = ({
  kode,
  loepenummer,
  kontraktsforkortelse,
  brevhode,
  klokka_i_basen,
}: Sakskodesvar): Saksmerking => ({
  sakskode: { kode, loepenummer },
  kontraktsforkortelse,
  brevhode: brevhode ?? undefined,
  klokka: { iBasen: klokka_i_basen, iNettleserenVedLastingen: Date.now() },
});

/**
 * Koden sakens første brev vil få og kontraktsforkortelsen (LV-U46, LV-U44).
 * Inngangen krever skrivetilgang.
 */
const hentForeslaattMerking = (sakId: string, prosjektId: string) =>
  apiFetch<Sakskodesvar>(`${sti(sakId)}/sakskode`, {
    headers: prosjekthode(prosjektId),
  }).then(somMerking);

async function medFristtabell(merking: Saksmerking, prosjektId: string): Promise<Saksmerking> {
  const tabell = await kontraktsfristerI(prosjektId);
  return {
    ...merking,
    ...(tabell
      ? {
          kontraktsfrister: tabell.frister.map(({ frist_id, nummer, navn }) => ({
            fristId: frist_id,
            nummer,
            navn,
          })),
          fristdatoer: tabell.frister.map((f) => ({
            fristId: f.frist_id,
            dato: f.dato,
            dagmulktbelagt: f.dagmulktbelagt,
            sakerUtenNyFrist: f.saker_uten_ny_frist,
            forlengelser: f.forlengelser.map(
              ({ sak_id, sakskode, dager, erstattes_av, bestridt_av }) => ({
                sakId: sak_id,
                sakskode,
                dager,
                erstattesAv: erstattes_av,
                bestridtAv: bestridt_av,
              })
            ),
            utenforDatoen: f.ikke_tatt_med.map(({ sak_id, sakskode, dager, grunnlag }) => ({
              sakId: sak_id,
              sakskode,
              dager,
              grunnlag,
            })),
          })),
          sakerIkkeForstaatt: tabell.saker_ikke_forstaatt.map((s) => s.sak_id),
        }
      : {}),
  };
}

/**
 * Fristtabellen for prosjektet, som kravet om fristforlengelse viser til (KA-U79, GFK-U25), med
 * forlengelsene i sakene og sakene kjernen ikke forstår (KA-U77, MM-U2). Den hentes ved hver lasting,
 * så forhåndsvisningen bruker tabellen serveren lager teksten med. Feiler hentingen, er den `null`,
 * og saken lastes likevel.
 */
const kontraktsfristerI = (prosjektId: string): Promise<Fristtabellsvar | null> =>
  apiFetch<Fristtabellsvar>(`/api/projects/${encodeURIComponent(prosjektId)}/kontraktsfrister`, {
    headers: prosjekthode(prosjektId),
  }).catch(() => null);

/**
 * Merkingen for en ny sak: det neste nummeret for koden, KOE for TE og EO for BH (LV-U46), med
 * fristtabellen, så forhåndsvisningen kjenner fristene en post om fristen viser til (EO-U49
 * punkt 21).
 */
export const hentSaksmerkingForNySak = (prosjektId: string) =>
  apiFetch<Sakskodesvar>('/api/kjerne/sakskode', { headers: prosjekthode(prosjektId) })
    .then(somMerking)
    .then((merking) => medFristtabell(merking, prosjektId));

export const registrerLestBrev = (sakId: string, brevId: string, prosjektId: string) =>
  apiFetch<{ success: true }>(`${sti(sakId)}/brev/${encodeURIComponent(brevId)}/lest`, {
    method: 'POST',
    headers: prosjekthode(prosjektId),
    body: JSON.stringify({}),
  });

/**
 * Saken med merkingen brevteksten lages med. `null` når saken ikke har fått kode, og leseren
 * ikke kan få et forslag til koden.
 */
export interface LastetKjernesak extends Omit<
  Kjernesak,
  'brevhode' | 'klokka_i_basen' | 'kontrakt_aktiv'
> {
  merking: Saksmerking | null;
  /** Serveren sier det alltid. Demosakene har ingen kontrakt og står som aktive. */
  kontrakt_aktiv?: boolean;
}

/**
 * Saken, med den tildelte koden fra sakens leseinngang. Før første brev hentes forslaget til
 * koden bare når serveren sier at leseren kan få det (`kan_foreslaa_sakskode`).
 */
export async function hentKjernesakMedMerking(
  sakId: string,
  prosjektId: string
): Promise<LastetKjernesak> {
  const { brevhode, klokka_i_basen, ...sak } = await hentKjernesak(sakId, prosjektId);
  if (sak.sakskode) {
    const merking = await medFristtabell(
      {
        sakskode: sak.sakskode,
        kontraktsforkortelse: sak.kontraktsforkortelse,
        brevhode: brevhode ?? undefined,
        klokka: { iBasen: klokka_i_basen, iNettleserenVedLastingen: Date.now() },
      },
      prosjektId
    );
    return { ...sak, merking };
  }
  if (!sak.kan_foreslaa_sakskode) return { ...sak, merking: null };
  try {
    const merking = await hentForeslaattMerking(sakId, prosjektId);
    return { ...sak, merking: await medFristtabell(merking, prosjektId) };
  } catch (e) {
    // Saken er lest. En 403 eller 404 fra merkingen sier ikke at saken mangler (review av #2202).
    if (e instanceof ApiError && (e.status === 403 || e.status === 404))
      throw new ApiError(502, e.message, e.data);
    throw e;
  }
}

/** Oppretter saken i prosjektet. Serveren lager saks-ID-en og stempler aktøren og tidspunktet. */
export const opprettSak = (kommandoId: string, kommando: unknown, prosjektId: string) =>
  apiFetch<{ sak_id: string; versjon: number }>(SAKER, {
    method: 'POST',
    headers: prosjekthode(prosjektId),
    body: JSON.stringify({ kommando_id: kommandoId, kommando }),
  });

/** Det skjemaet for ny sak sender (`NySak` i `src/lib/components/varden/nysak.ts`, #1492). */
export type NySakTilServeren = {
  sakId: string;
  opprettelse: { sakstittel: string };
  paaberopelse: {
    type: 'krav';
    spor: 'forhold';
    innhold: Record<string, unknown>;
    utdypning?: string;
    /** Vedleggene lastet opp med `lastOppVedleggForNySak` (#1037). */
    dokumentasjon?: string[];
  };
  /**
   * Varselet etter punkt 32.2 TE alt har gitt, med datoen og dokumentet (VS-U146 punkt 10). Dokumentet
   * står også i `paaberopelse.dokumentasjon`; ellers avviser serveren kallet (svar 2 i #1487).
   */
  varsel?: {
    sendt: string;
    korrespondansetype: Korrespondansetype;
    sendemaate?: Sendemaate;
    beskrivelse: string;
    dokumentasjon: string[];
  };
  /** Saken den nye kommer fra (GR-U40 punkt 9). */
  fraSak?: string;
} & ({ brev: ForhaandsvistBrev } | { tekst: string[] });

/**
 * Grensen `SendNySak` for saksruta: saken og den første påberopelsen i én handling
 * (KT-U11, #1487). Saks-ID-en er klientens, fordi brevteksten har saksnummeret (LV-U4),
 * og tittelen sendes én gang (LV-U43). Kommando-ID-en gjelder handlingen, så et nytt
 * forsøk etter et usikkert utfall sender samme ID og får saken fra kvitteringen (#418).
 */
export const sendNySak =
  (prosjektId: string, kommandoId: string = nyKommandoId()) =>
  (nySak: NySakTilServeren): Promise<{ sakId: string }> =>
    apiFetch<{ sak_id: string; event_id: string; versjon: number }>(SAKER, {
      method: 'POST',
      headers: prosjekthode(prosjektId),
      body: JSON.stringify(nySakKropp(nySak, kommandoId)),
    }).then((s) => ({ sakId: s.sak_id }));

/** Kroppen `sendNySak` sender. Demoruta prøver den samme kroppen (#1526 punkt 3). */
export const nySakKropp = (nySak: NySakTilServeren, kommandoId: string) => ({
  kommando_id: kommandoId,
  ny_sak_id: nySak.sakId,
  tittel: nySak.opprettelse.sakstittel,
  paaberopelse: nySak.paaberopelse,
  // Et eldre forsøk med usikkert utfall må beholde kroppen for å få kvitteringen (#418).
  ...('brev' in nySak ? nySak.brev : { brevtekst: nySak.tekst }),
  ...(nySak.varsel ? { varsel: nySak.varsel } : {}),
  ...(nySak.fraSak ? { opprettet_fra_sak: nySak.fraSak } : {}),
});

/**
 * Byggherren utsteder endringsordren i en ny EO-sak (`POST /api/kjerne/endringsordrer`, #2999).
 * `kommando` er kjernens `utstede_endringsordre` med brevet byggherren så (MM-U58), og
 * `versjoner` versjonen skjemaet leste av hver KOE-sak, så en sak endret etterpå avvises (EO-U25).
 */
export const utstedEndringsordre =
  (prosjektId: string, kommandoId: string) =>
  (eo: {
    sakId: string;
    kommando: object;
    versjoner: readonly { sak_id: string; versjon: number }[];
  }): Promise<{ sakId: string }> =>
    apiFetch<{ sak_id: string; event_id: string }>('/api/kjerne/endringsordrer', {
      method: 'POST',
      headers: prosjekthode(prosjektId),
      body: JSON.stringify({
        kommando_id: kommandoId,
        ny_sak_id: eo.sakId,
        kommando: eo.kommando,
        versjoner: eo.versjoner,
      }),
    }).then((s) => ({ sakId: s.sak_id }));

/** Kommandoen sendes med versjonen skjemaet så. Aktøren og tidspunktet settes av serveren. */
export const sendKommando = (
  sakId: string,
  expectedVersion: number,
  kommandoId: string,
  kommando: unknown,
  prosjektId: string
) =>
  apiFetch<{ event_id: string; versjon: number }>(`${sti(sakId)}/kommandoer`, {
    method: 'POST',
    headers: prosjekthode(prosjektId),
    body: JSON.stringify({
      expected_version: expectedVersion,
      kommando_id: kommandoId,
      kommando,
    }),
  });

/** Vedlegget i mellomlageret, ubundet til det sendes med et brev (LV-U14). */
export type Kjernevedlegg = Vedlegg & { stoerrelse: number };

/**
 * Laster opp filen til mellomlageret i saken. Kroppen er filen, og filnavnet står i
 * hodet `X-Filnavn`. Serveren renser navnet og avviser en tom fil og en fil over 15 MB.
 */
export const lastOppKjernevedlegg = (sakId: string, fil: File, prosjektId: string) =>
  apiFetch<{ vedlegg: Kjernevedlegg }>(`${sti(sakId)}/vedlegg`, {
    method: 'POST',
    headers: {
      ...prosjekthode(prosjektId),
      'Content-Type': 'application/octet-stream',
      'X-Filnavn': encodeURIComponent(fil.name),
    },
    body: fil,
  }).then((s) => s.vedlegg);

/** Sletter et vedlegg teamet har lastet opp i saken, og som ingen hendelse har bundet. */
export const slettKjernevedlegg = (sakId: string, vedleggId: string, prosjektId: string) =>
  apiFetch<{ success: true }>(`${sti(sakId)}/vedlegg/${encodeURIComponent(vedleggId)}`, {
    method: 'DELETE',
    headers: prosjekthode(prosjektId),
  });

const VEDLEGG_FOR_NY_SAK = '/api/kjerne/vedlegg';

/**
 * Laster opp et vedlegg til en sak som ennå ikke finnes (#1037). Serveren flytter det inn
 * i saken når saken opprettes med en påberopelse som viser til det. Bare TE laster opp
 * (KT-U10).
 */
export const lastOppVedleggForNySak = (fil: File, prosjektId: string) =>
  apiFetch<{ vedlegg: Kjernevedlegg }>(VEDLEGG_FOR_NY_SAK, {
    method: 'POST',
    headers: {
      ...prosjekthode(prosjektId),
      'Content-Type': 'application/octet-stream',
      'X-Filnavn': encodeURIComponent(fil.name),
    },
    body: fil,
  }).then((s) => s.vedlegg);

/** Sletter et vedlegg teamet har lastet opp til en sak som ennå ikke finnes (#1037). */
export const slettVedleggForNySak = (vedleggId: string, prosjektId: string) =>
  apiFetch<{ success: true }>(`${VEDLEGG_FOR_NY_SAK}/${encodeURIComponent(vedleggId)}`, {
    method: 'DELETE',
    headers: prosjekthode(prosjektId),
  });
