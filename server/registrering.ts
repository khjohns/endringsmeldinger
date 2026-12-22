/**
 * Operasjonene driften bruker for å registrere en entreprisekontrakt og endre den, og
 * driftsskriptet som kaller dem (F-1, #820). Operasjonene tar ingen kommandolinjeflagg, så
 * driftsgrensesnittet kan bruke de samme kontrollene (BF-54 G-1): `registrerKontrakt`,
 * `registrerNyKontrakt`, `registrerWebhooker`, `kontrollerWebhooker`, `endreKontraktsteam`,
 * `rettProsjektnavn`, `rettKobling`, `settKontraktsparter`, `settKontraktssum`, `settDagmulktsatser`,
 * `settKontraktsfrist`, `rettKontraktsfrist` og `fjernKontraktsfrist`. De kjører prosedyrene i `koe_drift`, som
 * bare `koe_driftsrolle` kan kjøre. Tilgangen til dem kontrolleres av den som kaller.
 *
 * En operasjon som retter, får opplysningene slik de var da de ble lest (`lest`). Har en annen
 * endret dem siden, avviser basen med 52097 (G-12 i BF-54).
 *
 * Driftsskriptet er ingen inngang i appen:
 *
 *   KOE_DRIFT_TILKOBLING=… node server/registrering.ts registrer \
 *     --prosjekt oslobygg --navn "Oslobygg" --organisasjon org-1 \
 *     --catenda-prosjekt <uuid> --bibliotek <uuid> [--mappe <uuid>] \
 *     [--board <uuid> | --opprett-board "Endringsmeldinger"] \
 *     [--beskrivelse …] [--bh <team> … --te <team> … --en-totalentreprenoer]
 *   KOE_DRIFT_TILKOBLING=… node server/registrering.ts webhooker oslobygg
 *   KOE_DRIFT_TILKOBLING=… node server/registrering.ts prosjektnavn oslobygg --navn "Oslobygg"
 *   KOE_DRIFT_TILKOBLING=… node server/registrering.ts kontraktsteam oslobygg \
 *     [--bh … --te … --en-totalentreprenoer [--lest <utgave>]]
 *   KOE_DRIFT_TILKOBLING=… node server/registrering.ts kontraktsparter oslobygg \
 *     [--byggherre "…" --totalentreprenoer "…" --kontraktsforkortelse K201
 *       --samme-totalentreprenoer --kontraktsnavn "…" --websak-saksnummer "…"
 *       --bh-representant "…" --bh-representant-stilling "…"
 *       --te-representant "…" --te-representant-stilling "…"
 *       --bh-kopiliste '[{"navn":"…","organisasjon":"…"}]' --te-kopiliste '[]'
 *       --bh-opplysninger '{"organisasjonsnummer":"…","postadresse":{"adresse":"…",
 *         "postnummer":"…","poststed":"…"}}' --te-opplysninger '{}']
 *   KOE_DRIFT_TILKOBLING=… node server/registrering.ts kontraktsfrister oslobygg \
 *     [kontraktssum <kroner> | dagmulktsats <fristtype> | ny | rett <frist-id> | fjern <frist-id>] \
 *     [--standardsats | --promille 1 --minstebeloep 3000 | --beloep-per-dag <kroner> | --uten-sats] \
 *     [--nummer E.1.2 | --uten-nummer] [--frist "Overtakelse"] [--dato 2027-06-30] \
 *     [--fristtype overtakelsesfrist|delfrist] [--ikke-dagmulktbelagt | --dagmulktbelagt] \
 *     [--delens-verdi <kroner>]
 *
 * `--mappe` kan bare utelates når prosjektet alt har en mappe i det samme biblioteket (LV-U106).
 * `KOE_DRIFT_TILKOBLING` er tilkoblingsstrengen for en bruker med
 * `koe_driftsrolle`. Med `--bh` og `--te` kontrolleres teamene mot Catenda-
 * prosjektet med integrasjonens token (`catendaFraMiljoe`), som i Python, og med
 * `--board` boardet (#836). `--opprett-board` oppretter boardet i Catenda-prosjektet, og
 * begge setter opp typene og statusene i boardet (`BOARDETS_OPPSETT`, #3050).
 * Uten dem viser `kontraktsteam` teamene som står, og utgaven av listen. Når kontrakten har team,
 * oppgis utgaven med `--lest`, så en liste en annen har endret siden, ikke overskrives (G-12). Som i Python kan én `--bh` eller
 * `--te` ha flere team (`--bh a b`). Med `--en-totalentreprenoer` bekrefter drift at
 * alle TE-teamene hører til samme totalentreprenør, og uten den avvises teamene (DL-U14).
 * Biblioteket og mappen kontrolleres mot Catenda-prosjektet. `registrer` og `webhooker`
 * oppretter webhookene for `WEBHOOKHENDELSER` som mangler, til adressen fra `AUTH_FRONTEND_URL`
 * og `WEBHOOK_SECRET_PATH` (G-9 i BF-54). Adressen skrives aldri ut (INT-01).
 * `prosjektnavn` retter prosjektets navn i brevene.
 * `kontraktsparter` setter navnene på byggherren og totalentreprenøren og
 * kontraktsforkortelsen samlet ved skriving. Med `--samme-totalentreprenoer` bekrefter drift at et
 * nytt navn gjelder samme totalentreprenør, som kreves når kontrakten har saker (DL-U19).
 * Brevhodeflagg som utelates, lar verdien stå.
 * En tom streng fjerner en opplysning. En kopiliste erstattes i oppgitt rekkefølge, og
 * `[]` tømmer den. Opplysningene om en part erstattes: et felt som utelates, fjernes, og
 * `{}` fjerner alle. Feltene er `organisasjonsnummer`, `organisasjonsform`,
 * `forretningsadresse` og `postadresse` med `adresse`, `postnummer` og `poststed`, `epost`
 * og `telefon` (#2937). Uten flagg vises innstillingene (LV-U88).
 * `kontraktsfrister` viser kontraktssummen, satsene og fristtabellen med dagmulkten, setter
 * kontraktssummen og satsen for en type frist, registrerer en ny frist, retter det som oppgis for en frist og
 * lar resten stå, eller fjerner en frist så lenge prosjektet ikke har saker (GFK-U29).
 * `dagmulktsats` gjelder alle fristene av typen (U-12 i BF-54). Promillen er av kontraktssummen for
 * overtakelsesfrister og av `--delens-verdi` for delfrister; `--beloep-per-dag` er et avtalt fast
 * beløp. `--standardsats` er `STANDARDSATSER`, skrevet som vanlige verdier.
 * `--nummer` er kontraktens nummer på fristen, som brevet viser med navnet. Fristens ID
 * er skriptets og basens nøkkel og står ikke i brevet.
 */

import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { catendaId, uuidMedBindestreker } from './autorisasjon.ts';
import {
  CatendaAvvisning,
  catendaFraMiljoe,
  CatendaUtilgjengelig,
  TOPICTYPE,
  type Boardstatus,
  type Boardtype,
  type CatendaOAuth,
  type Webhookabonnement,
} from './catenda.ts';
import { feilnummer, opprettPool, sql, utenKontekst, type Pool } from './datalag.ts';
import { lesKontraktsoversikt, type Kontrakt } from './kontraktsoversikt.ts';
import { loggFeil } from './logg.ts';
import { medNyttForsoekVedVranglaas } from './vranglaas.ts';
import { webhookadresseFraMiljoe, WEBHOOKHENDELSER } from './webhook.ts';
import { erKalenderdato } from '../kjerne/format/skjema.ts';
import type { Part } from '../kjerne/typer.ts';
import { betegnelsen } from '../kjerne/spor/frist/format.ts';
import { kroner } from '../kjerne/frosset/tekst.ts';
import {
  fristtabell,
  FRISTTYPER,
  STANDARDSATSER,
  type Dagmulktsats,
  type Dagmulktsatser,
  type Fristtabell,
  type Fristtype,
  type Kontraktsfrist,
  type Radsett,
} from './kontraktsfrister.ts';

/**
 * Typene og statusene boardet skal ha, med navnene slik Catenda viser dem (arbeidsvalget 17.12
 * i #3050). En type får fargen når den opprettes. En type som finnes, beholder fargen sin. Registreringen setter dem opp og sletter de andre som ikke er i bruk. Det API-et ikke
 * rekker, står i oppskriften i `docs/catenda-board.md`.
 */
export const BOARDETS_OPPSETT: { typer: readonly Boardtype[]; statuser: readonly Boardstatus[] } = {
  typer: [{ navn: TOPICTYPE, farge: '#2563eb' }],
  statuser: [
    { navn: 'Åpen', type: 'open', farge: '#1f8a3b' },
    { navn: 'Lukket', type: 'closed', farge: '#8a8f98' },
  ],
};

/** Navnene på det drift får forhåndsvalgt i Catenda-prosjektet (U-10, U-11 og T-8 i BF-54). */
export const STANDARDVALG = {
  bibliotek: 'Dokumenter',
  mappe: 'Endringsmeldinger',
  board: 'Endringsmeldinger',
  bh: '@BYGGHERRE',
  te: '@TE-(PL og PGL)',
} as const;

/**
 * Setter opp typene og statusene i `BOARDETS_OPPSETT` og sletter de andre. En type eller status
 * Catenda nekter å slette fordi den er i bruk, står igjen og nevnes. Det som mangler,
 * opprettes før noe slettes, fordi boardet alltid må ha en type og en åpen status (#3050).
 */
export async function settOppBoard(
  oauth: CatendaOAuth,
  token: string,
  board: string
): Promise<string[]> {
  const { typer, statuser } = await oauth.boardetsTyperOgStatuser(board, token);
  const linjer: string[] = [];
  for (const type of BOARDETS_OPPSETT.typer.filter((t) => !typer.includes(t.navn))) {
    await oauth.opprettType(board, type, token);
    linjer.push(`Boardet har fått typen «${type.navn}».`);
  }
  for (const status of BOARDETS_OPPSETT.statuser) {
    const naa = statuser.find((s) => s.navn === status.navn);
    if (!naa) {
      await oauth.opprettStatus(board, status, token);
      linjer.push(`Boardet har fått statusen «${status.navn}».`);
    } else if (naa.type !== status.type || naa.farge?.toLowerCase() !== status.farge) {
      await oauth.endreStatus(board, status, token);
      linjer.push(`Statusen «${status.navn}» har fått typen og fargen i oppskriften.`);
    }
  }
  const utfall = (hva: string, slettet: boolean) =>
    slettet ? `${hva} er slettet.` : `${hva} er i bruk og står igjen.`;
  const skalHaTyper = BOARDETS_OPPSETT.typer.map((t) => t.navn);
  for (const type of typer.filter((t) => !skalHaTyper.includes(t)))
    linjer.push(utfall(`Typen «${type}»`, await oauth.slettType(board, type, token)));
  const skalHa = BOARDETS_OPPSETT.statuser.map((s) => s.navn);
  for (const { navn } of statuser.filter((s) => !skalHa.includes(s.navn)))
    linjer.push(utfall(`Statusen «${navn}»`, await oauth.slettStatus(board, navn, token)));
  return linjer;
}

export interface Kontraktsteam {
  team_id: string;
  contract_role: Part;
}

/** Teamene drift har valgt for partene, med bekreftelsen DL-U17 punkt 3 krever. */
export interface Teamvalg {
  bh: string[];
  te: string[];
  /** Drift bekrefter at alle TE-teamene hører til samme totalentreprenør. */
  enTotalentreprenoer: boolean;
}

/** Prosjektet kontrakten hører til (`koe.samleprosjekt`): et som finnes, eller et nytt. */
export type Samleprosjektvalg =
  | { id: string }
  | {
      navn: string;
      nummer: string | null;
      prosjekttype: string | null;
      adresse: string | null;
      websakSaksnummer: string | null;
    };

/** Koblingen til Catenda. `null` lar delen stå når Catenda-prosjektet og biblioteket er de samme. */
export interface Kobling {
  catendaProsjekt: string;
  bibliotek: string;
  mappe: string | null;
  /** ID-en til et board som finnes, eller navnet på et som skal opprettes. */
  board: { id: string } | { opprett: string } | null;
  team: Teamvalg | null;
}

/** Entreprisekontrakten og alt som registreres sammen med den. `null` lar delen være. */
export interface Registrering extends Kobling {
  /** ID-en til kontrakten (`koe.projects.id`). */
  prosjekt: string;
  navn: string;
  beskrivelse: string | null;
  organisasjon: string;
  samleprosjekt: Samleprosjektvalg | null;
  parter: Kontraktsparter | null;
  kontraktssum: number | null;
  satser: Dagmulktsatser | null;
  frister: NyFrist[];
}

export class Registreringsfeil extends Error {
  /** Nummeret på feilen fra prosedyren, når basen avviste. */
  get nummer(): number | undefined {
    return this.cause instanceof Registreringsfeil ? this.cause.nummer : feilnummer(this.cause);
  }
}

/** Registreringen kan fullføres med boardet `board`, som alt finnes i Catenda-prosjektet. */
export class BoardFinnes extends Registreringsfeil {
  readonly board: string;
  constructor(melding: string, board: string, options?: ErrorOptions) {
    super(melding, options);
    this.board = board;
  }
}

export function uuid(verdi: string, navn: string): string {
  const id = uuidMedBindestreker(verdi);
  if (!id) throw new Registreringsfeil(`${navn} er ikke en UUID: ${verdi}`);
  return id;
}

/**
 * Teamene fra `--bh` og `--te` i `catenda_id()`-formen. Begge sider må ha minst
 * ett team, og samme team kan ikke stå på begge sider, som i Python.
 */
export function kontraktsteamFra(bh: string[], te: string[]): Kontraktsteam[] {
  if (!bh.length || !te.length)
    throw new Registreringsfeil('Både --bh og --te må oppgis for å sette kontraktsteamene.');
  const team: Kontraktsteam[] = [];
  for (const [side, ider] of [
    ['BH', bh],
    ['TE', te],
  ] as const)
    for (const verdi of ider) {
      const id = catendaId(verdi);
      if (!id) throw new Registreringsfeil(`Team-ID-en er ikke en Catenda-ID: ${verdi}`);
      const fra = team.find((t) => t.team_id === id);
      if (fra && fra.contract_role !== side)
        throw new Registreringsfeil(`Teamet ${id} kan ikke stå på både BH og TE.`);
      if (!fra) team.push({ team_id: id, contract_role: side });
    }
  return team;
}

/** Teamene fra valget til drift. Uten bekreftelsen av én totalentreprenør avvises de (DL-U17 punkt 3). */
function bekreftedeTeam(valg: Teamvalg): Kontraktsteam[] {
  if (!valg.enTotalentreprenoer)
    throw new Registreringsfeil(
      'Det er ikke bekreftet at alle TE-teamene hører til samme totalentreprenør (DL-U17).'
    );
  return kontraktsteamFra(valg.bh, valg.te);
}

/** Teamene i Catenda-prosjektet, med navnet. Prosjektet og teamene er i `catenda_id()`-formen. */
export async function catendaTeam(
  oauth: CatendaOAuth,
  token: string,
  catendaProsjekt: string
): Promise<Map<string, string>> {
  const team = new Map<string, string>();
  for (const rad of await oauth.samling(`/v2/projects/${catendaProsjekt}/teams`, token)) {
    const bruker = rad.user as { id?: unknown; type?: unknown; name?: unknown } | undefined;
    const teamId = bruker?.type === 'team' ? catendaId(bruker.id) : null;
    if (teamId) team.set(teamId, typeof bruker?.name === 'string' ? bruker.name : '');
  }
  return team;
}

export interface Registrert {
  /** `false` når kontrakten var registrert fra før. */
  nytt: boolean;
  organisasjon_id: string;
  board: string | null;
}

export interface Registreringsutfall extends Registrert {
  /** Hvorfor webhookene ikke er registrert, eller `null` når de er det. Kontrakten er lagret. */
  webhookfeil: string | null;
}

const medKoblingen = (foresp: sql.Request, prosjekt: string, k: KlarKobling): sql.Request =>
  foresp
    .input('prosjekt', sql.NVarChar(4000), prosjekt)
    .input('catenda_prosjekt', sql.UniqueIdentifier, k.catendaProsjekt)
    .input('bibliotek', sql.UniqueIdentifier, k.bibliotek)
    .input('mappe', sql.UniqueIdentifier, k.mappe)
    .input('board', sql.UniqueIdentifier, k.board)
    .input('team', sql.NVarChar(sql.MAX), k.team && JSON.stringify(k.team));

/**
 * Kjører `koe_drift.registrer_kontrakt`, som lagrer alt i én transaksjon. Med
 * `bareKontroll` prøver basen hele registreringen og lagrer ingenting.
 */
async function lagreKontrakt(
  pool: Pool,
  r: Registrering,
  kobling: KlarKobling,
  bareKontroll: boolean
): Promise<Registrert> {
  const foresp = medKoblingen(utenKontekst(pool), r.prosjekt, kobling)
    .input('navn', sql.NVarChar(4000), r.navn)
    .input('beskrivelse', sql.NVarChar(sql.MAX), r.beskrivelse)
    .input('organisasjon', sql.NVarChar(4000), r.organisasjon)
    .input('kontraktssum', sql.Decimal(15, 2), r.kontraktssum)
    .input('frister', sql.NVarChar(sql.MAX), JSON.stringify(r.frister.map(fristfelt)))
    .input('dagmulktsatser', sql.NVarChar(sql.MAX), r.satser && satsliste(r.satser))
    .input('bare_kontroll', sql.Bit, bareKontroll);
  if (r.samleprosjekt && 'id' in r.samleprosjekt)
    foresp.input('samleprosjekt', sql.UniqueIdentifier, r.samleprosjekt.id);
  else if (r.samleprosjekt)
    foresp
      .input('samleprosjekt_navn', sql.NVarChar(4000), r.samleprosjekt.navn)
      .input('samleprosjekt_nummer', sql.NVarChar(4000), r.samleprosjekt.nummer)
      .input('samleprosjekt_prosjekttype', sql.NVarChar(4000), r.samleprosjekt.prosjekttype)
      .input('samleprosjekt_adresse', sql.NVarChar(4000), r.samleprosjekt.adresse)
      .input(
        'samleprosjekt_websak_saksnummer',
        sql.NVarChar(4000),
        r.samleprosjekt.websakSaksnummer
      );
  if (r.parter) medPartene(foresp, r.parter);
  const svar = await iDriften(() => foresp.execute<Registrert>('koe_drift.registrer_kontrakt'));
  return svar.recordset[0]!;
}

export interface Kontraktsparter {
  byggherre_navn: string;
  totalentreprenor_navn: string;
  /** K201 i merkingen `K201-KOE-17-03` (LV-U44). Bare A–Z og 0–9. */
  kontraktsforkortelse: string;
  kontraktsnavn: string | null;
  websak_saksnummer: string | null;
  byggherre_representant_navn: string | null;
  byggherre_representant_stilling: string | null;
  totalentreprenor_representant_navn: string | null;
  totalentreprenor_representant_stilling: string | null;
  bh_kopiliste: string | null;
  te_kopiliste: string | null;
  /** Opplysningene om parten som JSON, i formen `--bh-opplysninger` tar (#2937). */
  bh_opplysninger: string | null;
  te_opplysninger: string | null;
}

/** Navnene på partene, eller `null` når de ikke er satt. */
export async function lesKontraktsparter(
  pool: Pool,
  prosjekt: string
): Promise<Kontraktsparter | null> {
  const svar = await utenKontekst(pool)
    .input('prosjekt', sql.NVarChar(4000), prosjekt)
    .execute<Kontraktsparter>('koe_drift.kontraktsparter');
  return svar.recordset[0] ?? null;
}

function medPartene(foresp: sql.Request, parter: Kontraktsparter): sql.Request {
  return foresp
    .input('byggherre', sql.NVarChar(4000), parter.byggherre_navn)
    .input('totalentreprenor', sql.NVarChar(4000), parter.totalentreprenor_navn)
    .input('kontraktsforkortelse', sql.NVarChar(4000), parter.kontraktsforkortelse)
    .input('kontraktsnavn', sql.NVarChar(4000), parter.kontraktsnavn)
    .input('websak_saksnummer', sql.NVarChar(4000), parter.websak_saksnummer)
    .input('byggherre_representant_navn', sql.NVarChar(4000), parter.byggherre_representant_navn)
    .input(
      'byggherre_representant_stilling',
      sql.NVarChar(4000),
      parter.byggherre_representant_stilling
    )
    .input(
      'totalentreprenor_representant_navn',
      sql.NVarChar(4000),
      parter.totalentreprenor_representant_navn
    )
    .input(
      'totalentreprenor_representant_stilling',
      sql.NVarChar(4000),
      parter.totalentreprenor_representant_stilling
    )
    .input('bh_kopiliste', sql.NVarChar(sql.MAX), parter.bh_kopiliste)
    .input('te_kopiliste', sql.NVarChar(sql.MAX), parter.te_kopiliste)
    .input('bh_opplysninger', sql.NVarChar(sql.MAX), parter.bh_opplysninger)
    .input('te_opplysninger', sql.NVarChar(sql.MAX), parter.te_opplysninger);
}

/**
 * Registrerer partene, eller retter dem. `lest` er svaret fra `lesKontraktsparter`.
 * `sammeTotalentreprenoer` er bekreftelsen DL-U19 krever for et nytt navn når kontrakten har saker.
 */
export async function settKontraktsparter(
  pool: Pool,
  prosjekt: string,
  parter: Kontraktsparter,
  lest: Kontraktsparter | null,
  { sammeTotalentreprenoer }: { sammeTotalentreprenoer: boolean }
): Promise<void> {
  await iDriften(() =>
    medPartene(utenKontekst(pool).input('prosjekt', sql.NVarChar(4000), prosjekt), parter)
      .input('lest', sql.NVarChar(sql.MAX), lest && JSON.stringify(lest))
      .input('samme_totalentreprenor', sql.Bit, sammeTotalentreprenoer)
      .execute('koe_drift.sett_kontraktsparter')
  );
}

/** Retter prosjektets navn i nye brev. `lest` er navnet da det ble lest. */
export async function rettProsjektnavn(
  pool: Pool,
  prosjekt: string,
  navn: string,
  lest: string
): Promise<void> {
  await iDriften(() =>
    utenKontekst(pool)
      .input('prosjekt', sql.NVarChar(4000), prosjekt)
      .input('navn', sql.NVarChar(4000), navn)
      .input('lest', sql.NVarChar(4000), lest)
      .execute('koe_drift.rett_prosjektnavn')
  );
}

/** Feilene prosedyrene i `koe_drift` kaster, blir en `Registreringsfeil` med meldingen derfra. */
async function iDriften<T>(kall: () => Promise<T>): Promise<T> {
  try {
    return await medNyttForsoekVedVranglaas(kall);
  } catch (feil) {
    const nummer = feilnummer(feil);
    if (nummer !== undefined && nummer >= 52000 && nummer < 53000)
      throw new Registreringsfeil(`${(feil as Error).message} (${nummer}).`, { cause: feil });
    throw feil;
  }
}

/** Kontraktssummen, satsene og fristene, med dagmulkten regnet ut (`server/kontraktsfrister.ts`). */
export async function lesFristtabell(pool: Pool, prosjekt: string): Promise<Fristtabell> {
  const svar = await iDriften(() =>
    utenKontekst(pool)
      .input('prosjekt', sql.NVarChar(4000), prosjekt)
      .execute('koe_drift.kontraktsfrister')
  );
  return fristtabell(svar.recordsets as unknown as Radsett);
}

export interface NyFrist {
  /** Kontraktens nummer på fristen, eller `null`. */
  nummer: string | null;
  navn: string;
  /** `ÅÅÅÅ-MM-DD`. */
  dato: string;
  fristtype: Fristtype;
  dagmulktbelagt: boolean;
  /** Bare for en dagmulktbelagt delfrist. Uten den kan ikke promillen regnes. */
  delensVerdi: number | null;
}

/** Feltene fristen har i `koe_drift.sett_kontraktsfrist` og i listen til `registrer_kontrakt`. */
function fristfelt(f: NyFrist) {
  if (!erDato(f.dato))
    throw new Registreringsfeil(`Fristen har ikke en dato på formen ÅÅÅÅ-MM-DD: ${f.dato}`);
  return {
    nummer: f.nummer,
    navn: f.navn,
    dato: f.dato,
    fristtype: f.fristtype,
    dagmulktbelagt: f.dagmulktbelagt,
    delens_verdi: f.delensVerdi,
  };
}

/** Satsene i formen `koe_drift.sett_dagmulktsatser` leser. En sats som er `null`, er ikke med. */
function satsliste(satser: Dagmulktsatser): string {
  return JSON.stringify(
    FRISTTYPER.flatMap((fristtype) => {
      const s = satser[fristtype];
      if (!s) return [];
      return [
        'beloepPerDag' in s ? { fristtype, beloep_per_dag: s.beloepPerDag } : { fristtype, ...s },
      ];
    })
  );
}

/**
 * Setter satsene for alle fristene i kontrakten. `lest` er satsene fra `lesFristtabell`. Har
 * kontrakten saker, kan en sats som er registrert, ikke endres (52099, T-2 i BF-54).
 */
export async function settDagmulktsatser(
  pool: Pool,
  prosjekt: string,
  satser: Dagmulktsatser,
  lest: Dagmulktsatser
): Promise<void> {
  await iDriften(() =>
    utenKontekst(pool)
      .input('prosjekt', sql.NVarChar(4000), prosjekt)
      .input('satser', sql.NVarChar(sql.MAX), satsliste(satser))
      .input('lest', sql.NVarChar(sql.MAX), satsliste(lest))
      .execute('koe_drift.sett_dagmulktsatser')
  );
}

/**
 * Registrerer fristen når `lest` er `null`, og retter ellers fristen `lest` fra `lesFristtabell`.
 * Gir ID-en.
 */
export async function settKontraktsfrist(
  pool: Pool,
  prosjekt: string,
  f: NyFrist,
  lest: Kontraktsfrist | null
): Promise<number> {
  const felt = fristfelt(f);
  const svar = await iDriften(() =>
    utenKontekst(pool)
      .input('prosjekt', sql.NVarChar(4000), prosjekt)
      .input('frist_id', sql.Int, lest && lest.fristId)
      .input('nummer', sql.NVarChar(4000), felt.nummer)
      .input('navn', sql.NVarChar(4000), felt.navn)
      .input('dato', sql.NVarChar(10), felt.dato)
      .input('fristtype', sql.NVarChar(4000), felt.fristtype)
      .input('dagmulktbelagt', sql.Bit, felt.dagmulktbelagt)
      .input('delens_verdi', sql.Decimal(15, 2), felt.delens_verdi)
      .input('lest', sql.NVarChar(sql.MAX), lest && JSON.stringify(fristfelt(lest)))
      .execute<{ frist_id: number }>('koe_drift.sett_kontraktsfrist')
  );
  return svar.recordset[0]!.frist_id;
}

/**
 * Retter det `endring` har for en registrert frist. Resten står som før, så en retting av
 * datoen fjerner ikke verdien av delen. En frist som ikke lenger er en dagmulktbelagt delfrist,
 * mister den. `lest` er fristen fra `lesFristtabell`.
 */
export async function rettKontraktsfrist(
  pool: Pool,
  prosjekt: string,
  endring: Partial<NyFrist>,
  lest: Kontraktsfrist
): Promise<void> {
  const dagmulktbelagt = endring.dagmulktbelagt ?? lest.dagmulktbelagt;
  const fristtype = endring.fristtype ?? lest.fristtype;
  const rettet: NyFrist = {
    nummer: endring.nummer === undefined ? lest.nummer : endring.nummer,
    navn: endring.navn ?? lest.navn,
    dato: endring.dato ?? lest.dato,
    fristtype,
    dagmulktbelagt,
    delensVerdi:
      endring.delensVerdi !== undefined
        ? endring.delensVerdi
        : dagmulktbelagt && fristtype === 'delfrist'
          ? lest.delensVerdi
          : null,
  };
  await settKontraktsfrist(pool, prosjekt, rettet, lest);
}

/** `lest` er kontraktssummen fra `lesFristtabell`, eller `null` når den ikke var registrert. */
export async function settKontraktssum(
  pool: Pool,
  prosjekt: string,
  sum: number,
  lest: number | null
): Promise<void> {
  await iDriften(() =>
    utenKontekst(pool)
      .input('prosjekt', sql.NVarChar(4000), prosjekt)
      .input('kontraktssum', sql.Decimal(15, 2), sum)
      .input('lest', sql.Decimal(15, 2), lest)
      .execute('koe_drift.sett_kontraktssum')
  );
}

export async function fjernKontraktsfrist(
  pool: Pool,
  prosjekt: string,
  fristId: number
): Promise<void> {
  await iDriften(() =>
    utenKontekst(pool)
      .input('prosjekt', sql.NVarChar(4000), prosjekt)
      .input('frist_id', sql.Int, fristId)
      .execute('koe_drift.fjern_kontraktsfrist')
  );
}

function beskrivSats(type: Fristtype, s: Dagmulktsats | null): string {
  if (!s) return '(ikke satt)';
  if ('beloepPerDag' in s) return `avtalt ${kroner(s.beloepPerDag)} per dag`;
  const av = type === 'delfrist' ? 'verdien av delen' : 'kontraktssummen';
  return `${s.promille} ‰ av ${av}, minst ${kroner(s.minstebeloep)}`;
}

function beskrivDagmulkt(f: Kontraktsfrist, { satser }: Fristtabell): string {
  if (!f.dagmulktbelagt) return 'ikke dagmulktbelagt';
  const verdi = f.delensVerdi === null ? '' : `, verdien av delen er ${kroner(f.delensVerdi)}`;
  const mangler = !satser[f.fristtype]
    ? 'satsen er ikke registrert'
    : f.fristtype === 'delfrist'
      ? 'verdien av delen mangler'
      : 'kontraktssummen mangler';
  return `dagmulktbelagt${verdi}: ${f.sats === null ? mangler : `${kroner(f.sats)} per dag`}`;
}

function fristtypen(verdi: string | undefined): Fristtype {
  const type = FRISTTYPER.find((t) => t === verdi);
  if (!type)
    throw new Registreringsfeil(
      `Typen frist er «overtakelsesfrist» eller «delfrist», ikke ${verdi ?? '(mangler)'}.`
    );
  return type;
}

/**
 * Et tall med punktum som desimaltegn, i formen kolonnen tar: et beløp har høyst 13
 * sifre før og 2 etter, en promille høyst 5 før og 4 etter.
 */
function desimaltall(verdi: string, navn: string, form: 'beloep' | 'promille'): number {
  const [foer, etter] = form === 'beloep' ? [13, 2] : [5, 4];
  if (!new RegExp(`^\\d{1,${foer}}(\\.\\d{1,${etter}})?$`).test(verdi))
    throw new Registreringsfeil(
      `--${navn} er ikke et tall med høyst ${foer} sifre, ${etter} desimaler og punktum: ${verdi}`
    );
  return Number(verdi);
}

type Satsflagg = {
  standardsats?: boolean;
  'uten-sats'?: boolean;
  promille?: string;
  minstebeloep?: string;
  'beloep-per-dag'?: string;
};

/** Satsen fra flaggene, eller `null` med `--uten-sats`. `koe.satsen_passer` har regelen for verdiene. */
function satsenFra(v: Satsflagg, type: Fristtype): Dagmulktsats | null {
  const former = [
    v.standardsats,
    v['uten-sats'],
    v['beloep-per-dag'] !== undefined,
    v.promille !== undefined || v.minstebeloep !== undefined,
  ];
  if (former.filter(Boolean).length !== 1)
    throw new Registreringsfeil(
      'Oppgi enten --standardsats, --promille med --minstebeloep, --beloep-per-dag eller --uten-sats.'
    );
  if (v['uten-sats']) return null;
  if (v.standardsats) return STANDARDSATSER[type];
  if (v['beloep-per-dag'] !== undefined)
    return { beloepPerDag: desimaltall(v['beloep-per-dag'], 'beloep-per-dag', 'beloep') };
  if (v.promille === undefined || v.minstebeloep === undefined)
    throw new Registreringsfeil('Både --promille og --minstebeloep må oppgis.');
  return {
    promille: desimaltall(v.promille, 'promille', 'promille'),
    minstebeloep: desimaltall(v.minstebeloep, 'minstebeloep', 'beloep'),
  };
}

function fristId(verdi: string | undefined): number {
  if (!verdi || !/^[1-9]\d{0,8}$/.test(verdi))
    throw new Registreringsfeil(`Fristens ID er ikke et positivt heltall: ${verdi ?? '(mangler)'}`);
  return Number(verdi);
}

/** En kalenderdato SQL Server kan lagre: år 0000 finnes ikke i `date`. */
const erDato = (verdi: string) => !verdi.startsWith('0000') && erKalenderdato(verdi);

export interface Prosjektteam {
  catendaProsjekt: string;
  aktiv: boolean;
  harSaker: boolean;
  team: Kontraktsteam[];
}

/** Koblingen og kontraktsteamene, eller `null` når prosjektet ikke er koblet. */
export async function lesKontraktsteam(pool: Pool, prosjekt: string): Promise<Prosjektteam | null> {
  const svar = await utenKontekst(pool)
    .input('prosjekt', sql.NVarChar(4000), prosjekt)
    .execute('koe_drift.kontraktsteam');
  const [kobling, team] = svar.recordsets as unknown as [
    { catenda_project_id: string; is_active: boolean; har_saker: boolean }[],
    Kontraktsteam[],
  ];
  if (!kobling[0]) return null;
  return {
    catendaProsjekt: kobling[0].catenda_project_id,
    aktiv: kobling[0].is_active,
    harSaker: kobling[0].har_saker,
    team: team.map((t) => ({ team_id: t.team_id, contract_role: t.contract_role })),
  };
}

/** `skriv` får en linje om hvert steg i operasjonen etter hvert som det er gjort. */
export interface Avhengigheter {
  pool: () => Promise<Pool>;
  catenda: () => { oauth: CatendaOAuth; token: () => Promise<string> };
  /** `webhookadresseFraMiljoe`: adressen med den hemmelige stien, bare til Catenda (INT-01). */
  webhookadresse: () => string;
  skriv: (linje: string) => void;
}

export interface Catendatilgang {
  oauth: CatendaOAuth;
  token: string;
}

export async function tilgangTilCatenda(a: Avhengigheter): Promise<Catendatilgang> {
  const { oauth, token } = a.catenda();
  return { oauth, token: await token() };
}

async function kontrollerTeam(
  { oauth, token }: Catendatilgang,
  catendaProsjekt: string,
  team: Kontraktsteam[],
  skriv: Avhengigheter['skriv']
): Promise<void> {
  const iCatenda = await catendaTeam(oauth, token, catendaId(catendaProsjekt)!);
  const mangler = team.filter((t) => !iCatenda.has(t.team_id)).map((t) => t.team_id);
  if (mangler.length)
    throw new Registreringsfeil(`Teamet finnes ikke i Catenda-prosjektet: ${mangler.join(', ')}`);
  for (const t of team) skriv(`  ${t.contract_role}: ${iCatenda.get(t.team_id)} (${t.team_id})`);
}

/** Boardet må høre til Catenda-prosjektet, som teamene (#836 punkt 2). */
async function kontrollerBoard(
  { oauth, token }: Catendatilgang,
  catendaProsjekt: string,
  board: string
): Promise<void> {
  if ((await oauth.boardetsProsjekt(board, token)) !== catendaId(catendaProsjekt))
    throw new Registreringsfeil(`Boardet finnes ikke i Catenda-prosjektet: ${board}`);
}

/**
 * Biblioteket og mappen må finnes i Catenda-prosjektet (D-5 i BF-54). Uten en oppgitt mappe
 * beholder basen den som er registrert, og da kontrolleres den.
 */
async function kontrollerMappe(
  pool: Pool,
  { oauth, token }: Catendatilgang,
  prosjekt: string,
  r: KlarKobling
): Promise<void> {
  if (!(await oauth.bibliotekFinnes(r.catendaProsjekt, r.bibliotek, token)))
    throw new Registreringsfeil(`Biblioteket finnes ikke i Catenda-prosjektet: ${r.bibliotek}`);
  const mappe =
    r.mappe ?? (await lesKontraktsoversikt(pool)).find((k) => k.prosjekt === prosjekt)!.mappe!;
  const maal = {
    catenda_project_id: r.catendaProsjekt,
    library_id: r.bibliotek,
    folder_id: mappe,
  };
  if (!(await oauth.mappenFinnes(maal, token)))
    throw new Registreringsfeil(`Mappen finnes ikke i biblioteket: ${mappe}`);
}

/**
 * Oppretter boardet i Catenda-prosjektet. Et board med samme navn avvises med `BoardFinnes`,
 * så en ny registrering etter en feil ikke lager et board til (#3050).
 */
async function opprettBoard(
  { oauth, token }: Catendatilgang,
  catendaProsjekt: string,
  navn: string
): Promise<string> {
  const finnes = (await oauth.boardeneIProsjektet(catendaProsjekt, token)).find(
    (b) => b.navn === navn
  );
  if (finnes)
    throw new BoardFinnes(
      `Catenda-prosjektet har allerede et board som heter «${navn}»: ${finnes.id}.`,
      finnes.id
    );
  return uuid(await oauth.opprettBoard(catendaProsjekt, navn, token), 'Boardet');
}

/** Koblingen slik basen skal lagre den: teamene er bekreftet, og boardet er opprettet. */
type KlarKobling = Omit<Kobling, 'board' | 'team'> & {
  board: string | null;
  team: Kontraktsteam[] | null;
};

/**
 * Kontrollerer koblingen mot Catenda og lagrer den med `lagre`, som får `bareKontroll` først, så
 * basen prøver alt før noe endres i Catenda. Webhookene registreres etterpå. `hva` og `gjort` er
 * ordene i `BoardFinnes`, «kontrakten» er «registrert».
 */
async function lagreMedCatenda<T>(
  a: Avhengigheter,
  prosjekt: string,
  valg: Kobling,
  lagre: (pool: Pool, kobling: KlarKobling, bareKontroll: boolean) => Promise<T>,
  { hva, gjort }: { hva: string; gjort: string }
): Promise<T & { webhookfeil: string | null }> {
  const ider = {
    catendaProsjekt: uuid(valg.catendaProsjekt, 'Catenda-prosjektet'),
    bibliotek: uuid(valg.bibliotek, 'Biblioteket'),
    mappe: valg.mappe === null ? null : uuid(valg.mappe, 'Mappen'),
  };
  const oppgittBoard = valg.board && 'id' in valg.board ? uuid(valg.board.id, 'Boardet') : null;
  const nyttBoard = valg.board && 'opprett' in valg.board ? valg.board.opprett.trim() : null;
  if (nyttBoard === '') throw new Registreringsfeil('Boardet som skal opprettes, må ha et navn.');
  const team = valg.team && bekreftedeTeam(valg.team);
  const klar: KlarKobling = { ...ider, board: oppgittBoard, team };

  const pool = await a.pool();
  await lagre(pool, klar, true);
  // Ett token brukes for alle kallene (#879 punkt 1).
  const catenda = await tilgangTilCatenda(a);
  if (team) await kontrollerTeam(catenda, klar.catendaProsjekt, team, a.skriv);
  if (oppgittBoard) await kontrollerBoard(catenda, klar.catendaProsjekt, oppgittBoard);
  await kontrollerMappe(pool, catenda, prosjekt, klar);
  const opprettet = nyttBoard ? await opprettBoard(catenda, klar.catendaProsjekt, nyttBoard) : null;
  if (opprettet) a.skriv(`Boardet «${nyttBoard}» er opprettet: ${opprettet}.`);
  const board = oppgittBoard ?? opprettet;
  let lagret: T;
  try {
    if (board) await settOppRegistrertBoard(catenda, board, a.skriv);
    lagret = await lagre(pool, { ...klar, board }, false);
  } catch (feil) {
    if (!opprettet) throw feil;
    const utfall =
      feil instanceof Registreringsfeil
        ? `${hva} er ikke ${gjort}: ${feil.message}`
        : `det er ikke bekreftet at ${hva} er ${gjort}.`;
    throw new BoardFinnes(`Boardet «${nyttBoard}» er opprettet, men ${utfall}`, opprettet, {
      cause: feil,
    });
  }
  const webhookfeil = await rettWebhooker(a, pool, catenda, prosjekt, klar.catendaProsjekt).then(
    () => null,
    (feil: unknown) => {
      if (feil instanceof Registreringsfeil) return feil.message;
      if (feil instanceof CatendaUtilgjengelig) return `${feil.message}.`;
      loggFeil('Webhookene ble ikke registrert', feil);
      return 'Det er ikke bekreftet at webhookene er registrert.';
    }
  );
  return { ...lagret, webhookfeil };
}

/**
 * Registrerer entreprisekontrakten i én transaksjon, eller på nytt når den er registrert. Partene,
 * kontraktssummen og fristene i `registrering` er nye: er de registrert, avvises registreringen
 * (52097 og 52079), og de rettes med egne operasjoner.
 *
 * Feiler noe etter at boardet er opprettet, har `BoardFinnes` boardet den samme registreringen
 * kan fullføres med. Forsvant bare svaret fra basen, er kontrakten alt lagret; et nytt forsøk
 * med `registrerNyKontrakt` avvises da med navnet og ID-en til den (52091).
 *
 * Webhookene registreres etter at kontrakten er lagret. Feiler det, står kontrakten, og
 * `registrerWebhooker` fullfører.
 */
export function registrerKontrakt(a: Avhengigheter, r: Registrering): Promise<Registreringsutfall> {
  return lagreMedCatenda(
    a,
    r.prosjekt,
    r,
    (pool, kobling, bareKontroll) => lagreKontrakt(pool, r, kobling, bareKontroll),
    { hva: 'kontrakten', gjort: 'registrert' }
  );
}

/** Koblingen slik den var da den ble lest, med feltene i `Kontrakt` fra `lesKontraktsoversikt`. */
export type LestKobling = Pick<
  Kontrakt,
  'catendaProsjekt' | 'bibliotek' | 'mappe' | 'board' | 'team'
>;

/**
 * Retter koblingen til Catenda uten å registrere kontrakten på nytt (G-12 i BF-54), med de samme
 * kontrollene som registreringen. Har kontrakten saker, kan Catenda-prosjektet og biblioteket ikke
 * byttes (52066).
 */
export async function rettKobling(
  a: Avhengigheter,
  prosjekt: string,
  kobling: Kobling,
  lest: LestKobling
): Promise<{ board: string | null; webhookfeil: string | null }> {
  avvisAnnetBoardnavn(kobling);
  return lagreMedCatenda(
    a,
    prosjekt,
    kobling,
    async (pool, k, bareKontroll) => {
      const svar = await iDriften(() =>
        medKoblingen(utenKontekst(pool), prosjekt, k)
          .input('lest_catenda_prosjekt', sql.UniqueIdentifier, lest.catendaProsjekt)
          .input('lest_bibliotek', sql.UniqueIdentifier, lest.bibliotek)
          .input('lest_mappe', sql.UniqueIdentifier, lest.mappe)
          .input('lest_board', sql.UniqueIdentifier, lest.board)
          .input('lest_team', sql.NVarChar(sql.MAX), JSON.stringify(lest.team))
          .input('bare_kontroll', sql.Bit, bareKontroll)
          .execute<{ board: string | null }>('koe_drift.rett_kobling')
      );
      return svar.recordset[0]!;
    },
    { hva: 'koblingen', gjort: 'rettet' }
  );
}

interface Webhooktilstand {
  adresse: string;
  finnes: Webhookabonnement[];
  /** Hendelsene uten en webhook som er slått på. */
  mangler: string[];
}

/** Leser webhookene for `WEBHOOKHENDELSER` i Catenda-prosjektet. */
async function lesWebhooker(
  a: Avhengigheter,
  { oauth, token }: Catendatilgang,
  catendaProsjekt: string
): Promise<Webhooktilstand> {
  let adresse: string;
  try {
    adresse = a.webhookadresse();
  } catch (feil) {
    throw new Registreringsfeil(`Adressen til webhooken mangler: ${(feil as Error).message}.`);
  }
  const finnes = await oauth.webhookene(catendaProsjekt, adresse, token);
  const mangler = Object.values(WEBHOOKHENDELSER).filter(
    (hendelse) => !finnes.some((w) => w.hendelse === hendelse && w.aktiv)
  );
  return { adresse, finnes, mangler };
}

async function lagreWebhookstatus(
  pool: Pool,
  prosjekt: string,
  catendaProsjekt: string,
  /** `null` når det er ukjent om webhookene er i orden. */
  iOrden: boolean | null
): Promise<void> {
  await iDriften(() =>
    utenKontekst(pool)
      .input('prosjekt', sql.NVarChar(4000), prosjekt)
      .input('catenda_prosjekt', sql.UniqueIdentifier, uuidMedBindestreker(catendaProsjekt))
      .input('i_orden', sql.Bit, iOrden)
      .execute('koe_drift.sett_webhookstatus')
  );
}

/**
 * Oppretter webhookene som mangler, og slår på dem som er slått av. Statusen er ukjent til
 * Catenda har svart, så en forrige status ikke blir stående når lesingen feiler.
 */
async function rettWebhooker(
  a: Avhengigheter,
  pool: Pool,
  catenda: Catendatilgang,
  prosjekt: string,
  catendaProsjekt: string
): Promise<void> {
  const { oauth, token } = catenda;
  await lagreWebhookstatus(pool, prosjekt, catendaProsjekt, null);
  const naa = await lesWebhooker(a, catenda, catendaProsjekt);
  await lagreWebhookstatus(pool, prosjekt, catendaProsjekt, !naa.mangler.length);
  if (!naa.mangler.length) return;
  for (const hendelse of naa.mangler) {
    const avslaatt = naa.finnes.find((w) => w.hendelse === hendelse);
    if (avslaatt) await oauth.aktiverWebhook(catendaProsjekt, avslaatt.id, token);
    else await oauth.opprettWebhook(catendaProsjekt, hendelse, naa.adresse, token);
    a.skriv(`Webhooken for ${hendelse} er ${avslaatt ? 'slått på' : 'opprettet'}.`);
  }
  await lagreWebhookstatus(pool, prosjekt, catendaProsjekt, true);
}

/** Leser webhookene i Catenda, lagrer statusen og gir om de er i orden (G-9 i BF-54). */
export async function kontrollerWebhooker(a: Avhengigheter, prosjekt: string): Promise<boolean> {
  const pool = await a.pool();
  const { catendaProsjekt } = await koblingen(pool, prosjekt);
  const { mangler } = await lesWebhooker(a, await tilgangTilCatenda(a), catendaProsjekt);
  await lagreWebhookstatus(pool, prosjekt, catendaProsjekt, !mangler.length);
  return !mangler.length;
}

/** Registrerer webhookene som mangler for en kontrakt som er registrert (U-3 og G-9 i BF-54). */
export async function registrerWebhooker(a: Avhengigheter, prosjekt: string): Promise<void> {
  const pool = await a.pool();
  const { catendaProsjekt } = await koblingen(pool, prosjekt);
  await rettWebhooker(a, pool, await tilgangTilCatenda(a), prosjekt, catendaProsjekt);
}

async function settOppRegistrertBoard(
  { oauth, token }: Catendatilgang,
  board: string,
  skriv: Avhengigheter['skriv']
): Promise<void> {
  try {
    for (const linje of await settOppBoard(oauth, token, board)) skriv(linje);
  } catch (feil) {
    if (feil instanceof CatendaAvvisning && feil.status === 403)
      throw new Registreringsfeil(
        `Integrasjonen har ikke full tilgang til boardet ${board} og kan ikke sette opp typene og statusene.`
      );
    throw feil;
  }
}

/** Det drift oppgir om en ny kontrakt. ID-en og virksomheten oppgis ikke (T-7 i BF-54). */
export type NyKontrakt = Omit<Registrering, 'prosjekt' | 'organisasjon'> & {
  samleprosjekt: Samleprosjektvalg;
  parter: Kontraktsparter;
};

/** Et board driftsgrensesnittet oppretter, har standardnavnet (T-8 i BF-54). */
function avvisAnnetBoardnavn({ board }: Kobling): void {
  if (board && 'opprett' in board && board.opprett !== STANDARDVALG.board)
    throw new Registreringsfeil(
      `Et nytt board må hete «${STANDARDVALG.board}». Et annet board kan velges når det finnes (T-8).`
    );
}

/**
 * Registrerer en ny kontrakt med en ID løsningen lager. `virksomhet` er fast og kommer fra
 * oppsettet til den som kaller, ikke fra drift.
 */
export async function registrerNyKontrakt(
  a: Avhengigheter,
  virksomhet: string,
  kontrakt: NyKontrakt
): Promise<Registreringsutfall & { prosjekt: string }> {
  avvisAnnetBoardnavn(kontrakt);
  const prosjekt = randomUUID();
  const svar = await registrerKontrakt(a, { ...kontrakt, prosjekt, organisasjon: virksomhet });
  return { ...svar, prosjekt };
}

/** Utgaven av kontraktsteamene i driftsskriptet, uavhengig av rekkefølgen. */
export function teamutgave(team: readonly Kontraktsteam[]): string {
  const linjer = team.map((t) => `${t.contract_role}:${t.team_id}`).sort();
  return createHash('sha256').update(linjer.join('\n')).digest('hex').slice(0, 12);
}

/**
 * Setter kontraktsteamene etter kontrollen mot Catenda-prosjektet. `lest` er teamene slik de var da
 * de ble lest.
 */
export async function endreKontraktsteam(
  a: Avhengigheter,
  prosjekt: string,
  valg: Teamvalg,
  lest: Kontraktsteam[]
): Promise<void> {
  const team = bekreftedeTeam(valg);
  const pool = await a.pool();
  const naa = await koblingen(pool, prosjekt);
  if (!naa.aktiv)
    throw new Registreringsfeil(
      `Koblingen til Catenda er inaktiv: registrer ${prosjekt} på nytt før kontraktsteamene settes.`
    );
  await kontrollerTeam(await tilgangTilCatenda(a), naa.catendaProsjekt, team, a.skriv);
  await iDriften(() =>
    utenKontekst(pool)
      .input('prosjekt', sql.NVarChar(4000), prosjekt)
      .input('team', sql.NVarChar(sql.MAX), JSON.stringify(team))
      .input('lest', sql.NVarChar(sql.MAX), JSON.stringify(lest))
      .execute('koe_drift.sett_kontraktsteam')
  );
}

async function koblingen(pool: Pool, prosjekt: string): Promise<Prosjektteam> {
  const naa = await lesKontraktsteam(pool, prosjekt);
  if (!naa) throw new Registreringsfeil(`Prosjektet ${prosjekt} har ingen kobling til Catenda.`);
  return naa;
}

const VALG = {
  prosjekt: { type: 'string' },
  navn: { type: 'string' },
  beskrivelse: { type: 'string' },
  organisasjon: { type: 'string' },
  'catenda-prosjekt': { type: 'string' },
  bibliotek: { type: 'string' },
  mappe: { type: 'string' },
  board: { type: 'string' },
  'opprett-board': { type: 'string' },
  bh: { type: 'string', multiple: true },
  te: { type: 'string', multiple: true },
  'en-totalentreprenoer': { type: 'boolean' },
  lest: { type: 'string' },
  byggherre: { type: 'string' },
  totalentreprenoer: { type: 'string' },
  kontraktsforkortelse: { type: 'string' },
  'samme-totalentreprenoer': { type: 'boolean' },
  kontraktsnavn: { type: 'string' },
  'websak-saksnummer': { type: 'string' },
  'bh-representant': { type: 'string' },
  'bh-representant-stilling': { type: 'string' },
  'te-representant': { type: 'string' },
  'te-representant-stilling': { type: 'string' },
  'bh-kopiliste': { type: 'string' },
  'te-kopiliste': { type: 'string' },
  'bh-opplysninger': { type: 'string' },
  'te-opplysninger': { type: 'string' },
  frist: { type: 'string' },
  dato: { type: 'string' },
  nummer: { type: 'string' },
  'uten-nummer': { type: 'boolean' },
  dagmulktbelagt: { type: 'boolean' },
  standardsats: { type: 'boolean' },
  'ikke-dagmulktbelagt': { type: 'boolean' },
  promille: { type: 'string' },
  minstebeloep: { type: 'string' },
  'delens-verdi': { type: 'string' },
  'beloep-per-dag': { type: 'string' },
  'uten-sats': { type: 'boolean' },
  fristtype: { type: 'string' },
} as const;

type Valg = keyof typeof VALG;
const FELLES = ['prosjekt', 'navn', 'bh', 'te', 'en-totalentreprenoer', 'lest'];
const PARTER: Valg[] = [
  'byggherre',
  'totalentreprenoer',
  'kontraktsforkortelse',
  'samme-totalentreprenoer',
  'kontraktsnavn',
  'websak-saksnummer',
  'bh-representant',
  'bh-representant-stilling',
  'te-representant',
  'te-representant-stilling',
  'bh-kopiliste',
  'te-kopiliste',
  'bh-opplysninger',
  'te-opplysninger',
];
const SATSER: Valg[] = ['standardsats', 'promille', 'minstebeloep', 'beloep-per-dag', 'uten-sats'];
const FRISTER: Valg[] = [
  'nummer',
  'uten-nummer',
  'frist',
  'dato',
  'fristtype',
  'dagmulktbelagt',
  'ikke-dagmulktbelagt',
  'delens-verdi',
];
const BARE_REGISTRER = (Object.keys(VALG) as Valg[]).filter(
  (navn) => ![...FELLES, ...PARTER, ...SATSER, ...FRISTER].includes(navn)
);

/** `--bh a b` blir `--bh a --bh b`, som `nargs="+"` i `catenda_admin.py`. */
function flereTeam(argv: string[]): string[] {
  const ut: string[] = [];
  let flagg: string | null = null;
  let utenVerdi = false;
  for (const arg of argv) {
    const nyttFlagg = arg.startsWith('-');
    if (nyttFlagg && flagg && utenVerdi) ut.push(flagg);
    if (arg === '--bh' || arg === '--te') {
      [flagg, utenVerdi] = [arg, true];
    } else if (nyttFlagg) {
      flagg = null;
      ut.push(arg);
    } else if (flagg) {
      ut.push(flagg, arg);
      utenVerdi = false;
    } else ut.push(arg);
  }
  if (flagg && utenVerdi) ut.push(flagg);
  return ut;
}

function paakrevd(verdi: string | undefined, navn: string): string {
  if (!verdi) throw new Registreringsfeil(`--${navn} må oppgis.`);
  return verdi;
}

/** Kjører kommandoen i `argv` (uten `node` og skriptet). */
export async function kjoer(argv: string[], a: Avhengigheter): Promise<void> {
  const { values: v, positionals } = parseArgs({
    args: flereTeam(argv),
    options: VALG,
    allowPositionals: true,
  });
  const [kommando, ...argumenter] = positionals;
  const [prosjektArgument] = argumenter;
  // `kontraktsfrister` tar handlingen og ID-en etter prosjektet.
  const ekstra = argumenter.slice(kommando === 'kontraktsfrister' ? 3 : 1);
  if (ekstra.length) throw new Registreringsfeil(`Ukjente argumenter: ${ekstra.join(' ')}`);
  const oppgittTeam: Teamvalg | null =
    v.bh || v.te
      ? { bh: v.bh ?? [], te: v.te ?? [], enTotalentreprenoer: v['en-totalentreprenoer'] === true }
      : null;
  if (oppgittTeam) kontraktsteamFra(oppgittTeam.bh, oppgittTeam.te);
  // Operasjonen avviser uten bekreftelsen; her nevnes flagget (DL-U17 punkt 3).
  if (oppgittTeam && !v['en-totalentreprenoer'])
    throw new Registreringsfeil(
      'Bekreft med --en-totalentreprenoer at alle TE-teamene hører til samme totalentreprenør (DL-U14).'
    );
  if (!oppgittTeam && v['en-totalentreprenoer'])
    throw new Registreringsfeil('--en-totalentreprenoer gjelder bare sammen med --bh og --te.');

  const avvisFlagg = (flagg: Valg[], kommando: string) => {
    const oppgitt = flagg.filter((navn) => v[navn] !== undefined);
    if (oppgitt.length)
      throw new Registreringsfeil(
        `${oppgitt.map((navn) => `--${navn}`).join(', ')} gjelder bare «${kommando}».`
      );
  };

  function prosjektFra(): string {
    if (prosjektArgument && v.prosjekt)
      throw new Registreringsfeil(
        `Prosjektet er oppgitt to ganger: ${prosjektArgument} og --prosjekt ${v.prosjekt}.`
      );
    const prosjekt = prosjektArgument ?? v.prosjekt;
    if (!prosjekt) throw new Registreringsfeil('Prosjektet må oppgis.');
    return prosjekt;
  }

  /** Prosjektet til en kommando som verken tar teamene eller flaggene til «registrer». */
  function prosjektUtenTeam(): string {
    const prosjekt = prosjektFra();
    avvisFlagg(BARE_REGISTRER, 'registrer');
    if (oppgittTeam) throw new Registreringsfeil('--bh og --te gjelder bare «kontraktsteam».');
    return prosjekt;
  }

  if (kommando !== 'registrer' && kommando !== 'prosjektnavn')
    avvisFlagg(['navn'], 'registrer» og «prosjektnavn');
  if (kommando !== 'kontraktsparter') avvisFlagg(PARTER, 'kontraktsparter');
  if (kommando !== 'kontraktsfrister') avvisFlagg([...SATSER, ...FRISTER], 'kontraktsfrister');
  if (kommando !== 'kontraktsteam' || !oppgittTeam)
    avvisFlagg(['lest'], 'kontraktsteam» med «--bh og --te');

  if (kommando === 'registrer') {
    if (prosjektArgument) throw new Registreringsfeil('Prosjektet oppgis med --prosjekt.');
    const board = v.board === undefined ? null : { id: v.board };
    const opprett = v['opprett-board'];
    if (opprett !== undefined && !opprett.trim())
      throw new Registreringsfeil('--opprett-board må ha et navn.');
    if (opprett !== undefined && board)
      throw new Registreringsfeil('Oppgi --board eller --opprett-board, ikke begge.');
    const r: Registrering = {
      prosjekt: paakrevd(v.prosjekt, 'prosjekt'),
      navn: paakrevd(v.navn, 'navn'),
      beskrivelse: v.beskrivelse ?? null,
      organisasjon: paakrevd(v.organisasjon, 'organisasjon'),
      catendaProsjekt: paakrevd(v['catenda-prosjekt'], 'catenda-prosjekt'),
      bibliotek: paakrevd(v.bibliotek, 'bibliotek'),
      mappe: v.mappe ?? null,
      board: opprett === undefined ? board : { opprett },
      team: oppgittTeam,
      samleprosjekt: null,
      parter: null,
      kontraktssum: null,
      satser: null,
      frister: [],
    };
    const utfall = await registrerKontrakt(a, r).catch((feil: unknown) => {
      if (!(feil instanceof BoardFinnes)) throw feil;
      const { cause } = feil;
      const ukjent =
        cause instanceof Error && !(cause instanceof Registreringsfeil) ? ` ${cause.message}` : '';
      throw new Registreringsfeil(`${feil.message}${ukjent} Bruk --board ${feil.board}.`, {
        cause,
      });
    });
    a.skriv(`Prosjektet ${r.prosjekt} er registrert${r.team ? ' med kontraktsteamene' : ''}.`);
    if (!utfall.nytt && utfall.organisasjon_id !== r.organisasjon)
      a.skriv(
        `Virksomheten er uendret: ${utfall.organisasjon_id}. En ny registrering endrer den ikke (KR-01).`
      );
    if (!utfall.board)
      a.skriv(
        'Prosjektet har ikke noe board: nye saker avvises (51412) til det registreres med --board.'
      );
    if (r.board)
      a.skriv(
        'Tilgangsstyringen i boardet settes i Catenda etter oppskriften i docs/catenda-board.md.'
      );
    if (utfall.webhookfeil)
      a.skriv(
        `Webhookene er ikke registrert. ${utfall.webhookfeil} Kjør «webhooker ${r.prosjekt}» når feilen er rettet.`
      );
    return;
  }

  if (kommando === 'prosjektnavn') {
    const prosjekt = prosjektUtenTeam();
    const navn = paakrevd(v.navn, 'navn');
    const pool = await a.pool();
    const lest = (await lesKontraktsoversikt(pool)).find((k) => k.prosjekt === prosjekt);
    if (!lest) throw new Registreringsfeil(`Prosjektet ${prosjekt} er ikke registrert.`);
    await rettProsjektnavn(pool, prosjekt, navn, lest.navn);
    a.skriv(`Prosjektets navn i brevene er rettet fra «${lest.navn}» til «${navn}».`);
    return;
  }

  if (kommando === 'webhooker') {
    const prosjekt = prosjektUtenTeam();
    await registrerWebhooker(a, prosjekt);
    a.skriv(`Webhookene for ${prosjekt} er registrert i Catenda.`);
    return;
  }

  if (kommando === 'kontraktsparter') {
    const prosjekt = prosjektUtenTeam();
    if (PARTER.every((flagg) => v[flagg] === undefined)) {
      const parter = await lesKontraktsparter(await a.pool(), prosjekt);
      a.skriv(`Byggherre: ${parter?.byggherre_navn ?? '(ikke satt)'}`);
      a.skriv(`Totalentreprenør: ${parter?.totalentreprenor_navn ?? '(ikke satt)'}`);
      a.skriv(`Kontraktsforkortelse: ${parter?.kontraktsforkortelse ?? '(ikke satt)'}`);
      a.skriv(`Kontraktsnavn: ${parter?.kontraktsnavn ?? '(ikke satt)'}`);
      a.skriv(`Saksnummer i Websak: ${parter?.websak_saksnummer ?? '(ikke satt)'}`);
      a.skriv(`Byggherrens representant: ${parter?.byggherre_representant_navn ?? '(ikke satt)'}`);
      a.skriv(
        `Byggherrens representants stilling: ${parter?.byggherre_representant_stilling ?? '(ikke satt)'}`
      );
      a.skriv(
        `Totalentreprenørens representant: ${parter?.totalentreprenor_representant_navn ?? '(ikke satt)'}`
      );
      a.skriv(
        `Totalentreprenørens representants stilling: ${parter?.totalentreprenor_representant_stilling ?? '(ikke satt)'}`
      );
      a.skriv(`Byggherrens kopiliste: ${parter?.bh_kopiliste ?? '[]'}`);
      a.skriv(`Totalentreprenørens kopiliste: ${parter?.te_kopiliste ?? '[]'}`);
      a.skriv(`Opplysningene om byggherren: ${parter?.bh_opplysninger ?? '{}'}`);
      a.skriv(`Opplysningene om totalentreprenøren: ${parter?.te_opplysninger ?? '{}'}`);
      return;
    }
    const parter = {
      byggherre_navn: paakrevd(v.byggherre, 'byggherre'),
      totalentreprenor_navn: paakrevd(v.totalentreprenoer, 'totalentreprenoer'),
      kontraktsforkortelse: paakrevd(v.kontraktsforkortelse, 'kontraktsforkortelse'),
      kontraktsnavn: v.kontraktsnavn ?? null,
      websak_saksnummer: v['websak-saksnummer'] ?? null,
      byggherre_representant_navn: v['bh-representant'] ?? null,
      byggherre_representant_stilling: v['bh-representant-stilling'] ?? null,
      totalentreprenor_representant_navn: v['te-representant'] ?? null,
      totalentreprenor_representant_stilling: v['te-representant-stilling'] ?? null,
      bh_kopiliste: v['bh-kopiliste'] ?? null,
      te_kopiliste: v['te-kopiliste'] ?? null,
      bh_opplysninger: v['bh-opplysninger'] ?? null,
      te_opplysninger: v['te-opplysninger'] ?? null,
    };
    const pool = await a.pool();
    await settKontraktsparter(pool, prosjekt, parter, await lesKontraktsparter(pool, prosjekt), {
      sammeTotalentreprenoer: v['samme-totalentreprenoer'] === true,
    });
    a.skriv(`Kontraktsopplysningene i ${prosjekt} er lagret.`);
    return;
  }

  if (kommando === 'kontraktsfrister') {
    // Med --prosjekt er handlingen det første argumentet etter kommandoen.
    const [prosjekt, hva, argument, ...ukjente] = v.prosjekt
      ? [v.prosjekt, ...argumenter]
      : argumenter;
    if (ukjente.length) throw new Registreringsfeil(`Ukjente argumenter: ${ukjente.join(' ')}`);
    if (!prosjekt) throw new Registreringsfeil('Prosjektet må oppgis.');
    avvisFlagg(BARE_REGISTRER, 'registrer');
    if (oppgittTeam) throw new Registreringsfeil('--bh og --te gjelder bare «kontraktsteam».');
    const medFrist = hva === 'ny' || hva === 'rett';
    if (!medFrist) avvisFlagg(FRISTER, 'kontraktsfrister ny» og «kontraktsfrister rett');
    if (hva !== 'dagmulktsats') avvisFlagg(SATSER, 'kontraktsfrister dagmulktsats');
    if ((hva === 'ny' || hva === undefined) && argument !== undefined)
      throw new Registreringsfeil(`Ukjente argumenter: ${argument}`);
    const pool = await a.pool();

    if (hva === undefined) {
      const tabell = await lesFristtabell(pool, prosjekt);
      a.skriv(
        `Kontraktssum: ${tabell.kontraktssum === null ? '(ikke satt)' : kroner(tabell.kontraktssum)}`
      );
      for (const type of FRISTTYPER)
        a.skriv(`Sats for ${type}: ${beskrivSats(type, tabell.satser[type])}`);
      if (!tabell.frister.length) a.skriv('Ingen frister er registrert.');
      for (const f of tabell.frister)
        a.skriv(
          `ID ${f.fristId}: ${betegnelsen(f)}, ${f.dato}, ${f.fristtype}, ${beskrivDagmulkt(f, tabell)}`
        );
      return;
    }
    if (hva === 'kontraktssum') {
      const sum = desimaltall(argument ?? '', 'kontraktssum', 'beloep');
      const { kontraktssum } = await lesFristtabell(pool, prosjekt);
      await settKontraktssum(pool, prosjekt, sum, kontraktssum);
      a.skriv(`Kontraktssummen i ${prosjekt} er lagret: ${kroner(sum)}.`);
      return;
    }
    if (hva === 'dagmulktsats') {
      const type = fristtypen(argument);
      const sats = satsenFra(v, type);
      const { satser } = await lesFristtabell(pool, prosjekt);
      await settDagmulktsatser(pool, prosjekt, { ...satser, [type]: sats }, satser);
      a.skriv(`Satsen for ${type} i ${prosjekt} er lagret: ${beskrivSats(type, sats)}.`);
      return;
    }
    if (hva === 'fjern') {
      const id = fristId(argument);
      await fjernKontraktsfrist(pool, prosjekt, id);
      a.skriv(`Frist ${id} i ${prosjekt} er fjernet.`);
      return;
    }
    if (!medFrist)
      throw new Registreringsfeil(
        'Handlingen for kontraktsfrister er «kontraktssum», «dagmulktsats», «ny», «rett» eller «fjern».'
      );
    if (v.dagmulktbelagt && v['ikke-dagmulktbelagt'])
      throw new Registreringsfeil('Oppgi enten --dagmulktbelagt eller --ikke-dagmulktbelagt.');
    if (v.dato !== undefined && !erDato(v.dato))
      throw new Registreringsfeil(`--dato er ikke en dato på formen ÅÅÅÅ-MM-DD: ${v.dato}`);
    const delensVerdi =
      v['delens-verdi'] === undefined
        ? undefined
        : desimaltall(v['delens-verdi'], 'delens-verdi', 'beloep');
    const oppgittDagmulkt = v.dagmulktbelagt ? true : v['ikke-dagmulktbelagt'] ? false : undefined;
    if (v.nummer !== undefined && v['uten-nummer'])
      throw new Registreringsfeil('Oppgi enten --nummer eller --uten-nummer.');
    const oppgittNummer = v['uten-nummer'] ? null : v.nummer;

    if (hva === 'rett') {
      const id = fristId(argument);
      if (FRISTER.every((navn) => v[navn] === undefined))
        throw new Registreringsfeil('Oppgi det som skal rettes.');
      const lest = (await lesFristtabell(pool, prosjekt)).frister.find((f) => f.fristId === id);
      if (!lest) throw new Registreringsfeil(`Prosjektet har ingen frist med ID-en ${id}.`);
      const endring: Partial<NyFrist> = {
        nummer: oppgittNummer,
        navn: v.frist,
        dato: v.dato,
        fristtype: v.fristtype === undefined ? undefined : fristtypen(v.fristtype),
        dagmulktbelagt: oppgittDagmulkt,
        delensVerdi,
      };
      await rettKontraktsfrist(pool, prosjekt, endring, lest);
      a.skriv(`Frist ${id} i ${prosjekt} er rettet.`);
      return;
    }
    if (oppgittDagmulkt === undefined)
      throw new Registreringsfeil('Oppgi --dagmulktbelagt eller --ikke-dagmulktbelagt.');
    const ny: NyFrist = {
      nummer: oppgittNummer ?? null,
      navn: paakrevd(v.frist, 'frist'),
      dato: paakrevd(v.dato, 'dato'),
      fristtype: fristtypen(paakrevd(v.fristtype, 'fristtype')),
      dagmulktbelagt: oppgittDagmulkt,
      delensVerdi: delensVerdi ?? null,
    };
    const id = await settKontraktsfrist(pool, prosjekt, ny, null);
    a.skriv(`Frist ${id} i ${prosjekt} er registrert.`);
    return;
  }

  if (kommando === 'kontraktsteam') {
    const prosjekt = prosjektFra();
    avvisFlagg(BARE_REGISTRER, 'registrer');
    if (oppgittTeam) {
      const { team: lest } = await koblingen(await a.pool(), prosjekt);
      if (lest.length && v.lest !== teamutgave(lest))
        throw new Registreringsfeil(
          v.lest === undefined
            ? `Prosjektet har kontraktsteam: vis dem med «kontraktsteam ${prosjekt}», og oppgi utgaven med --lest.`
            : `Kontraktsteamene er endret etter at de ble lest: vis dem på nytt med «kontraktsteam ${prosjekt}».`
        );
      await endreKontraktsteam(a, prosjekt, oppgittTeam, lest);
      a.skriv(`Kontraktsteamene i ${prosjekt} er lagret.`);
      return;
    }
    const naa = await koblingen(await a.pool(), prosjekt);
    for (const side of ['BH', 'TE'] as const) {
      const ider = naa.team.filter((t) => t.contract_role === side).map((t) => t.team_id);
      a.skriv(`${side}: ${ider.join(', ') || '(ingen)'}`);
    }
    if (naa.team.length) a.skriv(`Utgave: ${teamutgave(naa.team)}`);
    if (!naa.aktiv) a.skriv('Koblingen til Catenda er inaktiv.');
    if (naa.harSaker) a.skriv('Prosjektet har saker: kontraktsteamene kan bare få nye team.');
    return;
  }

  throw new Registreringsfeil(
    'Kommandoen er «registrer», «prosjektnavn», «webhooker», «kontraktsteam», «kontraktsparter» eller «kontraktsfrister».'
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let pool: Pool | null = null;
  try {
    await kjoer(process.argv.slice(2), {
      pool: async () => {
        const tilkobling = process.env.KOE_DRIFT_TILKOBLING;
        if (!tilkobling) throw new Registreringsfeil('KOE_DRIFT_TILKOBLING er ikke satt.');
        pool = await opprettPool(sql.ConnectionPool.parseConnectionString(tilkobling), { maks: 1 });
        return pool;
      },
      catenda: () => {
        const { oauth, integrasjonsnokkel } = catendaFraMiljoe();
        return { oauth, token: () => integrasjonsnokkel.token() };
      },
      webhookadresse: webhookadresseFraMiljoe,
      skriv: (linje) => process.stdout.write(`${linje}\n`),
    });
  } catch (feil) {
    process.stderr.write(`${feil instanceof Error ? feil.message : String(feil)}\n`);
    process.exitCode = 1;
  } finally {
    await (pool as Pool | null)?.close();
  }
}
