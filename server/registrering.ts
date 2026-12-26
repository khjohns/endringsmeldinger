/**
 * Operasjonene driften bruker for å registrere en entreprisekontrakt og endre den (F-1, #820).
 * De tar ingen kommandolinjeflagg, så driftsskriptet (`driftsskript.ts`) og driftsgrensesnittet
 * kan bruke de samme kontrollene (BF-54 G-1): `registrerKontrakt`,
 * `registrerNyKontrakt`, `registrerWebhooker`, `kontrollerWebhooker`, `endreKontraktsteam`,
 * `rettProsjektnavn`, `rettKobling`, `settKontraktsparter`, `settKontraktssum`, `settDagmulktsatser`,
 * `settKontraktsfrist`, `rettKontraktsfrist` og `fjernKontraktsfrist`. De kjører prosedyrene i `koe_drift`, som
 * bare `koe_driftsrolle` kan kjøre. Tilgangen til dem kontrolleres av den som kaller.
 *
 * En operasjon som retter, får opplysningene slik de var da de ble lest (`lest`). Har en annen
 * endret dem siden, avviser basen med 52097 (G-12 i BF-54).
 */

import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { catendaId, uuidMedBindestreker } from './autorisasjon.ts';
import {
  CatendaAvvisning,
  CatendaUtilgjengelig,
  TOPICTYPENE,
  type Boardstatus,
  type Boardtype,
  type CatendaOAuth,
  type Webhookabonnement,
} from './catenda.ts';
import { feilnummer, sql, utenKontekst, type Pool } from './datalag.ts';
import { lesKontraktsoversikt, type Kontrakt } from './kontraktsoversikt.ts';
import { loggFeil } from './logg.ts';
import { medNyttForsoekVedVranglaas } from './vranglaas.ts';
import { WEBHOOKHENDELSER } from './webhook.ts';
import { erKalenderdato } from '../kjerne/format/skjema.ts';
import type { Part } from '../kjerne/typer.ts';
import {
  fristtabell,
  FRISTTYPER,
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
  typer: [
    { navn: TOPICTYPENE.krav_om_endringsordre, farge: '#2563eb' },
    { navn: TOPICTYPENE.endringsordre, farge: '#7c3aed' },
  ],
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
 * Teamene for byggherren og totalentreprenøren i `catenda_id()`-formen. Begge sider må ha minst
 * ett team, og samme team kan ikke stå på begge sider, som i Python.
 */
export function kontraktsteamFra(bh: string[], te: string[]): Kontraktsteam[] {
  if (!bh.length || !te.length)
    throw new Registreringsfeil(
      'Kontrakten må ha minst ett team for byggherren og minst ett for totalentreprenøren.'
    );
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
  /** Opplysningene om parten som JSON, i formen basen lagrer (#2937). */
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

/** En kalenderdato SQL Server kan lagre: år 0000 finnes ikke i `date`. */
export const erDato = (verdi: string) => !verdi.startsWith('0000') && erKalenderdato(verdi);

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

export async function koblingen(pool: Pool, prosjekt: string): Promise<Prosjektteam> {
  const naa = await lesKontraktsteam(pool, prosjekt);
  if (!naa) throw new Registreringsfeil(`Prosjektet ${prosjekt} har ingen kobling til Catenda.`);
  return naa;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stderr.write('Driftsskriptet er flyttet. Kjør «node server/driftsskript.ts».\n');
  process.exitCode = 1;
}
