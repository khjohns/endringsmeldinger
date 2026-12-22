/**
 * Tilgangskontrollen i samme rekkefølge og med samme svar som Flask, mot
 * SQL Server (#658):
 * - `require_auth` (`lib/auth/session.py`): sesjonen med `koe_api.les_sesjon`,
 *   og CSRF inne i autentiseringen;
 * - `require_project_access` (`lib/auth/project_access.py`): koblingen med
 *   `koe_api.prosjektkobling`, alderen på medlemslisten, aktivt medlemskap med
 *   `koe_api.prosjektmedlemskap`, `prosjekt_id` i nyttelasten og hver sak det
 *   vises til med `koe_api.saker_i_prosjektet`, uavhengig av siden (#1106);
 * - `require_contract_role` (`lib/auth/contract_role.py`) og
 *   `AuthService.contract_membership`: kontraktssiden fra
 *   `koe_api.kontraktsteam` og teammedlemskapet i Catenda.
 *
 * Catenda står bak grensesnittet `Catenda`. Er medlemslisten ikke fersk, hentes
 * den på nytt fra Catenda-prosjektet i koblingen kontrollen alt har lest
 * (`synkroniserKobling()`). Ved synkroniseringsfeil brukes den lagrede medlemslisten
 * for den samme koblingen (B-04 punkt 4).
 */

import { kjenteLoggfelter, loggAdvarsel, loggFeil } from './logg.ts';
import type { IncomingMessage } from 'node:http';
import type { Part as Rolle } from '../kjerne/typer.ts';
import type { Bruker } from './bruker.ts';
import {
  gyldigProsjektId,
  sql,
  transaksjon,
  utenKontekst,
  type Kontekst,
  type Pool,
} from './datalag.ts';
import {
  FeilCatendaProsjekt,
  oversett,
  lesKobling,
  prosjektkobling,
  synkroniserKobling,
  synkroniserMedlemskap,
  type Hentemerker,
  type Medlem,
  type Synkronisering,
} from './medlemskap.ts';
import { lesSesjon, type Sesjon } from './sesjon.ts';
import { likeIKonstantTid } from './sjekksum.ts';

export { type Bruker } from './bruker.ts';

export interface Catenda {
  /** Medlemmene i Catenda-prosjektet, hentet med integrasjonens eget token (`AuthService.sync`). */
  medlemmer(catendaProsjektId: string): Promise<Medlem[]>;
  /** Subjektene i et Catenda-team. */
  teammedlemmer(catendaProsjektId: string, teamId: string): Promise<Set<string>>;
}

/** Et svar som avslutter forespørselen før ruta. */
export class Nektet extends Error {
  readonly status: number;
  readonly kropp: Record<string, unknown>;

  constructor(status: number, error: string, message: string) {
    super(message);
    this.status = status;
    this.kropp = { success: false, error, message };
  }
}

const PROSJEKTROLLER: Record<string, number> = { viewer: 0, member: 1, admin: 2 };

/** `catenda_id` i `lib/auth/domain.py`: UUID-en som 32 små heksadesimaler, ellers `null`. */
export function catendaId(verdi: unknown): string | null {
  if (typeof verdi !== 'string') return null;
  const hex = verdi
    .trim()
    .toLowerCase()
    .replace(/^urn:uuid:/, '')
    .replace(/^\{(.*)\}$/, '$1')
    .replaceAll('-', '');
  return /^[0-9a-f]{32}$/.test(hex) ? hex : null;
}

/** Samme UUID i formen 8-4-4-4-12 med små bokstaver, som BCF og basen bruker, ellers `null` (#906). */
export function uuidMedBindestreker(verdi: unknown): string | null {
  return catendaId(verdi)?.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') ?? null;
}

export function informasjonskapsel(foresporsel: IncomingMessage, navn: string): string {
  for (const del of (foresporsel.headers.cookie ?? '').split(';')) {
    const [nokkel, ...verdi] = del.trim().split('=');
    if (nokkel !== navn) continue;
    try {
      return decodeURIComponent(verdi.join('='));
    } catch {
      return '';
    }
  }
  return '';
}

export const sesjonsnavn = () =>
  process.env.APP_ENV === 'development' ? 'koe_session' : '__Host-koe_session';

/** `require_auth`, med sesjonen og kapselverdien for inngangene som trenger dem. */
export async function krevSesjon(
  db: Pool,
  foresporsel: IncomingMessage
): Promise<{ sesjon: Sesjon; token: string }> {
  const token = informasjonskapsel(foresporsel, sesjonsnavn());
  let sesjon: Sesjon | null = null;
  try {
    if (token) sesjon = await lesSesjon(db, token);
  } catch {
    throw new Nektet(503, 'AUTH_UNAVAILABLE', 'Innlogging er midlertidig utilgjengelig.');
  }
  if (!sesjon) throw new Nektet(401, 'UNAUTHORIZED', 'Du må logge inn.');
  kjenteLoggfelter({ aktor_id: sesjon.bruker.id });
  // Inne i autentiseringen, som i Flask: en utlogget bruker skal få 401, ikke 403.
  const metode = foresporsel.method ?? 'GET';
  const csrf = foresporsel.headers['x-csrf-token'];
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(metode) &&
    !(typeof csrf === 'string' && csrf && likeIKonstantTid(csrf, sesjon.csrfToken))
  ) {
    throw new Nektet(403, 'CSRF validation failed', 'Prøv igjen.');
  }
  return { sesjon, token };
}

/** `require_auth`. */
export async function krevInnlogging(db: Pool, foresporsel: IncomingMessage): Promise<Bruker> {
  return (await krevSesjon(db, foresporsel)).sesjon.bruker;
}

interface Medlemskap {
  rolle: string;
  leserolle: boolean;
  /** Er kontrakten inaktiv, leser medlemmene som før, og basen avviser handlingene (DL-U17 punkt 10). */
  kontraktAktiv: boolean;
  /** I `catendaId()`-formen. */
  subjekt: string;
}

interface Prosjektoppsett {
  catendaProsjekt: string;
  kontraktAktiv: boolean;
}

/** Synkroniseringen uten tidspunktet for hentingen, som blir her (#638 punkt 2). */
export type Synkroniseringsutfall = Omit<Synkronisering, 'hentet'>;

export interface Prosjekttilgang {
  prosjektId: string;
  /** `app_users.id` for brukeren tilgangen er avgjort for. */
  aktor: string;
  rolle: string;
  oppsett: Prosjektoppsett;
  medlemskap: Medlemskap;
  /**
   * Synkroniseringen denne forespørselen gjorde fordi listen var for gammel, så
   * en inngang som selv synkroniserer, ikke henter på nytt (#825 punkt 7).
   * Fraværende når listen var fersk, eller når forespørselen ventet på en
   * henting en annen hadde startet.
   */
  synkronisert?: Synkroniseringsutfall;
  /** Synkroniseringen feilet, og tilgangen er avgjort mot den lagrede listen (B-04 punkt 4). */
  synkroniseringFeilet?: true;
}

const ENKELTREFERANSER = new Set(['sak_id', 'sakId', 'koe_sak_id', 'relatert_sak_id']);
const FLERREFERANSER = new Set([
  // EO-U49 punkt 5: KOE-sakene endringsordren omfatter (`utstede_endringsordre`).
  'omfatter',
  'koe_sak_ids',
  'avslatte_sak_ids',
  'avslatte_fristkrav',
  'relaterte_koe_saker',
]);

const ugyldigSaksreferanse = (melding: string) => new Nektet(400, 'UGYLDIG_FORESPOERSEL', melding);

/** `referenced_case_ids`: sakene en nyttelast viser til, på alle nivåer. */
export function sakerDetVisesTil(verdi: unknown): Set<string> {
  const saker = new Set<string>();
  // Uten rekursjon, så en dypt nestet nyttelast ikke sprenger stakken.
  const igjen = [verdi];
  while (igjen.length) {
    const v = igjen.pop();
    if (Array.isArray(v)) {
      igjen.push(...v);
    } else if (typeof v === 'object' && v !== null) {
      for (const [nokkel, del] of Object.entries(v)) {
        if (ENKELTREFERANSER.has(nokkel) && del !== null && del !== undefined) {
          if (typeof del !== 'string') throw ugyldigSaksreferanse(`${nokkel} må være en streng.`);
          saker.add(del);
        } else if (FLERREFERANSER.has(nokkel)) {
          if (!Array.isArray(del) || del.some((s) => typeof s !== 'string'))
            throw ugyldigSaksreferanse(`${nokkel} må være en liste med strenger.`);
          for (const s of del) saker.add(s);
        } else if (typeof del === 'object' && del !== null) {
          igjen.push(del);
        }
      }
    }
  }
  return saker;
}

function medlemskapsalder(): number {
  const sekunder = Number(process.env.AUTH_MEMBERSHIP_MAX_AGE_SECONDS || '900');
  if (!(Number.isSafeInteger(sekunder) && sekunder >= 60 && sekunder <= 3600))
    throw new Error('Membership cache lifetime must be 60–3600 seconds');
  return sekunder;
}

async function prosjektoppsett(db: Pool, prosjektId: string): Promise<Prosjektoppsett | null> {
  return lesKobling(db, prosjektId);
}

/**
 * Når listen for prosjektet ble hentet, og alderen i sekunder etter basens klokke,
 * minst 0 (B-04 punkt 4). `null` når ingen liste fra det koblede Catenda-prosjektet
 * er skrevet. Bare tilgangskontrollen leser den, etter at koblingen er
 * kontrollert (#638 punkt 2); eksportert for testene.
 *
 * @throws UgyldigProsjekt
 */
export async function medlemslistensAlder(
  pool: Pool,
  prosjekt: string
): Promise<{ hentet: Date; alderSekunder: number } | null> {
  try {
    const svar = await utenKontekst(pool)
      .input('prosjekt', sql.NVarChar(4000), prosjekt)
      .execute<{ hentet: Date; alder_sekunder: string | number }>('koe_api.medlemsliste_alder');
    const rad = svar.recordset[0];
    return rad ? { hentet: rad.hentet, alderSekunder: Number(rad.alder_sekunder) } : null;
  } catch (feil) {
    throw oversett(feil);
  }
}

/** Hentingene fra Catenda som pågår, per base og kobling, så samtidige forespørsler deler én (#726 punkt 3). */
const hentinger = new WeakMap<Pool, Map<string, Promise<Synkronisering | null>>>();

/** Når aldersvarselet sist ble skrevet for prosjektet, i millisekunder. */
const sisteVarsel = new Map<string, number>();

/** Alderen i sekunder som gir driftsvarselet, eller `null` når varselet ikke er satt opp. */
function varselgrense(): number | null {
  const verdi = process.env.AUTH_MEMBERSHIP_ALERT_AGE_SECONDS;
  if (!verdi) return null;
  const grense = Number(verdi);
  if (!(Number.isSafeInteger(grense) && grense > 0))
    throw new Error('AUTH_MEMBERSHIP_ALERT_AGE_SECONDS må være et positivt heltall');
  return grense;
}

/**
 * Variablene for medlemslisten som har en ugyldig verdi, for oppstarten, så en feil i
 * oppsettet ikke først viser seg ved et senere oppslag (#2262).
 */
export function ugyldigMedlemslisteoppsett(): string[] {
  const ugyldig: string[] = [];
  for (const [variabel, les] of [
    ['AUTH_MEMBERSHIP_MAX_AGE_SECONDS', medlemskapsalder],
    ['AUTH_MEMBERSHIP_ALERT_AGE_SECONDS', varselgrense],
  ] as const)
    try {
      les();
    } catch {
      ugyldig.push(variabel);
    }
  return ugyldig;
}

/** Høyst ett varsel per prosjekt per terskel, så et langt brudd ikke fyller loggen. */
function varsleOmMedlemslistensAlder(prosjekt: string, alder: number): void {
  const grense = varselgrense();
  if (grense === null) return;
  const naa = Date.now();
  if (alder >= grense && naa - (sisteVarsel.get(prosjekt) ?? -Infinity) >= grense * 1000) {
    sisteVarsel.set(prosjekt, naa);
    loggAdvarsel('Medlemslisten fra Catenda er utdatert', {
      prosjekt_id: prosjekt,
      alder_sekunder: alder,
    });
  }
}

/**
 * `AuthService.ensure_fresh` for et registrert prosjekt: synkroniser når listen
 * fra det koblede Catenda-prosjektet mangler eller er for gammel. Alderen røper
 * om prosjektet er koblet og når listen ble hentet, så den leses bare her, før
 * medlemskapet er avgjort, og gis aldri videre (#638 punkt 2).
 *
 * `catendaProsjekt` er koblingen tilgangskontrollen alt har lest, så listen og
 * teamene kommer fra samme Catenda-prosjekt (#726 punkt 2). Etter
 * synkroniseringen godtas listen når den er hentet samtidig med eller etter
 * hentingen det ble ventet på, uansett hvor lenge hentingen og låsen tok
 * (#858 punkt 1). Er det ingen slik liste, kaster den, også når en annen skrev
 * først (#707, kommentar a).
 *
 * Returnerer utfallet av en vellykket synkronisering når forespørselen startet
 * den. Ved synkroniseringsfeil kan forespørselen fortsette hvis den samme koblingen
 * fortsatt har en lagret liste (B-04 punkt 4, DL-U10), og da returneres
 * `'synkronisering_feilet'`. Aldersvarselet gjelder listen som brukes: en fersk nok
 * liste eller den lagrede etter en feil, ikke en som nettopp ble hentet.
 */
async function oppdaterMedlemslisten(
  db: Pool,
  catenda: Catenda,
  prosjekt: string,
  catendaProsjekt: string
): Promise<Synkroniseringsutfall | 'synkronisering_feilet' | null> {
  const sist = await medlemslistensAlder(db, prosjekt);
  if (sist !== null && sist.alderSekunder < medlemskapsalder()) {
    varsleOmMedlemslistensAlder(prosjekt, sist.alderSekunder);
    return null;
  }
  let iBasen = hentinger.get(db);
  if (!iBasen) hentinger.set(db, (iBasen = new Map()));
  const noekkel = JSON.stringify([prosjekt, catendaProsjekt]);
  let henting = iBasen.get(noekkel);
  const egen = !henting;
  if (!henting) {
    const paagaar = iBasen;
    henting = synkroniserKobling(db, { prosjekt, catendaProsjekt }, (c) => catenda.medlemmer(c))
      .catch((feil: unknown) => {
        if (feil instanceof FeilCatendaProsjekt) throw feil;
        loggFeil('Medlemslisten fra Catenda kunne ikke synkroniseres', feil);
        return null;
      })
      .finally(() => paagaar.delete(noekkel));
    iBasen.set(noekkel, henting);
  }
  const synkronisering = await henting;
  if (synkronisering === null) {
    if ((await prosjektkobling(db, prosjekt)) !== catendaProsjekt)
      throw new Error('Koblingen til Catenda ble endret mens medlemslisten ble hentet');
    const lagret = await medlemslistensAlder(db, prosjekt);
    if (lagret === null) throw new Error('Det finnes ingen lagret medlemsliste for koblingen');
    varsleOmMedlemslistensAlder(prosjekt, lagret.alderSekunder);
    return 'synkronisering_feilet';
  }
  const etter = await medlemslistensAlder(db, prosjekt);
  if (etter === null || etter.hentet.getTime() < synkronisering.hentet.getTime())
    throw new Error('Medlemslisten er ikke fersk etter synkroniseringen');
  if (!egen) return null;
  const { skrevet, medlemmer, deaktivert } = synkronisering;
  return { skrevet, medlemmer, deaktivert };
}

/** Som `oppdaterMedlemslisten()`, med koblingen lest her. */
async function ferskeMedlemmer(db: Pool, catenda: Catenda, prosjektId: string): Promise<void> {
  const oppsett = await prosjektoppsett(db, prosjektId);
  if (!oppsett) throw new Error('Prosjektet har ingen aktiv kobling');
  await oppdaterMedlemslisten(db, catenda, prosjektId, oppsett.catendaProsjekt);
}

/**
 * `ferskeMedlemmer()` for hvert av prosjektene, samtidig. For lista over brukerens
 * prosjekter (#724 punkt 3 og 5).
 */
export async function ferskeProsjekter(
  db: Pool,
  catenda: Catenda,
  prosjekter: string[]
): Promise<void> {
  await Promise.all(prosjekter.map((p) => ferskeMedlemmer(db, catenda, p)));
}

/**
 * Konteksten for radsikkerheten i en lesing eller skriving: aktøren, prosjektet og siden med
 * teamet når det er entydig (DL-U4). Uten side leser bare leserollen (DL-U15); lesefilteret i
 * basen krever det (#1056). Hver inngang bygger konteksten her (#2765).
 */
export function sesjonskontekst(
  aktor: string,
  prosjektId: string,
  side: Pick<Kontraktstilgang, 'rolle' | 'teamId'>
): Kontekst & { side: Rolle };
export function sesjonskontekst(
  aktor: string,
  prosjektId: string,
  side: Pick<Kontraktstilgang, 'rolle' | 'teamId'> | null
): Kontekst;
export function sesjonskontekst(
  aktor: string,
  prosjektId: string,
  side: Pick<Kontraktstilgang, 'rolle' | 'teamId'> | null
): Kontekst {
  return {
    aktor,
    prosjekt: prosjektId,
    ...(side ? { side: side.rolle } : {}),
    ...(side?.teamId ? { team: side.teamId } : {}),
  };
}

/**
 * Sakene blant `saker` som er i prosjektet, uavhengig av siden (#1106): `koe_api.saker_i_prosjektet`
 * med aktøren og prosjektet i konteksten, så grensen avgjøres før kontraktsrollen, som i Flask.
 */
async function sakerIProsjektet(
  db: Pool,
  bruker: Bruker,
  prosjektId: string,
  saker: Set<string>
): Promise<Set<string>> {
  if (!saker.size) return new Set();
  const rader = await transaksjon(db, sesjonskontekst(bruker.id, prosjektId, null), (foresp) =>
    foresp()
      .input('saker', sql.NVarChar(sql.MAX), JSON.stringify([...saker]))
      .execute<{ sak_id: string; prosjekt_id: string }>('koe_api.saker_i_prosjektet')
  );
  return new Set(
    rader.recordset
      .filter((r) => r.prosjekt_id === prosjektId && saker.has(r.sak_id))
      .map((r) => r.sak_id)
  );
}

/** Stien har verken sak eller prosjekt, som opprettelsen av en sak. */
export const UTEN_STI = Object.freeze({ utenSti: true } as const);

/**
 * Saken eller prosjektet i URL-en, eller `UTEN_STI`. Et objekt med navngitte felt,
 * så kompilatoren fanger en ombytting (#763 punkt 4), og ingen tom verdi, så en
 * rute ikke slipper kontrollen av stien ved å utelate den (#763, 17.10).
 */
export type FraSti = { sakId: string } | { prosjektId: string } | typeof UTEN_STI;

const ingenTilgang = () => new Nektet(403, 'FORBIDDEN', 'Du har ikke tilgang.');

/** Prosjektet i `X-Project-ID`. Uten et gyldig hode er prosjektet ukjent, og svaret er 403 (CLAUDE.md). */
function prosjektFraHodet(foresporsel: IncomingMessage): string {
  const hode = foresporsel.headers['x-project-id'];
  if (!gyldigProsjektId(hode)) throw ingenTilgang();
  return hode;
}

/**
 * En `Nektet` går videre. Ellers logges årsaken, og svaret sier bare at tilgangen ikke kunne
 * bekreftes, som ruteren i `app.ts` (#867 punkt 1).
 */
export function utilgjengelig(hva: string, feil: unknown): never {
  if (feil instanceof Nektet) throw feil;
  loggFeil(hva, feil);
  throw new Nektet(503, 'ACCESS_UNAVAILABLE', 'Tilgang kunne ikke bekreftes. Prøv igjen senere.');
}

/**
 * `require_project_access(min_role)`. `fraSti` er saken eller prosjektet i URL-en;
 * prosjektet må være prosjektet i `X-Project-ID`. `nyttelast` er JSON-kroppen,
 * eller `{}` uten kropp. `kontraktsside` avgjør siden etter prosjektgrensen, som i Flask
 * (#1106).
 */
export async function krevProsjekttilgang(
  db: Pool,
  catenda: Catenda,
  foresporsel: IncomingMessage,
  bruker: Bruker,
  minsteRolle: 'viewer' | 'member' | 'admin',
  nyttelast: unknown,
  fraSti: FraSti,
  kontraktsside: (tilgang: Prosjekttilgang) => Promise<Kontraktstilgang | null> = async () => null
): Promise<Prosjekttilgang & { side: Kontraktstilgang | null }> {
  const prosjektId = prosjektFraHodet(foresporsel);
  // Ellers kunne stien vise et annet prosjekt enn det tilgangen er avgjort for (#724 punkt 1).
  if ('prosjektId' in fraSti && fraSti.prosjektId !== prosjektId) throw ingenTilgang();
  try {
    const oppsett = await prosjektoppsett(db, prosjektId);
    if (!oppsett) throw ingenTilgang();
    kjenteLoggfelter({ prosjekt_id: prosjektId });
    const synkronisert = await oppdaterMedlemslisten(
      db,
      catenda,
      prosjektId,
      oppsett.catendaProsjekt
    );
    const medlemskap = await prosjektmedlemskap(db, bruker.id, prosjektId);
    const rolle = medlemskap ? (medlemskap.leserolle ? 'viewer' : medlemskap.rolle) : null;
    if (rolle === null || !(rolle in PROSJEKTROLLER)) throw ingenTilgang();
    if (PROSJEKTROLLER[rolle] < PROSJEKTROLLER[minsteRolle]) throw ingenTilgang();
    if (typeof nyttelast !== 'object' || nyttelast === null || Array.isArray(nyttelast))
      throw new Nektet(400, 'UGYLDIG_FORESPOERSEL', 'Kroppen må være et objekt.');
    const kropp = nyttelast as Record<string, unknown>;
    if (
      kropp.prosjekt_id !== undefined &&
      kropp.prosjekt_id !== null &&
      kropp.prosjekt_id !== prosjektId
    )
      throw ingenTilgang();
    const saker = sakerDetVisesTil(kropp);
    const hovedsak = ('sakId' in fraSti ? fraSti.sakId : null) ?? kropp.sak_id ?? kropp.sakId;
    if (typeof hovedsak === 'string' && hovedsak) saker.add(hovedsak);
    const tilgang: Prosjekttilgang = {
      prosjektId,
      aktor: bruker.id,
      rolle,
      oppsett,
      medlemskap: medlemskap!,
      ...(synkronisert === 'synkronisering_feilet'
        ? { synkroniseringFeilet: true }
        : synkronisert
          ? { synkronisert }
          : {}),
    };
    // Prosjektgrensen gjelder hver sak det vises til, også klientoppgitte relasjoner (RV-07).
    const iProsjektet = await sakerIProsjektet(db, bruker, prosjektId, saker);
    for (const sakId of saker) if (!iProsjektet.has(sakId)) throw ingenTilgang();
    return { ...tilgang, side: await kontraktsside(tilgang) };
  } catch (feil) {
    utilgjengelig('Prosjekttilgangen kunne ikke avgjøres', feil);
  }
}

export interface Kontraktstilgang {
  rolle: Rolle;
  teamId: string | null;
  /**
   * Prosjektets kontraktsteam per side, slik siden ble avgjort av. `koe_api.opprett_sak`
   * avviser saken når kontraktsteamene i basen er andre (DL-U4, #877 p30).
   */
  kontraktsteam: Kontraktsteam;
}

/** Prosjektets kontraktsteam per side, i `catendaId`-formen. */
export type Kontraktsteam = Record<Rolle, ReadonlySet<string>>;

/** Siden og teamet, eller `null` uten entydig side. Oppslaget som feiler, gir 503. */
async function lesKontraktsside(
  db: Pool,
  catenda: Catenda,
  tilgang: Prosjekttilgang
): Promise<Kontraktstilgang | null> {
  let funnet: [Rolle | null, string | null, Kontraktsteam | null];
  try {
    funnet = await kontraktsside(db, catenda, tilgang);
  } catch {
    throw new Nektet(503, 'CONTRACT_ACCESS_UNAVAILABLE', 'Teamtilknytning kunne ikke bekreftes.');
  }
  return somKontraktstilgang(funnet);
}

/** Meldingen i 403-svaret når `kontraktsside` ikke gir én entydig side. */
export const UTEN_KONTRAKTSSIDE =
  'Du kan ikke handle for totalentreprenøren eller byggherren i dette prosjektet.';

/** `require_contract_role()` med `contract_membership`. Uten entydig side: 403. */
export async function krevKontraktsrolle(
  db: Pool,
  catenda: Catenda,
  tilgang: Prosjekttilgang
): Promise<Kontraktstilgang> {
  const side = await lesKontraktsside(db, catenda, tilgang);
  if (!side) {
    throw new Nektet(403, 'CONTRACT_ROLE_REQUIRED', UTEN_KONTRAKTSSIDE);
  }
  return side;
}

/**
 * Lesing av saker og brev (DL-U15): et medlem med leserolle leser uten side (`null`),
 * ellers kreves siden som for `krevKontraktsrolle`.
 */
export async function krevLesing(
  db: Pool,
  catenda: Catenda,
  tilgang: Prosjekttilgang
): Promise<Kontraktstilgang | null> {
  if (tilgang.medlemskap.leserolle) return null;
  return krevKontraktsrolle(db, catenda, tilgang);
}

/** Medlemslisten fra Catenda slik kalleren alt har hentet den, med `hentet` og `merker` fra `hentemerke()` før og etter hentingen. */
export interface HentetMedlemsliste {
  catendaProsjekt: string;
  hentet: Date;
  merker: Hentemerker;
  medlemmer: Medlem[];
}

/**
 * Siden og teamet for en aktør uten sesjon, som forfatteren av en topic (#819), med samme
 * oppslag som `lesKontraktsside` og en medlemsliste som er like fersk som i
 * `krevProsjekttilgang` (B-04). `null` uten aktivt medlemskap i prosjektet eller uten
 * entydig side.
 *
 * `liste` skrives når den lagrede listen mangler eller er for gammel, og når aktøren
 * ikke har medlemskap etter den lagrede listen, så et medlem som er lagt til i Catenda
 * etter siste synkronisering, får siden sin (#963). Catenda kalles her for listen bare
 * når hentingen overlappet hentingen av den lagrede listen, så rekkefølgen er uavklart (#1129).
 */
export async function kontraktssideUtenSesjon(
  db: Pool,
  catenda: Catenda,
  prosjektId: string,
  aktor: string,
  liste: HentetMedlemsliste
): Promise<Kontraktstilgang | null> {
  const oppsett = await prosjektoppsett(db, prosjektId);
  if (!oppsett) return null;
  const sist = await medlemslistensAlder(db, prosjektId);
  const fersk = sist !== null && sist.alderSekunder < medlemskapsalder();
  let medlemskap = fersk ? await prosjektmedlemskap(db, aktor, prosjektId) : undefined;
  if (!medlemskap) {
    const { catendaProsjekt } = liste;
    const { uavklart } = await synkroniserMedlemskap(db, { ...liste, prosjekt: prosjektId });
    if (uavklart)
      await synkroniserKobling(db, { prosjekt: prosjektId, catendaProsjekt }, (c) =>
        catenda.medlemmer(c)
      );
    medlemskap = await prosjektmedlemskap(db, aktor, prosjektId);
  }
  if (!medlemskap) return null;
  return somKontraktstilgang(
    await kontraktsside(db, catenda, {
      prosjektId,
      aktor,
      rolle: medlemskap.rolle,
      oppsett,
      medlemskap,
    })
  );
}

async function prosjektmedlemskap(
  db: Pool,
  aktor: string,
  prosjektId: string
): Promise<Medlemskap | undefined> {
  const svar = await utenKontekst(db)
    .input('aktor', sql.UniqueIdentifier, aktor)
    .input('prosjekt', sql.NVarChar(4000), prosjektId)
    .execute<Medlemskap>('koe_api.prosjektmedlemskap');
  return svar.recordset[0];
}

function somKontraktstilgang([rolle, teamId, kontraktsteam]: [
  Rolle | null,
  string | null,
  Kontraktsteam | null,
]): Kontraktstilgang | null {
  return (rolle === 'TE' || rolle === 'BH') && kontraktsteam
    ? { rolle, teamId, kontraktsteam }
    : null;
}

/**
 * Prosjektets kontraktsteam per side, med `koe_api.kontraktsteam`. Tomt uten aktivt medlemskap,
 * og med leserollen når `medLeserolle` er `false`.
 */
async function kontraktsteamene(
  db: Pool,
  aktor: string,
  prosjektId: string,
  medLeserolle: boolean
): Promise<Record<Rolle, Set<string>>> {
  const svar = await utenKontekst(db)
    .input('aktor', sql.UniqueIdentifier, aktor)
    .input('prosjekt', sql.NVarChar(4000), prosjektId)
    .input('med_leserolle', sql.Bit, medLeserolle)
    .execute<{ team: string; side: Rolle }>('koe_api.kontraktsteam');
  const team: Record<Rolle, Set<string>> = { TE: new Set(), BH: new Set() };
  for (const rad of svar.recordset) {
    const id = catendaId(rad.team);
    if (id && rad.side in team) team[rad.side].add(id);
  }
  return team;
}

/** Teamene blant `teamene` subjektet er med i i Catenda, slått opp samtidig (#716 punkt 5). */
async function teamMedSubjektet(
  catenda: Pick<Catenda, 'teammedlemmer'>,
  catendaProsjekt: string,
  subjekt: string,
  teamene: Partial<Record<Rolle, Set<string>>>
): Promise<[Rolle, string][]> {
  const treff = await Promise.all(
    (['TE', 'BH'] as const).flatMap((rolle) =>
      [...(teamene[rolle] ?? [])].map(async (teamId): Promise<[Rolle, string] | null> => {
        const medlemmer = await catenda.teammedlemmer(catendaProsjekt, teamId);
        return [...medlemmer].map(catendaId).includes(subjekt) ? [rolle, teamId] : null;
      })
    )
  );
  return treff.filter((t) => t !== null);
}

/**
 * Siden og teamet. Teamet er ett av prosjektets kontraktsteam på den siden
 * aktøren er på, og `null` når aktøren er med i flere av dem, så det kan
 * settes som `koe_team` (#53, DL-U4).
 */
async function kontraktsside(
  db: Pool,
  catenda: Pick<Catenda, 'teammedlemmer'>,
  { prosjektId, aktor, oppsett, medlemskap }: Prosjekttilgang
): Promise<[Rolle | null, string | null, Kontraktsteam | null]> {
  if (medlemskap.leserolle) return [null, null, null];
  const subjekt = catendaId(medlemskap.subjekt);
  if (!subjekt) return [null, null, null];
  const team = await kontraktsteamene(db, aktor, prosjektId, false);
  if (!team.TE.size || !team.BH.size || [...team.TE].some((t) => team.BH.has(t)))
    return [null, null, null];
  const treff = await teamMedSubjektet(catenda, oppsett.catendaProsjekt, subjekt, team);
  const roller = new Set(treff.map(([r]) => r));
  if (roller.size !== 1) return [null, null, null];
  const lag = new Set(treff.map(([, t]) => t));
  return [[...roller][0], lag.size === 1 ? [...lag][0] : null, team];
}

/**
 * Hvorfor aktøren ikke kan godkjenne i prosjektet, eller `null` når hen kan: prosjektet er
 * ukjent, eller aktøren er medlem og med i et av prosjektets team for totalentreprenøren i
 * Catenda, også med leserollen (kravet 20.10 i #831, punkt 1). Medlemslisten gjøres fersk
 * først. Kan den ikke det, kaster den, også når en lagret liste finnes: en person som
 * er lagt i et team for totalentreprenøren etter siste synkronisering, står ikke i den
 * (B-04 punkt 4, til B-09 er avgjort). Et oppslag som feiler, kaster.
 */
export async function hindringForGodkjenner(
  db: Pool,
  catenda: Catenda,
  aktor: string,
  prosjektId: string
): Promise<'ukjent_prosjekt' | 'te_team' | null> {
  const oppsett = await prosjektoppsett(db, prosjektId);
  // Godkjenneren leser og godkjenner bare når kontrakten er aktiv, også uten medlemskap (GFK-U9).
  if (!oppsett?.kontraktAktiv) return 'ukjent_prosjekt';
  if (
    (await oppdaterMedlemslisten(db, catenda, prosjektId, oppsett.catendaProsjekt)) ===
    'synkronisering_feilet'
  )
    throw new Error('Godkjenneren kan ikke kontrolleres mot en medlemsliste som ikke er fersk');
  const [medlemskap, { TE: te }] = await Promise.all([
    prosjektmedlemskap(db, aktor, prosjektId),
    kontraktsteamene(db, aktor, prosjektId, true),
  ]);
  const subjekt = medlemskap ? catendaId(medlemskap.subjekt) : null;
  if (!subjekt || !te.size) return null;
  const treff = await teamMedSubjektet(catenda, oppsett.catendaProsjekt, subjekt, { TE: te });
  return treff.length ? 'te_team' : null;
}

/** Meldingen når godkjenneren er med i et team for totalentreprenøren i prosjektet. */
export const GODKJENNER_PAA_TE =
  'Du er med i et team for totalentreprenøren i dette prosjektet, og kan ikke godkjenne for byggherren.';

/**
 * Tilgangen til en godkjennerinngang (GFK-U9, del 4 av #831): sesjonen og et aktivt prosjekt i
 * `X-Project-ID`, uten krav om medlemskap. Om aktøren står i kjeden til pakken, avgjør
 * predikatet `koe_sikkerhet.godkjenner` i basen. Konteksten har ingen side, og predikatet
 * slipper da gjennom; derfor avvises her en aktør i et team for totalentreprenøren
 * (`hindringForGodkjenner`). Et oppslag som feiler, gir 503.
 */
export async function krevGodkjennertilgang(
  db: Pool,
  catenda: Catenda,
  foresporsel: IncomingMessage,
  bruker: Bruker
): Promise<{ prosjektId: string }> {
  const prosjektId = prosjektFraHodet(foresporsel);
  let hindring;
  try {
    hindring = await hindringForGodkjenner(db, catenda, bruker.id, prosjektId);
    if (hindring !== 'ukjent_prosjekt') kjenteLoggfelter({ prosjekt_id: prosjektId });
  } catch (feil) {
    utilgjengelig('Tilgangen for godkjenneren kunne ikke avgjøres', feil);
  }
  if (hindring === 'ukjent_prosjekt') throw ingenTilgang();
  if (hindring === 'te_team') throw new Nektet(403, 'FORBIDDEN', GODKJENNER_PAA_TE);
  return { prosjektId };
}
