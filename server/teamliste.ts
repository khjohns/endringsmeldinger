/**
 * Lista over hvem som er i kontraktsteamene (DL-U21, #3282). `startTeamhenting` henter den fra
 * Catenda hvert femte minutt og lagrer den med `koe_api.lagre_teamliste`, og `teamtilhoerighet`
 * leser den for tilgangskontrollen i `autorisasjon.ts`. Tilfellene står i tabellen TL-01 til
 * TL-23 (`docs/vedtaksregister/vurdering-naar-catenda-ikke-svarer-2026-12-23.md`).
 */

import type { Part as Rolle } from '../kjerne/typer.ts';
import { catendaId, type Catenda, type Kontraktsteam } from './autorisasjon.ts';
import { CatendaAvvisning } from './catenda.ts';
import { sql, utenKontekst, type Pool } from './datalag.ts';
import { loggAdvarsel, loggFeil, loggInfo, medLoggkontekst, type Loggmottaker } from './logg.ts';
import { startLoekke, type Loekke } from './loekke.ts';
import { FORSOEK_VED_UAVKLART, hentemerke, oversett, UavklartRekkefoelge } from './medlemskap.ts';

const POLLEINTERVALL_MS = 10_000;
/** Med en runde hvert tiende sekund begynner neste henting innen fem minutter. */
const HENTES_ETTER_S = 290;
/** Så gammelt er forsøket når jobben ikke går, og da henter forespørselen lista selv. */
const JOBBEN_STAAR_ETTER_S = 360;
/** Så lenge gjelder svaret for en som ikke står i lista, før Catenda spørres igjen. */
const MELLOM_OPPSLAG_S = 30;
/** Den eldste lista partene kan bruke (DL-U21 punkt 2). */
export const ELDSTE_LISTE_S = 72 * 3600;
const VARSEL_OM_ALDER_S = 3600;
const LEASETID_S = 120;
const SAMTIDIGE_PROSJEKTER = 4;

/** Lista er for gammel, eller personen står ikke i den og Catenda svarer ikke. */
export class TeamtilhoerighetUkjent extends Error {
  readonly forGammel: boolean;
  constructor(forGammel: boolean) {
    super(
      forGammel
        ? 'Løsningen har ikke fått svar fra Catenda på over 72 timer, og vet derfor ikke sikkert hvem som er med i teamene. Ingenting kan vises eller sendes før Catenda svarer igjen. Haster det å varsle, må du gjøre det på en annen måte.'
        : 'Catenda svarer ikke, og løsningen kan derfor ikke kontrollere hvilket team du er med i. Prøv igjen om noen minutter. Haster det å varsle, må du gjøre det på en annen måte.'
    );
    this.forGammel = forGammel;
  }
}

interface Kobling {
  prosjekt: string;
  catendaProsjekt: string;
}

type Teamoppslag = Pick<Catenda, 'teammedlemmer'>;
type Teamsvar = { teamId: string; subjekter: string[] };

/**
 * Svarene fra Catenda for teamene. Et team Catenda ikke finner, er tomt når Catenda svarer for
 * alle de andre (TL-15). Ellers har det ikke noe svar.
 */
async function spoerCatenda(
  catenda: Teamoppslag,
  { prosjekt, catendaProsjekt }: Kobling,
  team: readonly string[]
): Promise<{ svar: Teamsvar[]; feilet: boolean }> {
  const svar: Teamsvar[] = [];
  const finnesIkke: string[] = [];
  let feilet = false;
  const uten = (teamId: string, feil: unknown) => {
    feilet = true;
    loggFeil('Medlemmene i et team kunne ikke hentes fra Catenda', feil, 'error', {
      prosjekt_id: prosjekt,
      team_id: teamId,
      ...(feil instanceof CatendaAvvisning ? { statuskode: feil.status } : {}),
    });
  };
  await Promise.all(
    team.map(async (teamId) => {
      try {
        const medlemmer = await catenda.teammedlemmer(catendaProsjekt, teamId);
        if (!medlemmer) return void finnesIkke.push(teamId);
        const subjekter = [...medlemmer].map(catendaId);
        if (subjekter.includes(null)) throw new Error('Et medlem i teamet har en ugyldig ID');
        svar.push({ teamId, subjekter: [...new Set(subjekter as string[])] });
      } catch (feil) {
        uten(teamId, feil);
      }
    })
  );
  const tomme = svar.length > 0 && !feilet;
  for (const teamId of finnesIkke)
    if (tomme) svar.push({ teamId, subjekter: [] });
    else uten(teamId, new CatendaAvvisning(404));
  return { svar, feilet };
}

/** Henter lista fra Catenda og lagrer den. Sann når alle teamene fikk svar og lista er lagret. */
async function hentOgLagre(
  db: Pool,
  catenda: Teamoppslag,
  kobling: Kobling,
  team: readonly string[]
): Promise<boolean> {
  for (let forsoek = 1; forsoek <= FORSOEK_VED_UAVKLART; forsoek++) {
    const foer = await hentemerke(db);
    const { svar, feilet } = await spoerCatenda(catenda, kobling, team);
    const etter = await hentemerke(db);
    const lagret = await utenKontekst(db)
      .input('prosjekt', sql.NVarChar(4000), kobling.prosjekt)
      .input('catenda_prosjekt', sql.UniqueIdentifier, kobling.catendaProsjekt)
      .input(
        'svar',
        sql.NVarChar(sql.MAX),
        JSON.stringify(svar.map(({ teamId, subjekter }) => ({ team_id: teamId, subjekter })))
      )
      .input('hentet', sql.DateTime2(3), foer.hentet)
      .input('hentemerke_foer', sql.BigInt, foer.merke)
      .input('hentemerke_etter', sql.BigInt, etter.merke)
      .input('feilet', sql.Bit, feilet)
      .output('uavklart', sql.Bit)
      .output('lagt_til', sql.Int)
      .output('fjernet', sql.Int)
      .output('feilet_foer', sql.Bit)
      .execute('koe_api.lagre_teamliste');
    const { uavklart, lagt_til, fjernet, feilet_foer } = lagret.output;
    if (lagt_til || fjernet)
      loggInfo('Lista over teamene er endret', {
        prosjekt_id: kobling.prosjekt,
        lagt_til,
        fjernet,
      });
    if (uavklart) continue;
    if (feilet_foer && !feilet)
      loggInfo('Lista over teamene kan hentes igjen', { prosjekt_id: kobling.prosjekt });
    return !feilet;
  }
  throw new UavklartRekkefoelge('Lista over teamene ble hentet samtidig med en annen hver gang');
}

/** Hentingene som pågår, per base og kobling, så samtidige forespørsler deler én. */
const hentinger = new WeakMap<Pool, Map<string, Promise<boolean>>>();

/** Henter og lagrer lista for prosjektet. Usann, og logget, når den ikke ble hentet eller lagret. */
function hentTeamliste(
  db: Pool,
  catenda: Teamoppslag,
  kobling: Kobling,
  team: readonly string[]
): Promise<boolean> {
  let iBasen = hentinger.get(db);
  if (!iBasen) hentinger.set(db, (iBasen = new Map()));
  const paagaar = iBasen;
  const noekkel = JSON.stringify([kobling.prosjekt, kobling.catendaProsjekt, [...team].sort()]);
  let henting = paagaar.get(noekkel);
  if (!henting) {
    henting = hentOgLagre(db, catenda, kobling, team)
      .catch((feil: unknown) => {
        loggFeil('Lista over teamene kunne ikke lagres', oversett(feil), 'error', {
          prosjekt_id: kobling.prosjekt,
        });
        return false;
      })
      .finally(() => paagaar.delete(noekkel));
    paagaar.set(noekkel, henting);
  }
  return henting;
}

interface Tilstand {
  alder_sekunder: string | number | null;
  forsoekt_sekunder: string | number | null;
  feilet: boolean;
  nytt_team: boolean;
}

interface Lest {
  team: Record<Rolle, Set<string>>;
  treff: [Rolle, string][];
  /** Alderen på det eldste svaret, eller `null` når lista ikke er hentet for koblingen. */
  alder: number | null;
  forsoekt: number | null;
  feilet: boolean;
  nyttTeam: boolean;
}

async function les(db: Pool, aktor: string, prosjekt: string, godkjenner: boolean): Promise<Lest> {
  const svar = await utenKontekst(db)
    .input('aktor', sql.UniqueIdentifier, aktor)
    .input('prosjekt', sql.NVarChar(4000), prosjekt)
    .input('godkjenner', sql.Bit, godkjenner)
    .execute('koe_api.teamtilhoerighet');
  const [rader, [tilstand]] = svar.recordsets as unknown as [
    { team: string; side: Rolle; er_medlem: boolean }[],
    Tilstand[],
  ];
  const team: Lest['team'] = { TE: new Set(), BH: new Set() };
  for (const rad of rader) team[rad.side].add(rad.team);
  const tall = (verdi: string | number | null | undefined) =>
    verdi == null ? null : Number(verdi);
  return {
    team,
    treff: rader.filter((r) => r.er_medlem).map((r) => [r.side, r.team]),
    alder: tall(tilstand?.alder_sekunder),
    forsoekt: tall(tilstand?.forsoekt_sekunder),
    feilet: tilstand?.feilet ?? false,
    nyttTeam: tilstand?.nytt_team ?? false,
  };
}

/** Når aldersvarselet sist ble skrevet for prosjektet, i millisekunder. */
const sisteVarsel = new Map<string, number>();

function varsleOmAlder(prosjekt: string, alder: number | null): void {
  if (alder === null || alder < VARSEL_OM_ALDER_S) return;
  const naa = Date.now();
  if (naa - (sisteVarsel.get(prosjekt) ?? -Infinity) < VARSEL_OM_ALDER_S * 1000) return;
  sisteVarsel.set(prosjekt, naa);
  loggAdvarsel('Lista over teamene fra Catenda er utdatert', {
    prosjekt_id: prosjekt,
    alder_sekunder: alder,
  });
}

/**
 * Prosjektets kontraktsteam, og de aktøren står i etter den siste lista. Teamene er tomme for en
 * part uten aktivt medlemskap eller med leserollen.
 *
 * Lista hentes først når jobben ikke har gått, når driften har registrert et nytt team, og når
 * aktøren ikke står i den eller den er for gammel. De to siste prøves høyst én gang per
 * `MELLOM_OPPSLAG_S` for prosjektet, så én person ikke kan utløse et oppslag per kall. Med
 * `endelig` hentes lista alltid når aktøren ikke står i den, fordi kalleren ikke prøver igjen.
 *
 * @throws TeamtilhoerighetUkjent når lista er eldre enn 72 timer eller aldri er hentet, og når en
 * part ikke står i den og Catenda ikke svarte for alle teamene
 */
export async function teamtilhoerighet(
  db: Pool,
  catenda: Teamoppslag,
  aktor: string,
  kobling: Kobling,
  { godkjenner = false, endelig = false }: { godkjenner?: boolean; endelig?: boolean } = {}
): Promise<{ team: Kontraktsteam; treff: [Rolle, string][] }> {
  const { prosjekt } = kobling;
  let lest = await les(db, aktor, prosjekt, godkjenner);
  const alle = [...lest.team.TE, ...lest.team.BH];
  if (!alle.length) return lest;
  const forGammel = ({ alder }: Lest) => alder === null || alder > ELDSTE_LISTE_S;
  const { forsoekt } = lest;
  const uavklart = !lest.treff.length || forGammel(lest);
  let hentet = true;
  if (
    forsoekt === null ||
    forsoekt > JOBBEN_STAAR_ETTER_S ||
    lest.nyttTeam ||
    (uavklart && (endelig || forsoekt >= MELLOM_OPPSLAG_S))
  ) {
    hentet = await hentTeamliste(db, catenda, kobling, alle);
    lest = await les(db, aktor, prosjekt, godkjenner);
  }
  varsleOmAlder(prosjekt, lest.alder);
  if (forGammel(lest)) throw new TeamtilhoerighetUkjent(lest.alder !== null);
  if (!godkjenner && !lest.treff.length && (!hentet || lest.feilet))
    throw new TeamtilhoerighetUkjent(false);
  return lest;
}

interface Teamoppdrag {
  prosjekt: string;
  catenda_prosjekt: string;
  lease: string;
  team: string;
}

/**
 * Henter lista for det prosjektet det er lengst siden, når tiden er inne. Leasen fra basen gjør
 * at bare én instans henter. Usann når ingen prosjekter venter.
 */
export async function hentNesteTeamliste(db: Pool, catenda: Teamoppslag): Promise<boolean> {
  const svar = await utenKontekst(db)
    .input('intervall_sekunder', sql.Int, HENTES_ETTER_S)
    .input('leasetid_sekunder', sql.Int, LEASETID_S)
    .execute<Teamoppdrag>('koe_api.neste_teamliste');
  const oppdrag = svar.recordset[0];
  if (!oppdrag) return false;
  const { prosjekt, catenda_prosjekt: catendaProsjekt, lease } = oppdrag;
  const team = (JSON.parse(oppdrag.team) as { team_id: string }[]).map((t) => t.team_id);
  await hentTeamliste(db, catenda, { prosjekt, catendaProsjekt }, team);
  await utenKontekst(db)
    .input('lease', sql.UniqueIdentifier, lease)
    .execute('koe_api.slipp_arbeidslease');
  return true;
}

/** Henter listene jevnlig, i en egen løkke, så en lang levering ikke forsinker den. */
export function startTeamhenting(
  avh: { datalag: Pool; catenda: Teamoppslag; logg?: Loggmottaker },
  intervallMs = POLLEINTERVALL_MS
): Loekke {
  return startLoekke(
    async (stoppet) => {
      const arbeider = async () => {
        while (
          !stoppet() &&
          (await medLoggkontekst(() => hentNesteTeamliste(avh.datalag, avh.catenda)))
        );
      };
      const utfall = await Promise.allSettled(
        Array.from({ length: SAMTIDIGE_PROSJEKTER }, arbeider)
      );
      for (const u of utfall)
        if (u.status === 'rejected')
          loggFeil('Lista over teamene kunne ikke hentes', u.reason, 'error');
    },
    intervallMs,
    avh.logg
  );
}
