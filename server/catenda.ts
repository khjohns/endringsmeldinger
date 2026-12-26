/**
 * Catenda-klienten i TS (B-19, #657): OAuth-innloggingen med brukerens token og
 * integrasjonsnøkkelen. Port av `CatendaOAuth` i `backend/lib/auth/catenda_oauth.py`
 * og token-håndteringen i `backend/integrations/catenda/base.py`.
 *
 * Brukertokenet lever bare i forespørselen: kalleren gir det til hvert kall, og
 * klienten holder ingen tilstand. Integrasjonsnøkkelen er et eget objekt med sitt
 * eget token og tar aldri imot et brukertoken. Innloggingsinngangene i `innlogging.ts`
 * bruker OAuth-innloggingen (#659), og tilgangskontrollen bruker integrasjonsnøkkelen
 * gjennom `integrasjonen()` (F0b-5b).
 *
 * Feilmeldingene har aldri med svarkropp, kode eller token fra Catenda.
 */

import { AsyncLocalStorage } from 'node:async_hooks';
import { erObjekt } from '../kjerne/format/skjema.ts';
import type { Sakstype } from '../kjerne/typer.ts';
import { catendaId, uuidMedBindestreker, type Catenda } from './autorisasjon.ts';
import type { Medlem } from './medlemskap.ts';
import { UUID } from './datalag.ts';
import { hemmelighetFraMiljoe } from './hemmelighet.ts';

export const CATENDA = 'https://api.catenda.com';

const SIDESTOERRELSE = 100;
const MAKS_SIDER = 1000;
const SIKKERHETSMARGIN_MS = 300_000;
/** Et brev er tekst og er langt mindre. Grensen hindrer at en annens fil fyller minnet (#3437). */
export const STOERSTE_BREV = 20 * 1024 * 1024;

/** Kroppen i et svar som avvises, leses ikke, og forbindelsen frigjøres. */
async function forkastKropp(svar: Response): Promise<void> {
  await svar.body?.cancel().catch(() => {});
}

/** Kroppen, eller `null` når den er større enn `maks`. Resten leses da ikke. */
async function lesFil(svar: Response, maks: number): Promise<Uint8Array | null> {
  const biter: Uint8Array[] = [];
  let lengde = 0;
  for await (const bit of svar.body ?? []) {
    lengde += bit.byteLength;
    if (lengde > maks) return null;
    biter.push(bit);
  }
  return Buffer.concat(biter);
}

/** Verdien når den er en streng, ellers den tomme strengen. */
const tekst = (verdi: unknown): string => (typeof verdi === 'string' ? verdi : '');

/** Catenda svarte ikke, svarte med feil, eller svaret hadde ikke forventet form. */
export class CatendaUtilgjengelig extends Error {}

/**
 * En endring i Catenda kan ha skjedd: svaret uteble etter at forespørselen kan ha
 * nådd fram, svaret var ingen avvisning (`avvistUtenEndring`), eller et vellykket
 * svar hadde ikke forventet form (invariant 7).
 */
export class UsikkertCatendautfall extends CatendaUtilgjengelig {}

/**
 * Catenda avviste forespørselen, og samme forespørsel blir avvist igjen: en 4xx utenom
 * 401 (tokenet fornyes), 408, 429 og 499 (#778). Jobben parkeres med en gang. En avvisning
 * fra tokenkallet til integrasjonen gjelder oppsettet, ikke jobben, og gir
 * `CatendaUtilgjengelig` (`Integrasjonsnokkel`).
 */
export class CatendaAvvisning extends CatendaUtilgjengelig {
  readonly status: number;
  /** Koden Catenda selv ga med en 404. En 404 fra et ledd foran Catenda har ingen. */
  readonly kode: number | undefined;
  constructor(status: number, kode?: number) {
    super(`Catenda avviste forespørselen med status ${status}`);
    this.status = status;
    this.kode = kode;
  }
}

/** Koden i `{"error":{"code":20,…}}` når Catenda ikke finner ressursen (levende prøve 23.12, #3282). */
const FINNES_IKKE = 20;

/** Bare koden: resten av kroppen kan ha en hemmelig sti (INT-01). */
async function feilkode(svar: Response): Promise<number | undefined> {
  const kropp: unknown = await svar.json().catch(() => null);
  const kode = erObjekt(kropp) && erObjekt(kropp.error) ? kropp.error.code : undefined;
  return typeof kode === 'number' ? kode : undefined;
}

/** Catenda godtok ikke tokenet (401). Integrasjonsnøkkelen forkaster det (#783 punkt 5). */
class CatendaUautorisert extends CatendaUtilgjengelig {}

/**
 * Catenda avviste tokenkallet til integrasjonen: oppsettet er feil, for eksempel
 * hemmeligheten eller Boost-lisensen. Jobben prøves igjen, men driften må rette
 * oppsettet (#783 punkt 5).
 */
export class CatendaOppsettfeil extends CatendaUtilgjengelig {}

/**
 * Catenda gir data kjøreren ikke kan lese, og gir dem igjen ved neste forsøk, som en
 * dokumentreferanse uten dokument eller en ID av feil form. Jobben parkeres og prøves ikke
 * igjen (#876, #891, oppdragsgiver 19.10): som avvist når forsøket ikke har bedt Catenda
 * om en endring, ellers som usikker (oppdragsgiver 20.10, #921).
 */
export class VarigCatendaavvik extends CatendaUtilgjengelig {}

const endringsvakt = new AsyncLocalStorage<{ endringBedt: boolean }>();

/**
 * Kjører `kall` og setter `flagg.endringBedt` før hver endring `forespoersel` sender
 * til Catenda i kallet. Avviser Catenda endringen uten å endre noe (`avvistUtenEndring`),
 * er flagget som før forespørselen (#921). En falsk `Topicoppretter` eller
 * `Dokumentleverandoer` kaller `merkEndring` selv, og ikke for en `CatendaAvvisning`.
 * Flagget følger den asynkrone konteksten, så forespørselen må startes fra `kall`, ikke
 * fra en kø eller tilbakekalling utenfor.
 */
export function medEndringsflagg<T>(
  flagg: { endringBedt: boolean },
  kall: () => Promise<T>
): Promise<T> {
  return endringsvakt.run(flagg, kall);
}

/**
 * Kjører `kall` uten at endringene i det setter flagget: en endring som ikke leverer noe, og som
 * neste forsøk finner igjen, som mappen for saken (#3027). Et avvist forsøk forblir avvist.
 */
export function utenomEndringsflagget<T>(kall: () => Promise<T>): Promise<T> {
  return endringsvakt.run({ endringBedt: false }, kall);
}

export function merkEndring(): void {
  const flagg = endringsvakt.getStore();
  if (flagg) flagg.endringBedt = true;
}

/**
 * Formen to dokument-ID-er fra Catenda sammenlignes i: `catendaId` for en UUID, ellers
 * råverdien. Catenda lover ikke at ID-en er en UUID (#876).
 */
export function sammenlignbarDokumentId(id: string): string {
  return catendaId(id) ?? id;
}

/**
 * Statusene vi regner som en avvisning uten endring: en 4xx utenom tidsavbruddene 408
 * og 499. En annen status, også 503, kan komme fra en mellomtjener etter at Catenda
 * fikk forespørselen, og gir et usikkert utfall (arbeidsvalg i PR #772).
 */
export const avvistUtenEndring = (status: number) =>
  status >= 400 && status < 500 && status !== 408 && status !== 499;

const varigAvvist = (status: number) =>
  avvistUtenEndring(status) && status !== 401 && status !== 429;

/**
 * Feilkodene der forespørselen ikke er sendt: forbindelsen ble aldri åpnet, eller
 * TLS-forhandlingen feilet før noe ble sendt (#778).
 */
const IKKE_SENDT = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT',
  'CERT_HAS_EXPIRED',
  'CERT_NOT_YET_VALID',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'ERR_TLS_CERT_ALTNAME_INVALID',
]);

export interface CatendaOppsett {
  klientId: string;
  klienthemmelighet: string;
  tilbakekallsadresse: string;
  /** Standard `https://api.catenda.com`; testene bruker en lokal server. */
  grunnadresse?: string;
  /** Standard 15 000 ms, som i Python. */
  tidsavbruddMs?: number;
}

export interface CatendaBruker {
  subjekt: string;
  navn: string;
}

type Rad = Record<string, unknown>;

/** Subjektet når brukeren er en individuell Catenda-bruker, ellers `null`. */
export function individueltSubjekt(bruker: unknown): string | null {
  return erObjekt(bruker) && bruker.type === 'user' ? catendaId(bruker.id) : null;
}

/** `access_token` i et tokensvar, for brukeren og for integrasjonen. */
function tokenFraSvar(data: unknown): Rad & { access_token: string } {
  if (!erObjekt(data) || typeof data.access_token !== 'string' || !data.access_token) {
    throw new CatendaUtilgjengelig('Ugyldig tokensvar');
  }
  return data as Rad & { access_token: string };
}

function kravId(verdi: string): string {
  const id = catendaId(verdi);
  if (!id) throw new RangeError('Ugyldig Catenda-ID');
  return id;
}

async function forespoersel(
  oppsett: CatendaOppsett,
  metode: 'GET' | 'POST' | 'PUT' | 'DELETE',
  sti: string,
  valg: {
    token?: string;
    skjema?: Record<string, string>;
    /** Kroppen til en endring. Svaret kan da gjøre utfallet usikkert. */
    json?: Record<string, unknown>;
    /** En fil som endring, med hodene Catenda krever for den. */
    fil?: { innhold: Uint8Array; hoder: Record<string, string> };
    parametre?: Record<string, string>;
    /** Svaret er en fil på høyst så mange byte, og gis som `lesFil` gir den. */
    maksFil?: number;
  } = {}
): Promise<unknown> {
  const adresse = new URL((oppsett.grunnadresse ?? CATENDA) + sti);
  for (const [navn, verdi] of Object.entries(valg.parametre ?? {})) {
    adresse.searchParams.set(navn, verdi);
  }
  // Catenda overser en OData-parameter med `%24` i navnet (levende prøve 23.12, #3382).
  adresse.search = adresse.search.replace(/([?&])%24/g, '$1$');
  const somFil = valg.maksFil !== undefined;
  const hoder: Record<string, string> = {
    Accept: somFil ? 'application/octet-stream' : 'application/json',
  };
  if (valg.token) hoder.Authorization = `Bearer ${valg.token}`;
  let kropp: BodyInit | undefined;
  if (valg.fil) {
    kropp = Buffer.from(valg.fil.innhold);
    Object.assign(hoder, valg.fil.hoder, { 'Content-Type': 'application/octet-stream' });
  } else if (valg.json !== undefined) {
    kropp = JSON.stringify(valg.json);
    hoder['Content-Type'] = 'application/json';
  } else if (valg.skjema) {
    kropp = new URLSearchParams(valg.skjema);
  }
  const endring = valg.json !== undefined || valg.fil !== undefined;
  const flagg = endringsvakt.getStore();
  const endretFoer = flagg?.endringBedt ?? false;
  if (endring) merkEndring();
  let svar: Response;
  try {
    svar = await fetch(adresse, {
      method: metode,
      headers: hoder,
      body: kropp,
      redirect: 'manual',
      signal: AbortSignal.timeout(oppsett.tidsavbruddMs ?? 15_000),
    });
  } catch (feil) {
    const kode = ((feil as Error)?.cause as { code?: unknown } | undefined)?.code;
    if (endring && !IKKE_SENDT.has(String(kode)))
      throw new UsikkertCatendautfall('Catenda svarte ikke');
    throw new CatendaUtilgjengelig('Catenda svarte ikke');
  }
  if (svar.status !== 200 && !(endring && (svar.status === 201 || svar.status === 204))) {
    const kode = svar.status === 404 ? await feilkode(svar) : undefined;
    await forkastKropp(svar);
    const melding = `Catenda svarte med status ${svar.status}`;
    if (endring && !avvistUtenEndring(svar.status)) throw new UsikkertCatendautfall(melding);
    if (endring && flagg) flagg.endringBedt = endretFoer;
    if (varigAvvist(svar.status)) throw new CatendaAvvisning(svar.status, kode);
    if (svar.status === 401) throw new CatendaUautorisert(melding);
    throw new CatendaUtilgjengelig(melding);
  }
  if (svar.status === 204) return null;
  try {
    return await (somFil ? lesFil(svar, valg.maksFil!) : svar.json());
  } catch {
    if (endring) throw new UsikkertCatendautfall('Catenda svarte med et ugyldig svar');
    throw new CatendaUtilgjengelig('Catenda svarte med feil');
  }
}

/** Hvordan en samling deles i sider, og hvilken ID radene har. */
interface Sidevis {
  sideparametre: (side: number) => Record<string, string>;
  radnoekkel: (rad: Rad) => unknown;
}
const ETTER_SIDENUMMER: Sidevis = {
  sideparametre: (side) => ({ page: String(side), pageSize: String(SIDESTOERRELSE) }),
  radnoekkel: (rad) => rad.id || (erObjekt(rad.user) ? rad.user.id : undefined),
};
/** Topicene i BCF-API-et. */
const ETTER_ODATA: Sidevis = {
  sideparametre: (side) => ({
    $top: String(SIDESTOERRELSE),
    $skip: String((side - 1) * SIDESTOERRELSE),
  }),
  radnoekkel: (rad) => rad.guid,
};

/** OAuth med brukerens token. Tokenet sendes med hvert kall og lagres ikke. */
export class CatendaOAuth {
  readonly #oppsett: CatendaOppsett;

  constructor(oppsett: CatendaOppsett) {
    this.#oppsett = oppsett;
  }

  /** Med `stille` sendes `prompt=none`: Catenda skal svare uten å vise en side. */
  autorisasjonsadresse(tilstand: string, stille = false): string {
    const parametre = new URLSearchParams({
      client_id: this.#oppsett.klientId,
      redirect_uri: this.#oppsett.tilbakekallsadresse,
      response_type: 'code',
      response_mode: 'query',
      state: tilstand,
      ...(stille && { prompt: 'none' }),
    });
    return `${this.#oppsett.grunnadresse ?? CATENDA}/oauth2/authorize?${parametre}`;
  }

  /** Bytter koden fra tilbakekallet mot brukerens token. PKCE er ikke slått på hos Catenda. */
  async byttKode(kode: string): Promise<string> {
    const data = await forespoersel(this.#oppsett, 'POST', '/oauth2/token', {
      skjema: {
        client_id: this.#oppsett.klientId,
        client_secret: this.#oppsett.klienthemmelighet,
        redirect_uri: this.#oppsett.tilbakekallsadresse,
        grant_type: 'authorization_code',
        code: kode,
      },
    });
    return tokenFraSvar(data).access_token;
  }

  async bruker(token: string): Promise<CatendaBruker> {
    const bruker = await forespoersel(this.#oppsett, 'GET', '/v2/user', { token });
    const subjekt = individueltSubjekt(bruker);
    if (!erObjekt(bruker) || !subjekt) {
      throw new CatendaUtilgjengelig('Forventet en brukeridentitet');
    }
    return { subjekt, navn: tekst(bruker.name) };
  }

  /**
   * ID-en til brukeren tokenet tilhører, i `catendaId()`-formen, også når det ikke er en
   * individuell bruker. For integrasjonen er det forfatteren av topicene den lager.
   */
  async egenId(token: string): Promise<string> {
    return (await this.egenBruker(token)).id;
  }

  /**
   * Brukeren tokenet tilhører: ID-en som i `egenId`, og `email`, som er forfatteren av
   * kommentarene brukeren skriver (`author` i BCF). For integrasjonen er `username` null
   * og `author` lik `email` (levende prøve 23.10, #972). E-posten er null når den mangler.
   */
  async egenBruker(token: string): Promise<EgenBruker> {
    const bruker = await forespoersel(this.#oppsett, 'GET', '/v2/user', { token });
    const id = erObjekt(bruker) ? catendaId(bruker.id) : null;
    if (!erObjekt(bruker) || !id) throw new CatendaUtilgjengelig('Forventet en brukeridentitet');
    return { id, epost: tekst(bruker.email) || null };
  }

  /**
   * Hele samlingen, side for side. Et tak på antall sider og kravet om unike ID-er
   * gjør at en ignorert sideparameter gir feil, aldri en avkortet liste.
   */
  async samling(
    sti: string,
    token: string,
    parametre: Record<string, string> = {},
    { sideparametre, radnoekkel }: Sidevis = ETTER_SIDENUMMER
  ): Promise<Rad[]> {
    const resultat: Rad[] = [];
    const sett = new Set<string>();
    for (let side = 1; side <= MAKS_SIDER; side++) {
      const rader = await forespoersel(this.#oppsett, 'GET', sti, {
        token,
        parametre: { ...parametre, ...sideparametre(side) },
      });
      if (!Array.isArray(rader)) throw new CatendaUtilgjengelig('Ugyldig samling');
      for (const rad of rader) {
        const noekkel = erObjekt(rad) ? radnoekkel(rad) : undefined;
        if (typeof noekkel !== 'string' || !noekkel || sett.has(noekkel)) {
          throw new CatendaUtilgjengelig('Ufullstendig samling');
        }
        sett.add(noekkel);
        resultat.push(rad as Rad);
      }
      if (rader.length < SIDESTOERRELSE) return resultat;
    }
    throw new CatendaUtilgjengelig('Samlingen har flere sider enn taket');
  }

  async prosjekter(token: string): Promise<Set<string>> {
    return new Set((await this.prosjektene(token)).map(({ id }) => id));
  }

  /** Prosjektene brukeren er medlem av, med navnet (G-8 i BF-54). */
  async prosjektene(token: string): Promise<Navngitt[]> {
    return navngitte(await this.samling('/v2/projects', token), 'Ugyldig prosjekt-ID');
  }

  /** Bibliotekene for dokumenter i Catenda-prosjektet (G-8 i BF-54). */
  async dokumentbibliotekene(catendaProsjektId: string, token: string): Promise<Navngitt[]> {
    const sti = `/v2/projects/${kravId(catendaProsjektId)}/libraries`;
    const rader = await this.samling(sti, token);
    return navngitte(
      rader.filter((rad) => rad.type === 'document'),
      'Ugyldig bibliotek-ID'
    );
  }

  async bibliotekFinnes(
    catendaProsjektId: string,
    bibliotekId: string,
    token: string
  ): Promise<boolean> {
    const biblioteker = await this.dokumentbibliotekene(catendaProsjektId, token);
    return biblioteker.some(({ id }) => id === catendaId(bibliotekId));
  }

  /** Mappene rett under mappen i målet, eller i roten av biblioteket uten mappe (G-8 i BF-54). */
  async mappene(maal: Dokumentmaal, token: string): Promise<Navngitt[]> {
    const rader = await this.samling(dokumentsti(maal), token, {
      scope: 'all',
      parentId: maal.folder_id ?? 'root',
    });
    return navngitte(
      rader.filter((rad) => erMappe(rad) && rad.deleted !== true),
      'Ugyldig mappe-ID'
    );
  }

  /** Om mappen i målet finnes i biblioteket (D-5 i BF-54). */
  async mappenFinnes(maal: Dokumentmaal, token: string): Promise<boolean> {
    const sti = `${dokumentsti(maal)}/${foreldermappe(maal)}`;
    const funnet = await this.#hentEllerIkkeFunnet(sti, token);
    if (!funnet) return false;
    const { svar } = funnet;
    if (!erObjekt(svar) || catendaId(svar.id) !== catendaId(maal.folder_id))
      throw new CatendaUtilgjengelig('Ugyldig mappe');
    return (
      erMappe(svar) &&
      svar.deleted !== true &&
      catendaId(svar.libraryId) === catendaId(maal.library_id)
    );
  }

  /**
   * Webhookene i Catenda-prosjektet som kaller `adresse`. Svaret fra Catenda har adressene, og
   * dermed den hemmelige stien, så de blir her (INT-01).
   */
  async webhookene(
    catendaProsjektId: string,
    adresse: string,
    token: string
  ): Promise<Webhookabonnement[]> {
    const svar = await forespoersel(this.#oppsett, 'GET', webhooksti(catendaProsjektId), { token });
    if (!Array.isArray(svar) || !svar.every(erObjekt))
      throw new CatendaUtilgjengelig('Ugyldig liste over webhookene');
    return svar
      .filter((rad) => normalisertAdresse(tekst(rad.target_url)) === normalisertAdresse(adresse))
      .map((rad) => {
        if (typeof rad.id !== 'string' || !/^[0-9A-Za-z-]{1,100}$/.test(rad.id))
          throw new CatendaUtilgjengelig('Ugyldig webhook-ID');
        return { id: rad.id, hendelse: tekst(rad.event), aktiv: rad.state === 'ENABLED' };
      });
  }

  /** @throws UsikkertCatendautfall når webhooken kan være opprettet */
  async opprettWebhook(
    catendaProsjektId: string,
    hendelse: string,
    adresse: string,
    token: string
  ): Promise<void> {
    await forespoersel(this.#oppsett, 'POST', webhooksti(catendaProsjektId), {
      token,
      json: { event: hendelse, target_url: adresse },
    });
  }

  /** Slår på igjen en webhook som er slått av, også av Catenda etter feil. */
  async aktiverWebhook(catendaProsjektId: string, id: string, token: string): Promise<void> {
    await forespoersel(this.#oppsett, 'PUT', `${webhooksti(catendaProsjektId)}/${id}`, {
      token,
      json: { state: 'ENABLED' },
    });
  }

  /** Medlemmene i prosjektet, normalisert som `normalize_members` i `lib/auth/domain.py`. */
  async medlemmer(catendaProsjektId: string, token: string): Promise<Medlem[]> {
    const sti = `/v2/projects/${kravId(catendaProsjektId)}/members`;
    return normaliserMedlemmer(await this.samling(sti, token, { userType: 'user' }));
  }

  /** Subjektene i teamet, eller `null` når Catenda svarer at det ikke finnes. */
  async teammedlemmer(
    catendaProsjektId: string,
    teamId: string,
    token: string
  ): Promise<Set<string> | null> {
    const sti = `/v2/projects/${kravId(catendaProsjektId)}/teams/${kravId(teamId)}/members`;
    const subjekter = new Set<string>();
    let rader: Rad[];
    try {
      rader = await this.samling(sti, token);
    } catch (feil) {
      if (feil instanceof CatendaAvvisning && feil.kode === FINNES_IKKE) return null;
      throw feil;
    }
    for (const rad of rader) {
      const subjekt = individueltSubjekt(rad.user);
      if (!subjekt) throw new CatendaUtilgjengelig('Forventet individuelle teammedlemmer');
      subjekter.add(subjekt);
    }
    return subjekter;
  }

  /**
   * Catenda-prosjektet boardet hører til (`bimsync_project_id`), i `catendaId()`-formen,
   * fra boardets detaljer, som oppslaget i Python (`_make_bimsync_lookup`). Gir null
   * når Catenda ikke finner boardet (404).
   */
  async boardetsProsjekt(boardId: string, token: string): Promise<string | null> {
    const funnet = await this.#hentEllerIkkeFunnet(boardsti(boardId), token);
    if (!funnet) return null;
    const { svar } = funnet;
    const prosjekt = erObjekt(svar) ? catendaId(svar.bimsync_project_id) : null;
    if (!erObjekt(svar) || catendaId(svar.project_id) !== catendaId(boardId) || !prosjekt)
      throw new CatendaUtilgjengelig('Ugyldig board');
    return prosjekt;
  }

  /**
   * Boardene integrasjonen har tilgang til i Catenda-prosjektet, med ID-en i `catendaId()`-formen
   * og navnet, for oppsettet i registreringen (#3050).
   */
  async boardeneIProsjektet(catendaProsjektId: string, token: string): Promise<Navngitt[]> {
    const rader = await forespoersel(this.#oppsett, 'GET', '/opencde/bcf/3.0/projects', {
      token,
      parametre: { bimsync_project_id: uuidMedBindestreker(kravId(catendaProsjektId))! },
    });
    if (!Array.isArray(rader)) throw new CatendaUtilgjengelig('Ugyldig liste over boardene');
    return rader.map((rad) => {
      const id = erObjekt(rad) && typeof rad.name === 'string' ? catendaId(rad.project_id) : null;
      if (!id) throw new CatendaUtilgjengelig('Ugyldig liste over boardene');
      return { id, navn: (rad as { name: string }).name };
    });
  }

  /** Oppretter boardet i Catenda-prosjektet og gir ID-en i `catendaId()`-formen (#3050). */
  async opprettBoard(catendaProsjektId: string, navn: string, token: string): Promise<string> {
    const prosjekt = uuidMedBindestreker(kravId(catendaProsjektId))!;
    const svar = await forespoersel(this.#oppsett, 'POST', '/opencde/bcf/3.0/projects', {
      token,
      json: { name: navn, bimsync_project_id: prosjekt },
    });
    const id = erObjekt(svar) ? catendaId(svar.project_id) : null;
    if (!id) throw new UsikkertCatendautfall('Catenda svarte uten ID for boardet');
    return id;
  }

  /**
   * Typene og statusene boardet har (`extensions/types` og `extensions/statuses`), for
   * oppsettet i registreringen (#3050). Listene er usidete i BCF 3.0.
   */
  async boardetsTyperOgStatuser(
    boardId: string,
    token: string
  ): Promise<{ typer: string[]; statuser: Boardstatus[] }> {
    const board = boardsti(boardId);
    const typer = await this.#utvidelse(`${board}/extensions/types`, token);
    const statuser = await this.#utvidelse(`${board}/extensions/statuses`, token);
    const ugyldig = () => new CatendaUtilgjengelig('Ugyldig liste over typer eller statuser');
    if (!Array.isArray(typer) || !Array.isArray(statuser)) throw ugyldig();
    return {
      typer: typer.map((rad) => {
        if (!erObjekt(rad) || typeof rad.name !== 'string') throw ugyldig();
        return rad.name;
      }),
      statuser: statuser.map((rad) => {
        if (!erObjekt(rad) || typeof rad.name !== 'string' || !erStatustype(rad.type))
          throw ugyldig();
        return {
          navn: rad.name,
          type: rad.type,
          ...(typeof rad.color === 'string' ? { farge: rad.color } : {}),
        };
      }),
    };
  }

  async #utvidelse(sti: string, token: string): Promise<unknown> {
    return forespoersel(this.#oppsett, 'GET', sti, { token });
  }

  async opprettType(boardId: string, type: Boardtype, token: string): Promise<void> {
    await forespoersel(this.#oppsett, 'POST', `${boardsti(boardId)}/extensions/types`, {
      token,
      json: { name: type.navn, color: type.farge },
    });
  }

  /**
   * Gir false når Catenda nekter å slette typen fordi den er i bruk eller er den siste
   * (400 eller 409).
   */
  async slettType(boardId: string, navn: string, token: string): Promise<boolean> {
    return bleSlettet(
      forespoersel(this.#oppsett, 'DELETE', `${boardsti(boardId)}/extensions/types`, {
        token,
        json: { name: navn },
      })
    );
  }

  async opprettStatus(boardId: string, status: Boardstatus, token: string): Promise<void> {
    await forespoersel(this.#oppsett, 'POST', `${boardsti(boardId)}/extensions/statuses`, {
      token,
      json: { name: status.navn, type: status.type, color: status.farge },
    });
  }

  async endreStatus(boardId: string, status: Boardstatus, token: string): Promise<void> {
    await forespoersel(this.#oppsett, 'PUT', `${boardsti(boardId)}/extensions/statuses`, {
      token,
      json: { existingName: status.navn, type: status.type, color: status.farge },
    });
  }

  /**
   * Gir false når Catenda nekter å slette statusen fordi den er i bruk eller er den siste
   * åpne (400 eller 409).
   */
  async slettStatus(boardId: string, navn: string, token: string): Promise<boolean> {
    return bleSlettet(
      forespoersel(this.#oppsett, 'DELETE', `${boardsti(boardId)}/extensions/statuses`, {
        token,
        json: { name: navn },
      })
    );
  }

  /**
   * Topicen slik Catenda har den på boardet, for behandlingen av innboksen (#819). Forfatteren
   * er `bimsync_creation_author.user.ref` i `catendaId()`-formen, som i Python, og en tittel
   * eller type som mangler, er tom. Gir null når Catenda ikke finner topicen på boardet (404).
   */
  async topic(boardId: string, topicId: string, token: string): Promise<Topic | null> {
    const funnet = await this.#hentEllerIkkeFunnet(topicsti(boardId, topicId), token);
    if (!funnet) return null;
    const { svar } = funnet;
    // Et svar som aldri blir gyldig, er varig, så hendelsen ikke stenger innboksen.
    if (!erObjekt(svar) || catendaId(svar.guid) !== catendaId(topicId))
      throw new VarigCatendaavvik('Ugyldig topic');
    return {
      tittel: tekst(svar.title),
      type: tekst(svar.topic_type),
      forfatter: topicforfatter(svar),
      nummer: topicnummer(svar),
    };
  }

  /**
   * Kommentarene på topicen (BCF 3.0), med ID-en, teksten og forfatteren. Forfatteren er
   * `author`, slik Catenda skriver den, og null når den mangler.
   */
  async kommentarer(boardId: string, topicId: string, token: string): Promise<Kommentar[]> {
    const svar = await forespoersel(
      this.#oppsett,
      'GET',
      `${topicsti(boardId, topicId)}/comments`,
      { token }
    );
    if (!Array.isArray(svar)) throw new CatendaUtilgjengelig('Ugyldige kommentarer');
    return svar.map((rad) => {
      if (!erObjekt(rad) || typeof rad.guid !== 'string' || !rad.guid)
        throw new CatendaUtilgjengelig('Kommentar uten ID');
      return { id: rad.guid, tekst: tekst(rad.comment), forfatter: tekst(rad.author) || null };
    });
  }

  /**
   * Skriver kommentaren på topicen og gir ID-en.
   *
   * @throws UsikkertCatendautfall når kommentaren kan være skrevet; ellers CatendaUtilgjengelig
   */
  async opprettKommentar(
    boardId: string,
    topicId: string,
    kommentar: string,
    token: string
  ): Promise<string> {
    const svar = await forespoersel(
      this.#oppsett,
      'POST',
      `${topicsti(boardId, topicId)}/comments`,
      { token, json: { comment: kommentar } }
    );
    return idFraSvar(svar, 'guid', 'Catenda svarte uten kommentar');
  }

  /** Svaret på GET, eller null når Catenda ikke finner ressursen (404). */
  async #hentEllerIkkeFunnet(sti: string, token: string): Promise<{ svar: unknown } | null> {
    try {
      return { svar: await forespoersel(this.#oppsett, 'GET', sti, { token }) };
    } catch (feil) {
      if (feil instanceof CatendaAvvisning && feil.status === 404) return null;
      throw feil;
    }
  }

  /**
   * Lager topicen på boardet og gir topicens GUID og nummer. Statusen er boardets standard
   * (#741 punkt 15).
   *
   * @throws UsikkertCatendautfall når topicen kan være laget; ellers CatendaUtilgjengelig
   */
  async opprettTopic(boardId: string, topic: NyTopic, token: string): Promise<LagetTopic> {
    const svar = await forespoersel(this.#oppsett, 'POST', `${boardsti(boardId)}/topics`, {
      token,
      json: { title: topic.tittel, description: topic.beskrivelse, topic_type: topic.type },
    });
    return {
      guid: idFraSvar(svar, 'guid', 'Catenda svarte uten topic'),
      nummer: topicnummer(svar),
    };
  }

  /**
   * Topicen `forfatter` har laget på boardet med saks-ID-en i den første lenken i beskrivelsen,
   * eller `null` (#3382). Domenet i lenken prøves ikke, for det kan være endret siden topicen ble
   * laget. Catenda søker også i tittelen og andres topicer (levende prøve 23.12), og en topic for
   * en annen sak kan ha fått lenken i tillegg til sin egen, så treffene prøves her.
   *
   * @throws VarigCatendaavvik når flere topicer passer, eller et treff mangler forfatteren
   */
  async finnTopic(
    boardId: string,
    sakId: string,
    forfatter: string,
    token: string
  ): Promise<LagetTopic | null> {
    const rader = await this.samling(
      `${boardsti(boardId)}/topics`,
      token,
      { $search: sakId },
      ETTER_ODATA
    );
    const treff = rader.filter((rad) => {
      if (!/https?:\/\/[^\s()[\]<>]+/.exec(tekst(rad.description))?.[0].includes(`/${sakId}`))
        return false;
      const laget = topicforfatter(rad);
      if (!laget) throw new VarigCatendaavvik('En topic med lenken til saken mangler forfatter');
      return laget === forfatter;
    });
    if (treff.length > 1)
      throw new VarigCatendaavvik(
        `Flere topicer i Catenda har lenken til saken: ${treff
          .slice(0, 5)
          .map((rad) => lestId(rad.guid))
          .join(', ')}`.slice(0, 400)
      );
    return treff.length ? { guid: lestId(treff[0].guid), nummer: topicnummer(treff[0]) } : null;
  }

  /**
   * Dokumentet med navnet i mappen (eller roten av biblioteket), eller `null`. Catenda
   * filtrerer på `search` (prøvd live, B3 i #907), men øyeblikksbildet sier ikke at søket
   * er eksakt, så navnet sammenlignes her (#783 punkt 1).
   */
  async finnDokument(maal: Dokumentmaal, navn: string, token: string): Promise<string | null> {
    // Catenda gir de samme dokumentene ved neste forsøk, så jobben parkeres (#877, #895-6).
    const treff = await this.#finnElement(maal, maal.folder_id ?? 'root', navn, token, () => true);
    if (treff.length > 1) throw new VarigCatendaavvik('Flere dokumenter har samme navn');
    return treff.length ? lestId(treff[0].id) : null;
  }

  /** Innholdet i dokumentet, eller `null` når det er større enn et brev kan være (#3437). */
  async hentDokument(maal: Dokumentmaal, id: string, token: string): Promise<Uint8Array | null> {
    const sti = `${dokumentsti(maal)}/${encodeURIComponent(id)}`;
    const valg = { token, maksFil: STOERSTE_BREV };
    return (await forespoersel(this.#oppsett, 'GET', sti, valg)) as Uint8Array | null;
  }

  /**
   * Laster opp dokumentet med `failOnDocumentExists` (B-03) og gir ID-en. `null` når
   * et dokument med navnet alt finnes.
   *
   * @throws UsikkertCatendautfall når dokumentet kan være lastet opp
   */
  async lastOppDokument(
    maal: Dokumentmaal,
    dokument: Brevdokument,
    token: string
  ): Promise<string | null> {
    const parametre = {
      name: dokument.navn,
      document: { type: 'file', filename: dokument.navn },
      failOnDocumentExists: true,
      ...(maal.folder_id ? { parentId: maal.folder_id } : {}),
    };
    const rad = await this.#opprettElement(maal, token, {
      fil: { innhold: dokument.innhold, hoder: { 'Bimsync-Params': asciiJson(parametre) } },
    });
    return rad === null ? null : idFraSvar(rad, 'id', 'Catenda svarte uten dokument');
  }

  /**
   * Mappen med navnet rett under mappen i målet, eller `null`. Som `finnDokument`, men bare
   * mapper (`document.type` er `folder`), og aldri i roten av biblioteket (LV-U106).
   */
  async finnMappe(maal: Dokumentmaal, navn: string, token: string): Promise<string | null> {
    const treff = await this.#finnElement(maal, foreldermappe(maal), navn, token, erMappe);
    if (treff.length > 1) throw new VarigCatendaavvik('Flere mapper har samme navn');
    return treff.length ? mappeId(treff[0].id) : null;
  }

  /**
   * Lager mappen rett under mappen i målet og gir ID-en. `null` når et element med navnet alt
   * finnes der: Catenda svarer 409 på et navn som er tatt, også uten `failOnDocumentExists`
   * (prøvd live 21.12, #3027), så et nytt forsøk eller to samtidige gir én mappe.
   *
   * @throws UsikkertCatendautfall når mappen kan være laget
   */
  async opprettMappe(maal: Dokumentmaal, navn: string, token: string): Promise<string | null> {
    const rad = await this.#opprettElement(maal, token, {
      json: {
        name: navn,
        document: { type: 'folder' },
        parentId: foreldermappe(maal),
        failOnDocumentExists: true,
      },
    });
    if (rad === null) return null;
    if (!erObjekt(rad) || !erTekst(rad.id))
      throw new UsikkertCatendautfall('Catenda svarte uten mappe');
    return mappeId(rad.id);
  }

  /** Elementene med navnet rett under `forelder` som `passer`, sammenlignet her (#783 punkt 1). */
  async #finnElement(
    maal: Dokumentmaal,
    forelder: string,
    navn: string,
    token: string,
    passer: (rad: Rad) => boolean
  ): Promise<Rad[]> {
    const rader = await this.samling(dokumentsti(maal), token, {
      scope: 'all',
      parentId: forelder,
      search: navn,
    });
    return rader.filter((rad) => rad.name === navn && passer(rad));
  }

  /** Elementet Catenda svarte med, eller `null` når navnet alt er tatt (409). */
  async #opprettElement(
    maal: Dokumentmaal,
    token: string,
    kropp:
      | { json: Record<string, unknown> }
      | { fil: { innhold: Uint8Array; hoder: Record<string, string> } }
  ): Promise<unknown> {
    let svar: unknown;
    try {
      svar = await forespoersel(this.#oppsett, 'POST', dokumentsti(maal), { token, ...kropp });
    } catch (feil) {
      if (feil instanceof CatendaAvvisning && feil.status === 409) return null;
      throw feil;
    }
    return Array.isArray(svar) && svar.length === 1 ? svar[0] : svar;
  }

  /**
   * Dokumentene topicen viser til, med `document_guid` som `sammenlignbarDokumentId`.
   * En lenke, med `url` og uten `document_guid`, er ikke et dokument og hoppes over
   * (oppdragsgiver 19.10, #877).
   *
   * @throws VarigCatendaavvik når en referanse verken viser til et dokument eller er en
   *   lenke, eller har en ID av feil form
   */
  async dokumentreferanser(boardId: string, topicId: string, token: string): Promise<Referanse[]> {
    const svar = await forespoersel(this.#oppsett, 'GET', referansesti(boardId, topicId), {
      token,
    });
    if (!Array.isArray(svar)) throw new CatendaUtilgjengelig('Ugyldige dokumentreferanser');
    return svar.flatMap((rad, nr) => {
      if (!erObjekt(rad)) throw ikkeDokument(`nr. ${nr + 1}`);
      if (erTekst(rad.document_guid)) {
        if (!erKvitterbarId(rad.guid))
          throw new VarigCatendaavvik(
            `Referansen nr. ${nr + 1} på topicen har en GUID av feil form`
          );
        return [{ id: rad.guid, dokumentId: sammenlignbarDokumentId(rad.document_guid) }];
      }
      if (rad.document_guid == null && erTekst(rad.url)) return [];
      const guid = rad.guid;
      throw ikkeDokument(
        typeof guid === 'string' && TRYGG_GUID.test(guid) ? `med GUID ${guid}` : `nr. ${nr + 1}`
      );
    });
  }

  /**
   * Setter referansen til dokumentet på topicen og gir referansens GUID.
   *
   * @throws UsikkertCatendautfall når referansen kan være laget
   */
  async opprettDokumentreferanse(
    boardId: string,
    topicId: string,
    dokumentId: string,
    token: string
  ): Promise<string> {
    const svar = await forespoersel(this.#oppsett, 'POST', referansesti(boardId, topicId), {
      token,
      json: { document_guid: bcfDokumentId(dokumentId) },
    });
    return idFraSvar(svar, 'guid', 'Catenda svarte uten dokumentreferanse');
  }
}

/**
 * JSON med hvert tegn fra U+007F som `\uXXXX`. En hodeverdi kan bare bære tegn til
 * U+00FF utenom DEL (U+007F), og Catenda leser ikke tegnene over U+007F som UTF-8 (#903).
 */
function asciiJson(verdi: unknown): string {
  return JSON.stringify(verdi).replace(
    /[\u007f-\uffff]/g,
    (tegn) => `\\u${tegn.charCodeAt(0).toString(16).padStart(4, '0')}`
  );
}

/**
 * ID-en i svaret fra Catenda, med tegnklassen `[!-~]` og høyst 100 tegn som
 * `koe.leveringskvittering.catenda_id` (#877, #889-6).
 */
function idFraSvar(svar: unknown, felt: 'guid' | 'id', melding: string): string {
  const id = erObjekt(svar) ? svar[felt] : undefined;
  if (!erKvitterbarId(id)) throw new UsikkertCatendautfall(melding);
  return id;
}

function erKvitterbarId(id: unknown): id is string {
  return typeof id === 'string' && /^[!-~]{1,100}$/.test(id);
}

/**
 * En ID som er lest fra Catenda og funnet igjen, med samme form som `idFraSvar` krever
 * av en ny, så kvitteringen ikke blir avvist (#783 punkt 3). Catenda gir samme ID ved
 * neste forsøk, så feil form er et varig avvik (#891).
 */
function lestId(id: unknown): string {
  if (!erKvitterbarId(id)) throw new VarigCatendaavvik('Ugyldig ID fra Catenda');
  return id;
}

const ikkeDokument = (navn: string) =>
  new VarigCatendaavvik(
    `Referansen ${navn} på topicen viser verken til et dokument eller en lenke`
  );

/** En GUID som kan stå i meldingen; den lagres og logges, så den bærer ikke annen tekst fra svaret. */
const TRYGG_GUID = /^[\w-]+$/;

function erTekst(verdi: unknown): verdi is string {
  return typeof verdi === 'string' && verdi.trim() !== '';
}

/** Biblioteket og mappen i det frosne leveringsmålet (LV-U1). */
export interface Dokumentmaal {
  catenda_project_id: string;
  library_id: string;
  folder_id: string | null;
}

export interface Brevdokument {
  navn: string;
  innhold: Uint8Array;
}

export interface Referanse {
  id: string;
  /** I formen fra `sammenlignbarDokumentId`. */
  dokumentId: string;
}

function dokumentsti(maal: Dokumentmaal): string {
  if (!UUID.test(maal.catenda_project_id) || !UUID.test(maal.library_id))
    throw new RangeError('Ugyldig leveringsmål');
  if (maal.folder_id !== null && !UUID.test(maal.folder_id)) throw new RangeError('Ugyldig mappe');
  return `/v2/projects/${maal.catenda_project_id}/libraries/${maal.library_id}/items`;
}

/**
 * Mappens ID i formen leveringsmålet har, en UUID med bindestreker, som `dokumentsti` krever.
 * Catenda gir samme ID ved neste forsøk, så en annen form er et varig avvik.
 */
function mappeId(id: unknown): string {
  const uuid = uuidMedBindestreker(id);
  if (!uuid) throw new VarigCatendaavvik('Mappen har en ID som ikke er en UUID');
  return uuid;
}

/** Mappen en ny mappe lages i: aldri roten av biblioteket (LV-U106). */
function foreldermappe(maal: Dokumentmaal): string {
  if (maal.folder_id === null) throw new RangeError('Leveringsmålet har ingen mappe');
  return maal.folder_id;
}

/**
 * Dokument-ID-en i formen BCF-API-et finner dokumentet på: en UUID med bindestreker, som
 * eksempelet for `document_guid` i `topic-api-openapi.yaml`. Dokument-API-et gir ID-en uten
 * bindestreker, og den formen gir 404 (#902). En ID som ikke er en UUID, sendes som den er.
 */
function bcfDokumentId(id: string): string {
  return uuidMedBindestreker(id) ?? id;
}

/** Et prosjekt, et bibliotek eller en mappe i Catenda, med ID-en i `catendaId()`-formen. */
export interface Navngitt {
  id: string;
  navn: string;
}

function navngitte(rader: Rad[], ugyldig: string): Navngitt[] {
  return rader.map((rad) => {
    const id = catendaId(rad.id);
    if (!id) throw new CatendaUtilgjengelig(ugyldig);
    return { id, navn: tekst(rad.name) };
  });
}

const erMappe = (rad: Rad) => erObjekt(rad.document) && rad.document.type === 'folder';

/** En webhook i Catenda uten adressen, som har den hemmelige stien (INT-01). */
export interface Webhookabonnement {
  id: string;
  hendelse: string;
  /** Usann når den er slått av, av en bruker eller av Catenda etter feil. */
  aktiv: boolean;
}

function webhooksti(catendaProsjektId: string): string {
  return `/v2/projects/${kravId(catendaProsjektId)}/webhooks/user`;
}

function boardsti(boardId: string): string {
  if (!UUID.test(boardId)) throw new RangeError('Ugyldig board-ID');
  return `/opencde/bcf/3.0/projects/${boardId}`;
}

function topicsti(boardId: string, topicId: string): string {
  const board = boardsti(boardId);
  if (!/^[0-9a-zA-Z-]{1,100}$/.test(topicId)) throw new RangeError('Ugyldig topic-ID');
  return `${board}/topics/${topicId}`;
}

function referansesti(boardId: string, topicId: string): string {
  return `${topicsti(boardId, topicId)}/document_references`;
}

/**
 * En status i boardet. `candidate` er Catendas tredje type, ved siden av åpen og lukket.
 * Fargen er en RGB-farge i heksadesimal form (`#1f8a3b`).
 */
export interface Boardstatus {
  navn: string;
  type: 'open' | 'closed' | 'candidate';
  farge?: string;
}

export interface Boardtype {
  navn: string;
  farge?: string;
}

const erStatustype = (verdi: unknown): verdi is Boardstatus['type'] =>
  verdi === 'open' || verdi === 'closed' || verdi === 'candidate';

async function bleSlettet(sletting: Promise<unknown>): Promise<boolean> {
  try {
    await sletting;
    return true;
  } catch (feil) {
    if (feil instanceof CatendaAvvisning && (feil.status === 400 || feil.status === 409))
      return false;
    throw feil;
  }
}

/** En topic lest fra Catenda. `forfatter` og `nummer` er null når topicen ikke har dem. */
export interface Topic {
  tittel: string;
  type: string;
  forfatter: string | null;
  nummer: number | null;
}

/** Topicen Catenda laget: GUID-en, og nummeret, eller null når svaret ikke har det. */
export interface LagetTopic {
  guid: string;
  nummer: number | null;
}

/**
 * Topicens løpenummer i prosjektet (`bimsync_issue_number`), som lenken til topicen i
 * Catenda bruker (U-15 i BF-44), eller null når svaret ikke har et positivt heltall.
 */
export function topicnummer(svar: unknown): number | null {
  const nummer = erObjekt(svar) ? svar.bimsync_issue_number : undefined;
  // Kolonnen er `int` i SQL Server.
  return Number.isInteger(nummer) && (nummer as number) > 0 && (nummer as number) <= 2147483647
    ? (nummer as number)
    : null;
}

/** Den som laget topicen (`bimsync_creation_author`), i `catendaId()`-formen. */
function topicforfatter(topic: Rad): string | null {
  const laget = topic.bimsync_creation_author;
  const bruker = erObjekt(laget) ? laget.user : undefined;
  return erObjekt(bruker) ? catendaId(bruker.ref) : null;
}

/** Typen topicen for en sak fra løsningen får, etter sakstypen (KT-U12, #741 punkt 15). */
export const TOPICTYPENE: Record<Sakstype, string> = {
  krav_om_endringsordre: 'Krav om endringsordre',
  endringsordre: 'Endringsordre',
};

export interface Kommentar {
  id: string;
  tekst: string;
  /** Forfatteren (`author`), som er e-posten i `GET /v2/user` (#972), eller null når Catenda ikke oppgir den. */
  forfatter: string | null;
}

/** Brukeren et token tilhører (`egenBruker`). */
export interface EgenBruker {
  id: string;
  epost: string | null;
}

export interface NyTopic {
  tittel: string;
  beskrivelse: string;
  /** En av `TOPICTYPENE`. */
  type: string;
}

const ROLLER: Record<string, Medlem['rolle']> = {
  owner: 'admin',
  administrator: 'admin',
  member: 'member',
};

/** Hele listen valideres før noe skrives. */
export function normaliserMedlemmer(rader: Rad[]): Medlem[] {
  const resultat = new Map<string, Medlem>();
  for (const rad of rader) {
    const bruker = rad.user;
    const subjekt = individueltSubjekt(bruker);
    if (!erObjekt(bruker) || !subjekt)
      throw new CatendaUtilgjengelig('Forventet individuelle prosjektmedlemmer');
    if (resultat.has(subjekt)) throw new CatendaUtilgjengelig('Medlemmet står to ganger');
    const rolle =
      typeof rad.role === 'string' && Object.hasOwn(ROLLER, rad.role)
        ? ROLLER[rad.role]
        : undefined;
    if (!rolle) throw new CatendaUtilgjengelig('Ukjent rolle i Catenda');
    resultat.set(subjekt, {
      subjekt,
      navn: tekst(bruker.name),
      rolle,
    });
  }
  return [...resultat.values()];
}

/** `exp` i en JWT, i millisekunder, uten å kontrollere signaturen. */
function jwtUtloep(token: string): number | null {
  try {
    const nyttelast: unknown = JSON.parse(
      Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()
    );
    return erObjekt(nyttelast) && typeof nyttelast.exp === 'number' ? nyttelast.exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * Integrasjonens eget token, for synkroniseringen og teamoppslagene. Et statisk
 * token (`CATENDA_ACCESS_TOKEN`) brukes til det utløper; deretter hentes et nytt
 * med `client_credentials`, som Catenda bare tilbyr Boost-kunder.
 */
export class Integrasjonsnokkel {
  readonly #oppsett: CatendaOppsett;
  readonly #naa: () => number;
  #token: string | null = null;
  #utloeper = 0;
  #henter: Promise<string> | null = null;

  constructor(oppsett: CatendaOppsett, statiskToken?: string, naa: () => number = Date.now) {
    this.#oppsett = oppsett;
    this.#naa = naa;
    if (statiskToken) {
      this.#token = statiskToken;
      this.#utloeper = (jwtUtloep(statiskToken) ?? naa() + 3_600_000) - SIKKERHETSMARGIN_MS;
    }
  }

  /** Forkaster tokenet når Catenda ikke godtok det, så neste kall henter et nytt. */
  forkast(token: string): void {
    if (this.#token === token) this.#token = null;
  }

  async token(): Promise<string> {
    if (this.#token && this.#naa() < this.#utloeper) return this.#token;
    this.#henter ??= this.#hent().finally(() => {
      this.#henter = null;
    });
    return this.#henter;
  }

  async #hent(): Promise<string> {
    let data: unknown;
    try {
      data = await forespoersel(this.#oppsett, 'POST', '/oauth2/token', {
        skjema: {
          grant_type: 'client_credentials',
          client_id: this.#oppsett.klientId,
          client_secret: this.#oppsett.klienthemmelighet,
        },
      });
    } catch (feil) {
      // Et avvist tokenkall gjelder oppsettet, ikke jobben som ba om tokenet (#778).
      if (feil instanceof CatendaAvvisning || feil instanceof CatendaUautorisert)
        throw new CatendaOppsettfeil('Catenda avviste tokenkallet til integrasjonen');
      throw feil;
    }
    const svar = tokenFraSvar(data);
    const varighet = typeof svar.expires_in === 'number' ? svar.expires_in : 3600;
    this.#token = svar.access_token;
    this.#utloeper = this.#naa() + varighet * 1000 - SIKKERHETSMARGIN_MS;
    return this.#token;
  }
}

const normalisertAdresse = (verdi: string) => URL.parse(verdi)?.href ?? verdi;

/**
 * Origin-en i `CATENDA_GRUNNADRESSE`: en https-origin, som token-brokeren fra
 * skyøkta (#806), eller http mot localhost i utvikling, for en testleverandør
 * (F0b-8). Sti, query, fragment og brukeropplysninger avvises. Innloggingen med
 * `authorization_code` går også mot adressen, og brokeren slipper den ikke gjennom.
 */
export function grunnadresse(verdi: string, appEnv: string | undefined): string {
  const origin = originFra(verdi, appEnv === 'development');
  if (!origin)
    throw new Error(
      'CATENDA_GRUNNADRESSE må være en https-origin, eller localhost over http i utvikling'
    );
  return origin;
}

/**
 * Originen i `verdi` når den er en https-adresse uten sti, query, fragment og
 * brukeropplysninger, eller localhost over http når `lokalTillatt`; ellers null.
 */
function originFra(verdi: string, lokalTillatt: boolean): string | null {
  const adresse = URL.parse(verdi);
  const lokal =
    lokalTillatt &&
    adresse?.protocol === 'http:' &&
    ['localhost', '127.0.0.1'].includes(adresse.hostname);
  if (
    !adresse ||
    !(adresse.protocol === 'https:' || lokal) ||
    adresse.pathname !== '/' ||
    adresse.search ||
    adresse.hash ||
    adresse.username ||
    adresse.password
  )
    return null;
  return adresse.origin;
}

/** Delene lenken til saken i Catenda settes sammen av, fra `koe_api.leveringsmaal`. */
export interface Topicmaal {
  catenda_project_id: string;
  topic_nummer: number | null;
}

/** Lenken til sakens topic i Catenda, eller `null` når topicen eller nummeret mangler. */
export type Sakslenke = (maal: Topicmaal) => string | null;

/**
 * Lenken til saken i Catenda (U-15 i BF-44): `<CATENDA_NETTADRESSE>/project/<prosjekt>/issues/<nummer>`,
 * med Catenda-prosjektet i `catendaId()`-formen og topicens nummer, som i lenken til en topic
 * i Catenda (oppdragsgiver 14.11 i #1906). Verten har ingen standardverdi: uten den gir
 * lesingen ingen lenke. En verdi som ikke er en https-origin, kastes.
 */
export function sakslenkeFraMiljoe(miljoe: NodeJS.ProcessEnv = process.env): Sakslenke | null {
  const origin = nettadresseFraMiljoe(miljoe);
  if (!origin) return null;
  return ({ catenda_project_id, topic_nummer }) => {
    const prosjekt = catendaId(catenda_project_id);
    if (!prosjekt || !topic_nummer) return null;
    return `${origin}/project/${prosjekt}/issues/${topic_nummer}`;
  };
}

/** Verten i `CATENDA_NETTADRESSE`, eller `null` uten. En verdi som ikke er en https-origin, kastes. */
function nettadresseFraMiljoe(miljoe: NodeJS.ProcessEnv): string | null {
  const verdi = miljoe.CATENDA_NETTADRESSE;
  if (!verdi) return null;
  const origin = originFra(verdi, false);
  if (!origin) throw new Error('CATENDA_NETTADRESSE er ikke en https-origin');
  return origin;
}

/** Lenken til dokumentet i biblioteket i Catenda, eller `null` når en del mangler. */
export type Dokumentlenke = (
  maal: Pick<Dokumentmaal, 'catenda_project_id' | 'library_id'> & { dokument_id: string }
) => string | null;

/**
 * Lenken til et dokument i biblioteket i Catenda (K1 i #1444):
 * `<CATENDA_NETTADRESSE>/project/<prosjekt>/libraries/<bibliotek>/items/<dokument>`, med
 * ID-ene i `catendaId()`-formen. Verten er den samme som for `sakslenkeFraMiljoe`.
 */
export function dokumentlenkeFraMiljoe(
  miljoe: NodeJS.ProcessEnv = process.env
): Dokumentlenke | null {
  const origin = nettadresseFraMiljoe(miljoe);
  if (!origin) return null;
  return ({ catenda_project_id, library_id, dokument_id }) => {
    const [prosjekt, bibliotek, dokument] = [catenda_project_id, library_id, dokument_id].map(
      catendaId
    );
    if (!prosjekt || !bibliotek || !dokument) return null;
    return `${origin}/project/${prosjekt}/libraries/${bibliotek}/items/${dokument}`;
  };
}

/**
 * Klienten og integrasjonsnøkkelen fra miljøet. Mangler klient-ID, hemmelighet
 * eller tilbakekallsadresse, kastes feil. Kontrollen av adressene gjør inngangen.
 * `CATENDA_GRUNNADRESSE` erstatter Catenda, se `grunnadresse`.
 */
export function catendaFraMiljoe(miljoe: NodeJS.ProcessEnv = process.env): {
  oauth: CatendaOAuth;
  integrasjonsnokkel: Integrasjonsnokkel;
} {
  const oppsett: CatendaOppsett = {
    klientId: miljoe.CATENDA_CLIENT_ID ?? '',
    klienthemmelighet: hemmelighetFraMiljoe(miljoe, 'CATENDA_CLIENT_SECRET') ?? '',
    // Verten i punycode, små bokstaver og uten standardport, som `AUTH_FRONTEND_URL` i
    // innloggingen (#854 punkt 4). En adresse som ikke kan leses, avviser innloggingen.
    tilbakekallsadresse: normalisertAdresse(miljoe.CATENDA_LOGIN_REDIRECT_URI ?? ''),
  };
  if (miljoe.CATENDA_GRUNNADRESSE) {
    oppsett.grunnadresse = grunnadresse(miljoe.CATENDA_GRUNNADRESSE, miljoe.APP_ENV);
  }
  if (!oppsett.klientId || !oppsett.klienthemmelighet || !oppsett.tilbakekallsadresse) {
    throw new Error(
      'Catenda-applikasjonen mangler klient-ID, hemmelighet eller tilbakekallsadresse'
    );
  }
  return {
    oauth: new CatendaOAuth(oppsett),
    integrasjonsnokkel: new Integrasjonsnokkel(oppsett, miljoe.CATENDA_ACCESS_TOKEN || undefined),
  };
}

/** Integrasjonsnøkkelen og klienten, slik leverandørene under tar dem imot. */
interface Integrasjon {
  oauth: CatendaOAuth;
  integrasjonsnokkel: Integrasjonsnokkel;
}

/** Kallet med integrasjonens token. Et token Catenda ikke godtar, forkastes (#783 punkt 5). */
async function medToken<T>(catenda: Integrasjon, kall: (token: string) => Promise<T>): Promise<T> {
  const token = await catenda.integrasjonsnokkel.token();
  try {
    return await kall(token);
  } catch (feil) {
    if (feil instanceof CatendaUautorisert) catenda.integrasjonsnokkel.forkast(token);
    throw feil;
  }
}

/** Integrasjonens egen bruker, hentet fra Catenda én gang. */
function husketEgenBruker(catenda: Integrasjon): () => Promise<EgenBruker> {
  let egen: EgenBruker | null = null;
  return async () => (egen ??= await medToken(catenda, (t) => catenda.oauth.egenBruker(t)));
}

/** Topicene for sakene fra appen lages av integrasjonen, med dens eget token (#741 punkt 16). */
export function topicoppretter(catenda: Integrasjon): Topicoppretter {
  const egenBruker = husketEgenBruker(catenda);
  return {
    async finnTopic(boardId, sakId) {
      const { id } = await egenBruker();
      return medToken(catenda, (t) => catenda.oauth.finnTopic(boardId, sakId, id, t));
    },
    opprettTopic: (boardId, topic) =>
      medToken(catenda, (t) => catenda.oauth.opprettTopic(boardId, topic, t)),
  };
}

/** `opprettTopic` endrer noe i Catenda og kaller `merkEndring` før forespørselen sendes. */
export interface Topicoppretter {
  /** Topicen integrasjonen har laget på boardet med lenken til saken, eller null. */
  finnTopic(boardId: string, sakId: string): Promise<LagetTopic | null>;
  opprettTopic(boardId: string, topic: NyTopic): Promise<LagetTopic>;
}

/**
 * Brevet og vedleggene som dokumenter i biblioteket, med referansene på topicen (B-03, #371,
 * #790). `lastOppDokument` og `opprettDokumentreferanse` endrer noe i Catenda og kaller
 * `merkEndring` før forespørselen sendes; i klienten gjør `forespoersel` det.
 */
export interface Dokumentleverandoer {
  finnDokument(maal: Dokumentmaal, navn: string): Promise<string | null>;
  hentDokument(maal: Dokumentmaal, id: string): Promise<Uint8Array | null>;
  lastOppDokument(maal: Dokumentmaal, dokument: Brevdokument): Promise<string | null>;
  finnMappe(maal: Dokumentmaal, navn: string): Promise<string | null>;
  opprettMappe(maal: Dokumentmaal, navn: string): Promise<string | null>;
  dokumentreferanser(boardId: string, topicId: string): Promise<Referanse[]>;
  opprettDokumentreferanse(boardId: string, topicId: string, dokumentId: string): Promise<string>;
}

/** Leveringen gjøres av integrasjonen, med dens eget token, som topicen. */
export function dokumentleverandoer(catenda: Integrasjon): Dokumentleverandoer {
  return {
    finnDokument: (maal, navn) =>
      medToken(catenda, (t) => catenda.oauth.finnDokument(maal, navn, t)),
    hentDokument: (maal, id) => medToken(catenda, (t) => catenda.oauth.hentDokument(maal, id, t)),
    lastOppDokument: (maal, dokument) =>
      medToken(catenda, (t) => catenda.oauth.lastOppDokument(maal, dokument, t)),
    finnMappe: (maal, navn) => medToken(catenda, (t) => catenda.oauth.finnMappe(maal, navn, t)),
    opprettMappe: (maal, navn) =>
      medToken(catenda, (t) => catenda.oauth.opprettMappe(maal, navn, t)),
    dokumentreferanser: (board, topic) =>
      medToken(catenda, (t) => catenda.oauth.dokumentreferanser(board, topic, t)),
    opprettDokumentreferanse: (board, topic, dokument) =>
      medToken(catenda, (t) => catenda.oauth.opprettDokumentreferanse(board, topic, dokument, t)),
  };
}

/** Det behandlingen av innboksen slår opp i Catenda, med integrasjonens eget token (#819). */
export interface Innboksoppslag extends Catenda {
  /** Forfatteren av topicene integrasjonen lager, i `catendaId()`-formen (#741 punkt 17). */
  integrasjonensBruker(): Promise<string>;
  /** Forfatteren av kommentarene integrasjonen skriver, som er e-posten dens, eller null uten e-post (#972). */
  integrasjonensEpost(): Promise<string | null>;
  /** Topicen på boardet, eller null når Catenda ikke finner den der. */
  topic(boardId: string, topicId: string): Promise<Topic | null>;
  kommentarer(boardId: string, topicId: string): Promise<Kommentar[]>;
  /** Endrer noe i Catenda og kaller `merkEndring` før forespørselen sendes. */
  opprettKommentar(boardId: string, topicId: string, kommentar: string): Promise<string>;
}

export function innboksintegrasjon(catenda: Integrasjon): Innboksoppslag {
  const egenBruker = husketEgenBruker(catenda);
  return {
    ...integrasjonen(catenda),
    integrasjonensBruker: async () => (await egenBruker()).id,
    integrasjonensEpost: async () => (await egenBruker()).epost,
    topic: (board, topic) => medToken(catenda, (t) => catenda.oauth.topic(board, topic, t)),
    kommentarer: (board, topic) =>
      medToken(catenda, (t) => catenda.oauth.kommentarer(board, topic, t)),
    opprettKommentar: (board, topic, kommentar) =>
      medToken(catenda, (t) => catenda.oauth.opprettKommentar(board, topic, kommentar, t)),
  };
}

/** Medlemmene og teamene for tilgangskontrollen, med integrasjonens eget token. */
export function integrasjonen(catenda: Integrasjon): Catenda {
  return {
    medlemmer: (catendaProsjektId) =>
      medToken(catenda, (t) => catenda.oauth.medlemmer(catendaProsjektId, t)),
    teammedlemmer: (catendaProsjektId, teamId) =>
      medToken(catenda, (t) => catenda.oauth.teammedlemmer(catendaProsjektId, teamId, t)),
  };
}
