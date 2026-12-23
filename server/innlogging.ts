/**
 * Innloggingsinngangene (F0b-5a, #659): Catenda-innloggingen, sesjonen,
 * utloggingen og CSRF-tokenet, med samme stier, svar og kapsler som
 * `backend/routes/auth_routes.py` og `/api/csrf-token` i
 * `backend/routes/utility_routes.py`, så frontenden ikke endres når rutingen
 * flyttes (F0b-8).
 *
 * Tilbakekallet løser identiteten gjennom `koe_api.catenda_identitet`, med
 * issueren låst i basen og subjektet i `catendaId()`-formen fra `CatendaOAuth`,
 * og deretter medlemskapet, som `AuthService.login` i Python (F0b-5b, #638): med
 * brukerens token hentes medlemslisten for hvert koblet prosjekt brukeren er med i
 * i Catenda, og medlemskapet blir inaktivt i de koblede prosjektene brukeren ikke
 * lenger er med i (DL-U8). Identiteten løses før deaktiveringen, så fraværet føres
 * også ved første innlogging (DL-U9, PR #652). Subjektet kommer fra Catenda, aldri
 * fra forespørselen. Feiler et ledd, opprettes ingen sesjon.
 *
 * Kode, token og feil fra Catenda når aldri loggen, svaret eller adressen;
 * loggen får bare navnet på feiltypen, som i Python.
 */

import {
  loggAvvisning,
  type ForsoektIdentitet,
  type Innloggingsavvisning,
} from './tilgangslogg.ts';
import { kjenteLoggfelter, loggFeil } from './logg.ts';
import { validateHeaderName, validateHeaderValue, type IncomingMessage } from 'node:http';

import type { Avhengigheter, Innlogget, Rute, Svar } from './rutetyper.ts';
import { informasjonskapsel, sesjonsnavn, uuidMedBindestreker } from './autorisasjon.ts';
import { CatendaOAuth, catendaFraMiljoe, type CatendaBruker } from './catenda.ts';
import { sql, utenKontekst, type Pool } from './datalag.ts';
import { fast, feilsvar, svarhoder } from './inngang.ts';
import {
  deaktiverVedInnlogging,
  hentemerke,
  kobledeProsjekter,
  synkroniserProsjekt,
  UavklartRekkefoelge,
} from './medlemskap.ts';
import {
  brukInnloggingsforsoek,
  erStilleForsoek,
  opprettInnloggingsforsoek,
  opprettSesjon,
  sesjonsvarighet,
  slettSesjon,
} from './sesjon.ts';

/** Det inngangene trenger av `CatendaOAuth`, så testene kan stå for Catenda. */
export type Innloggingsleverandoer = Pick<
  CatendaOAuth,
  'autorisasjonsadresse' | 'byttKode' | 'bruker' | 'prosjekter' | 'medlemmer'
>;

export interface Innlogging {
  /** Opprinnelsen til frontenden, uten `/` til slutt (`AUTH_FRONTEND_URL`). */
  frontend: string;
  oauth: Innloggingsleverandoer;
  /** Grensen for innlogginger som startes; uten den `innloggingsgrense()` (#1059). */
  grense?: Innloggingsgrense;
}

const FORSOEKETS_LEVETID = 600;
const STOERSTE_RETURSTI = 2048;

/** `Cache-Control: no-store` settes av ruteren for hvert svar (`svarhoder`). */
const PRIVAT = { 'Referrer-Policy': 'no-referrer' };

/** Sann når en innlogging fra `adresse` kan startes nå, og telles da. */
export interface Innloggingsgrense {
  tillat(adresse: string, naa?: number): boolean;
}

/**
 * Hver start skriver et innloggingsforsøk, og inngangen er åpen (#1059). Startene telles per
 * klientadresse i faste minuttvinduer, så én kilde ikke kan stenge ute de andre, og samlet
 * under et tak for mange kilder og for en kilde som når serveren utenom nginx og setter
 * adressen selv. Adressen er `X-Real-IP`, som nginx overskriver med `$remote_addr`
 * (`nginx.conf`), ellers forbindelsens. nginx og serveren går i hver sin container
 * (`Dockerfile.ts-serveren`), så forbindelsen er nginx sin og kan ikke skille kildene.
 * Med taket og levetiden på 600 s står det høyst om lag 12 000 forsøk i basen, fordi et stille
 * forsøk kan gi ett til i tilbakekallet, pluss det som venter på ryddingen.
 */
export const INNLOGGINGER_PER_ADRESSE = 30;
export const INNLOGGINGER_TOTALT = 600;

export function innloggingsgrense(
  perAdresse = INNLOGGINGER_PER_ADRESSE,
  totalt = INNLOGGINGER_TOTALT
): Innloggingsgrense {
  let vindu = -1;
  let antall = 0;
  let perKilde = new Map<string, number>();
  return {
    tillat(adresse, naa = Date.now()) {
      const dette = Math.floor(naa / 60_000);
      if (dette !== vindu) {
        vindu = dette;
        antall = 0;
        perKilde = new Map();
      }
      const fra = perKilde.get(adresse) ?? 0;
      if (antall >= totalt || fra >= perAdresse) return false;
      antall += 1;
      perKilde.set(adresse, fra + 1);
      return true;
    },
  };
}

const grenser = new WeakMap<Innlogging, Innloggingsgrense>();
function grenseFor(innlogging: Innlogging): Innloggingsgrense {
  if (innlogging.grense) return innlogging.grense;
  let grense = grenser.get(innlogging);
  if (!grense) grenser.set(innlogging, (grense = innloggingsgrense()));
  return grense;
}

function klientadresse(foresporsel: IncomingMessage): string {
  const hode = foresporsel.headers['x-real-ip'];
  return (typeof hode === 'string' && hode) || foresporsel.socket.remoteAddress || '';
}

/** `validate_config` i `AuthService`: statiske HTTPS-adresser, HTTP bare mot localhost i utvikling. */
function kontrollerAdresse(verdi: string, miljoe: NodeJS.ProcessEnv): URL {
  let adresse: URL;
  try {
    adresse = new URL(verdi);
  } catch {
    throw new Error('Innloggingen trenger statiske HTTPS-adresser');
  }
  const lokal =
    miljoe.APP_ENV === 'development' && ['localhost', '127.0.0.1'].includes(adresse.hostname);
  if (
    !adresse.host ||
    adresse.username ||
    adresse.password ||
    adresse.search ||
    adresse.hash ||
    verdi.includes('?') ||
    verdi.includes('#') ||
    !(adresse.protocol === 'https:' || (lokal && adresse.protocol === 'http:'))
  ) {
    throw new Error('Innloggingen trenger statiske HTTPS-adresser');
  }
  return adresse;
}

/**
 * Innloggingen fra miljøet, med klienten integrasjonen også bruker når den er gitt
 * (#726 punkt 4). Tilbakekallsadressen kontrolleres slik klienten sender den til
 * Catenda, ikke i `miljoe`, som klienten kan være bygget uten (#879 punkt 4). Kaster
 * når oppsettet mangler eller er ugyldig; meldingen har aldri med verdiene, så
 * hemmeligheten ikke kan havne i loggen.
 */
export function innloggingFraMiljoe(
  miljoe: NodeJS.ProcessEnv = process.env,
  catenda?: { oauth: CatendaOAuth }
): Innlogging {
  const frontend = kontrollerAdresse(miljoe.AUTH_FRONTEND_URL ?? '', miljoe);
  if (frontend.pathname !== '/') throw new Error('AUTH_FRONTEND_URL må være en opprinnelse');
  const { oauth } = catenda ?? catendaFraMiljoe(miljoe);
  const tilbakekallsadresse = new URL(oauth.autorisasjonsadresse('')).searchParams.get(
    'redirect_uri'
  );
  kontrollerAdresse(tilbakekallsadresse ?? '', miljoe);
  // Opprinnelsen har verten i punycode, så adressen kan stå i `Location` (#763 punkt 8).
  return { frontend: frontend.origin, oauth };
}

/**
 * `safe_return_path` i `backend/lib/auth/domain.py`: bare en lokal sti utenfor
 * `/api/` og `/login`, ellers `/`. Kontrollen gjøres på stien dekodet én gang
 * til, og stien selv må også begynne med én `/`, som basen krever. `/api/`,
 * `/login` og `//` prøves også etter punktsegmentene, som nettleseren løser opp:
 * `/.//x` blir `//x`, som en klient ville lest som en vert (#716 punkt 7). Tegn
 * utenfor ASCII prosentkodes, så stien kan stå i `Location`, og lengden telles
 * etterpå, i UTF-16-enheter, som basen teller (kravet i #659).
 */
export function tryggRetursti(verdi: string | null | undefined): string {
  let sti: string;
  let dekodet: string;
  try {
    // Et hode tar bare ASCII; `%` og resten av ASCII står som de er.
    sti = (verdi || '/').replace(/[^\x21-\x7e]+/g, encodeURIComponent);
    dekodet = decodeURIComponent(sti);
  } catch {
    return '/';
  }
  const lokal = (s: string) =>
    s.startsWith('/') &&
    !s.startsWith('//') &&
    !s.includes('\\') &&
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f\u007f]/.test(s);
  const opploest = (s: string) => new URL(s, 'http://lokal').pathname;
  if (
    sti.length > STOERSTE_RETURSTI ||
    !lokal(sti) ||
    !lokal(dekodet) ||
    opploest(sti).startsWith('//') ||
    opploest(dekodet).startsWith('//') ||
    /^\/(api\/|login)/.test(opploest(dekodet))
  )
    return '/';
  return sti;
}

/** `set_cookie` i `auth_routes.py`: `Secure` følger `__Host-`-prefikset. */
function kapsel(navn: string, verdi: string, levetid: number, naa: Date): string {
  const utloeper = new Date(naa.getTime() + levetid * 1000).toUTCString();
  const sikker = navn.startsWith('__Host-') ? '; Secure' : '';
  return `${navn}=${verdi}; Expires=${utloeper}; Max-Age=${levetid}${sikker}; HttpOnly; Path=/; SameSite=Lax`;
}

const omdiriger = (adresse: string, kapsler: string[]): Svar => [
  302,
  null,
  { Location: adresse, 'Set-Cookie': kapsler },
];

/**
 * Kaster som `writeHead` for et navn eller en verdi Node ikke godtar, i hodene
 * ruteren skriver for svaret på `rute` (#854 punkt 2).
 */
function kontrollerHoder(svar: Svar, rute: Rute): void {
  for (const [navn, verdi] of Object.entries(svarhoder(svar, rute.hoder)))
    for (const v of verdi === undefined ? [] : [verdi].flat()) {
      validateHeaderName(navn);
      validateHeaderValue(navn, String(v));
    }
}

const utilgjengelig = (): Svar => [
  503,
  { error: 'AUTH_UNAVAILABLE', message: 'Innlogging er midlertidig utilgjengelig.' },
];

/** `app_users.id` for Catenda-identiteten. Basen avviser et subjekt som ikke er normalisert. */
export async function catendaIdentitet(pool: Pool, bruker: CatendaBruker): Promise<string> {
  const svar = await utenKontekst(pool)
    .input('subjekt', sql.NVarChar(400), bruker.subjekt)
    .input('epost', sql.NVarChar(320), bruker.epost)
    .input('navn', sql.NVarChar(400), bruker.navn)
    .output('bruker', sql.UniqueIdentifier)
    .execute('koe_api.catenda_identitet');
  const id = svar.output.bruker;
  if (typeof id !== 'string' || !id) throw new Error('Identiteten ble ikke avgjort');
  return id.toLowerCase();
}

/**
 * `AuthService.login`: identiteten, så medlemslistene og deaktiveringen. Prosjektlisten
 * har et hentemerke før og etter hentingen (B-04 punkt 1, #3124), og
 * en ufullstendig liste gir feil, aldri en deaktivering (B-04 punkt 4).
 */
async function medlemskapVedInnlogging(
  pool: Pool,
  oauth: Innloggingsleverandoer,
  token: string,
  verifisert: (id: ForsoektIdentitet) => void
): Promise<string> {
  const catendaBruker = await oauth.bruker(token);
  const subjekt = uuidMedBindestreker(catendaBruker.subjekt);
  if (subjekt) verifisert({ subjekt });
  const bruker = await catendaIdentitet(pool, catendaBruker);
  kjenteLoggfelter({ aktor_id: bruker });
  const foer = await hentemerke(pool);
  const catendaProsjekter = [...(await oauth.prosjekter(token))];
  const etter = await hentemerke(pool);
  for (const prosjekt of await kobledeProsjekter(pool, catendaProsjekter))
    try {
      await synkroniserProsjekt(pool, prosjekt, (c) => oauth.medlemmer(c, token));
    } catch (feil) {
      // Den lagrede listen ble hentet samtidig, så den beholdes (DL-U17 punkt 8, #1129).
      if (!(feil instanceof UavklartRekkefoelge)) throw feil;
      loggFeil('Medlemslisten ble ikke skrevet ved innloggingen', feil, 'warn');
    }
  await deaktiverVedInnlogging(pool, {
    subjekt: catendaBruker.subjekt,
    catendaProsjekter,
    hentet: foer.hentet,
    merker: { foer: foer.merke, etter: etter.merke },
  });
  return bruker;
}

const HENDELSE = 'innlogging_catenda';

/** Navnet på innloggingskapselen, som binder forsøket til nettleseren. */
const forsoekskapsel = () => `${sesjonsnavn()}_login`;

/**
 * Feilkodene som sier at Catenda må vise en side (#3271). De fire første er kodene for
 * `prompt=none` i OpenID Connect Core 3.1.2.6. Catenda dokumenterer ikke kodene sine, og uten
 * en side er det ingen bruker som kan ha avslått, så `access_denied` betyr det samme her.
 */
const MAA_VISE_SIDE: ReadonlySet<string> = new Set([
  'login_required',
  'consent_required',
  'interaction_required',
  'account_selection_required',
  'access_denied',
]);

/**
 * Oppretter et forsøk og sender nettleseren til Catenda. Den nye kapselen erstatter den
 * fra et tidligere forsøk.
 */
async function startForsoek(
  innlogging: Innlogging,
  avh: Required<Avhengigheter>,
  retursti: string,
  stille: boolean
): Promise<Svar> {
  const forsoek = await opprettInnloggingsforsoek(avh.datalag, retursti, { stille });
  return omdiriger(
    innlogging.oauth.autorisasjonsadresse(forsoek.state, erStilleForsoek(forsoek.nettleser)),
    [kapsel(forsoekskapsel(), forsoek.nettleser, FORSOEKETS_LEVETID, avh.tidspunkt())]
  );
}

/**
 * Bare et trykk i løsningen starter en stille innlogging. En lenke fra et annet nettsted kunne
 * ellers logget inn en bruker som har logget ut, uten at brukeren gjorde noe.
 */
const fraLoesningen = (foresporsel: IncomingMessage) =>
  foresporsel.headers['sec-fetch-site'] === 'same-origin';

async function loggInn(foresporsel: IncomingMessage, avh: Required<Avhengigheter>): Promise<Svar> {
  const avvist = () =>
    loggAvvisning(
      avh.datalag,
      { hendelse: HENDELSE, grunn: 'utilgjengelig' },
      { eier: avh, naa: avh.tidspunkt() }
    );
  if (!avh.innlogging) {
    await avvist();
    return utilgjengelig();
  }
  if (!grenseFor(avh.innlogging).tillat(klientadresse(foresporsel))) {
    const [status, kropp] = feilsvar(
      429,
      'RATE_LIMITED',
      'For mange innlogginger. Prøv igjen om et minutt.'
    );
    return [status, kropp, { 'Retry-After': '60' }];
  }
  const url = new URL(foresporsel.url ?? '/', 'http://localhost');
  try {
    return await startForsoek(
      avh.innlogging,
      avh,
      tryggRetursti(url.searchParams.get('return_to')),
      fraLoesningen(foresporsel) &&
        !erStilleForsoek(informasjonskapsel(foresporsel, forsoekskapsel()))
    );
  } catch (feil) {
    loggFeil('Innloggingen kunne ikke startes', feil);
    await avvist();
    return utilgjengelig();
  }
}

async function tilbakekall(
  foresporsel: IncomingMessage,
  avh: Required<Avhengigheter>,
  rute: Rute
): Promise<Svar> {
  const innlogging = avh.innlogging;
  let identitet: ForsoektIdentitet | undefined;
  const avvis = (grunn: Innloggingsavvisning) =>
    loggAvvisning(
      avh.datalag,
      { hendelse: HENDELSE, grunn, identitet },
      { eier: avh, naa: avh.tidspunkt() }
    );
  if (!innlogging) {
    await avvis('utilgjengelig');
    return [503, { error: 'AUTH_UNAVAILABLE' }];
  }
  const url = new URL(foresporsel.url ?? '/', 'http://localhost');
  const navn = sesjonsnavn();
  const naa = avh.tidspunkt();
  const ryddForsoek = kapsel(forsoekskapsel(), '', 0, naa);
  const nettleser = informasjonskapsel(foresporsel, forsoekskapsel());
  // Kapselen fra et stille forsøk som ikke lyktes, blir liggende til den utløper, så neste
  // innlogging er den vanlige. Ellers kunne samme feil stenge brukeren ute hver gang.
  const ryddEtterFeil = erStilleForsoek(nettleser) ? [] : [ryddForsoek];
  const mislyktesTil = (retursti: string) =>
    omdiriger(
      `${innlogging.frontend}/login?error=login_failed${
        retursti === '/' ? '' : `&return_to=${encodeURIComponent(retursti)}`
      }`,
      ryddEtterFeil
    );
  // Uten et gyldig forsøk er returstien ukjent; med forsøket står den med i `/login` (#2978).
  let mislyktes = mislyktesTil('/');
  let grunn: Innloggingsavvisning = 'utilgjengelig';
  try {
    const state = url.searchParams.getAll('state');
    const kode = url.searchParams.getAll('code');
    const retursti =
      state.length === 1 && state[0] && nettleser
        ? await brukInnloggingsforsoek(avh.datalag, state[0], nettleser)
        : null;
    if (retursti === null) {
      await avvis('ugyldig_forsoek');
      return mislyktes;
    }
    // Basen gir den lagrede stien tilbake uten ny kontroll.
    const trygg = tryggRetursti(retursti);
    mislyktes = mislyktesTil(trygg);
    const feilkoder = url.searchParams.getAll('error');
    if (erStilleForsoek(nettleser) && feilkoder.length === 1 && MAA_VISE_SIDE.has(feilkoder[0]))
      return await startForsoek(innlogging, avh, trygg, false);
    if (url.searchParams.get('error') || kode.length !== 1 || !kode[0]) {
      await avvis(url.searchParams.get('error') ? 'leverandoer_avviste' : 'kode_mangler');
      return mislyktes;
    }
    const innlogget = (token: string) =>
      omdiriger(`${innlogging.frontend}${trygg}`, [
        kapsel(navn, token, sesjonsvarighet().levetid, naa),
        ryddForsoek,
      ]);
    // Hodene prøves før sesjonen endres, så et hode Node avviser, ikke etterlater en
    // sesjon klienten aldri fikk (#763 punkt 8). Tokenet er base64url.
    kontrollerHoder(innlogget(''), rute);
    grunn = 'identitet_eller_medlemskap';
    const bruker = await medlemskapVedInnlogging(
      avh.datalag,
      innlogging.oauth,
      await innlogging.oauth.byttKode(kode[0]),
      (verifisert) => {
        identitet = verifisert;
      }
    );
    kjenteLoggfelter({ aktor_id: bruker });
    grunn = 'sesjon_feilet';
    const sesjon = await opprettSesjon(avh.datalag, bruker, {
      hendelse: HENDELSE,
      gammel: informasjonskapsel(foresporsel, navn),
    });
    return innlogget(sesjon.token);
  } catch (feil) {
    loggFeil('Tilbakekallet fra innloggingen feilet', feil);
    await avvis(grunn);
    return mislyktes;
  }
}

async function visSesjon({ sesjon }: Innlogget): Promise<Svar> {
  return [200, { user: sesjon.bruker, csrfToken: sesjon.csrfToken }];
}

async function loggUt({ token }: Innlogget, avh: Required<Avhengigheter>): Promise<Svar> {
  await slettSesjon(avh.datalag, token);
  return [
    200,
    { success: true },
    { 'Set-Cookie': [kapsel(sesjonsnavn(), '', 0, avh.tidspunkt())] },
  ];
}

/** `expiresIn` er sekundene til sesjonen løper ut uten ny bruk, etter lesingen i denne forespørselen. */
async function csrfToken({ sesjon }: Innlogget): Promise<Svar> {
  return [200, { csrfToken: sesjon.csrfToken, expiresIn: sesjon.sekunderIgjen }];
}

const TILBAKEKALLET: Rute = {
  metode: 'GET',
  ...fast('/api/auth/catenda/callback'),
  tilgang: {
    utenSesjon:
      'Tilbakekallet fra Catenda, som oppretter sesjonen. Staten og innloggingskapselen binder det til forsøket.',
  },
  hoder: PRIVAT,
  behandle: (f: IncomingMessage, avh: Required<Avhengigheter>) =>
    tilbakekall(f, avh, TILBAKEKALLET),
};

export const INNLOGGINGSRUTER: readonly Rute[] = [
  {
    metode: 'GET',
    ...fast('/api/auth/catenda/login'),
    tilgang: { utenSesjon: 'Starter innloggingen; brukeren har ingen sesjon ennå.' },
    hoder: PRIVAT,
    behandle: loggInn,
  },
  TILBAKEKALLET,
  {
    metode: 'GET',
    ...fast('/api/auth/session'),
    tilgang: { utenProsjekt: 'Sesjonen gjelder brukeren, ikke et prosjekt.' },
    hoder: PRIVAT,
    behandle: visSesjon,
  },
  {
    metode: 'POST',
    ...fast('/api/auth/logout'),
    tilgang: { utenProsjekt: 'Utloggingen sletter brukerens sesjon, uavhengig av prosjekt.' },
    hoder: PRIVAT,
    behandle: loggUt,
  },
  {
    metode: 'GET',
    ...fast('/api/csrf-token'),
    tilgang: { utenProsjekt: 'CSRF-tokenet hører til sesjonen, ikke til et prosjekt.' },
    behandle: csrfToken,
  },
];
