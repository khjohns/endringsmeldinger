/**
 * API Client
 *
 * Centralized HTTP client for backend communication.
 * Handles authentication, error handling, and request formatting.
 */

import { annenErInnlogget } from '#lib/components/varden/lagredeutkast.ts';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

// Aktivt prosjekt, satt av [prosjektId]/+layout.ts. Ingen default: de
// prosjektuavhengige rutene trenger ingen header.
let activeProjectId: string | null = null;

export function setActiveProjectId(projectId: string) {
  activeProjectId = projectId;
}

export function getActiveProjectId(): string | null {
  return activeProjectId;
}

/** Prosjekt-headeren, eller ingen header når prosjektet er ukjent. */
export function projectHeaders(projectId: string | null = activeProjectId): Record<string, string> {
  return projectId ? { 'X-Project-ID': projectId } : {};
}

/**
 * Prosjektet fra ruta er påkrevd i hvert kall og erstatter alltid det aktive (#743), så
 * saken ikke leses eller skrives i et annet prosjekt. En tom streng avvises av serveren.
 */
export const prosjekthode = (prosjektId: string) => ({ 'X-Project-ID': prosjektId });

/** Henter en fil fra prosjektet. Et svar av en annen type enn `type`, er en feil. */
export async function hentFil(
  sti: string,
  prosjektId: string,
  type: string,
  feiltekst: string
): Promise<Blob> {
  const svar = await fetch(`${API_BASE_URL}${sti}`, {
    credentials: 'include',
    headers: prosjekthode(prosjektId),
  });
  if (!svar.ok || svar.headers.get('content-type')?.split(';')[0] !== type)
    throw new Error(feiltekst);
  return svar.blob();
}

// CSRF token storage and fetching
let csrfToken: string | null = null;
let csrfTokenPromise: Promise<string> | null = null;
let csrfGeneration = 0;

async function fetchCsrfToken(): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/api/csrf-token`, { credentials: 'include' });
  if (!response.ok) {
    if (response.status === 401) redirectToLogin();
    throw new ApiError(response.status, 'Kunne ikke bekrefte sesjonen.');
  }
  const data = await response.json();
  return data.csrfToken;
}

/**
 * Hent gjeldende CSRF-token. Eksportert fordi opplasting av vedlegg sender
 * multipart og derfor ikke kan gå gjennom apiFetch, som setter JSON-header.
 */
export async function getCsrfToken(forceRefresh: boolean = false): Promise<string> {
  // Ellers ville et brev fra den forrige brukeren blitt sendt med sesjonen til den nye (#3465).
  if (annenErInnlogget()) throw new ApiError(403, 'Kunne ikke bekrefte sesjonen.');
  if (csrfToken && !forceRefresh) {
    return csrfToken;
  }

  // Clear old token if forcing refresh
  if (forceRefresh) {
    clearCsrfToken();
  }

  // Prevent multiple simultaneous fetches
  if (!csrfTokenPromise) {
    const generation = csrfGeneration;
    const pending = fetchCsrfToken()
      .then((token) => {
        if (generation === csrfGeneration) csrfToken = token;
        return token;
      })
      .finally(() => {
        if (csrfTokenPromise === pending) csrfTokenPromise = null;
      });
    csrfTokenPromise = pending;
  }

  return csrfTokenPromise;
}

// Clear CSRF token (used on 403 errors to force refresh)
export function clearCsrfToken() {
  csrfGeneration++;
  csrfToken = null;
  csrfTokenPromise = null;
}

/**
 * Meldingen når `fetch` eller lesingen av svaret feiler (#1151). Den gjelder både et
 * kall som aldri nådde serveren og et svar som gikk tapt etter at serveren lagret.
 */
export const NETTFEIL = 'Fikk ikke svar fra serveren. Kontroller nettforbindelsen.';

/**
 * Meldingen når svaret kom, men ikke kunne leses, for eksempel ugyldig JSON fra en
 * mellomtjener (#1158). Status 500 gjør utfallet usikkert, så kjernekallene prøver
 * igjen med samme kommando-ID (`erUsikkertUtfall`).
 */
export const LESEFEIL = 'Svaret fra serveren kunne ikke leses. Prøv igjen.';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Forklaringen fra serveren når lista over teamene hindrer tilgangen (DL-U21), ellers `null`.
 * Den sier hva brukeren må gjøre, så den står i stedet for den generelle lastefeilen.
 */
export const teamhindring = (e: unknown): string | null =>
  e instanceof ApiError &&
  (e.data as { error?: unknown } | undefined)?.error === 'CONTRACT_ACCESS_UNAVAILABLE'
    ? e.message
    : null;

/**
 * HTTP status codes that indicate transient errors worth retrying.
 * - 408: Request Timeout
 * - 429: Too Many Requests (rate limited)
 * - 500: Internal Server Error
 * - 502: Bad Gateway
 * - 503: Service Unavailable
 * - 504: Gateway Timeout
 */
const RETRYABLE_STATUS_CODES = [408, 429, 500, 502, 503, 504];

/**
 * Check if an error is retryable (transient network/server issue).
 *
 * Used by React Query's retry function to decide whether to retry failed requests.
 * Returns true for:
 * - Network errors (status 0)
 * - Server errors (5xx)
 * - Rate limiting (429)
 * - Timeouts (408)
 *
 * Returns false for:
 * - Client errors (4xx except 408, 429)
 * - Auth errors (401, 403)
 * - Not found (404)
 * - Validation errors (400, 422)
 */
function isRetryableError(error: unknown): boolean {
  // Network errors (fetch failed completely)
  if (error instanceof TypeError) {
    return true;
  }

  // ApiError with retryable status code, or a network failure from apiFetch (status 0)
  if (error instanceof ApiError) {
    return error.status === 0 || RETRYABLE_STATUS_CODES.includes(error.status);
  }

  // Unknown errors - don't retry to be safe
  return false;
}

/** Antall forsøk på nytt for forbigående feil, det samme som TanStack Query bruker som standard. */
const MAKS_FORSØK_PÅ_NYTT = 3;

/**
 * `retry` for QueryClient. Prøver på nytt forbigående feil, til `MAKS_FORSØK_PÅ_NYTT`
 * er brukt opp. 401, 403 og andre ikke-forbigående feil vises med en gang.
 * `antallMislykkede` er antall forsøk som har feilet før dette.
 */
export function skalPrøveIgjen(antallMislykkede: number, error: unknown): boolean {
  return antallMislykkede < MAKS_FORSØK_PÅ_NYTT && isRetryableError(error);
}

/**
 * Generic API fetch wrapper with error handling
 */
export async function apiFetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  // Låses før ventingen på CSRF; navigasjon kan bytte prosjekt imens.
  const headers = new Headers({ 'Content-Type': 'application/json', ...projectHeaders() });
  new Headers(options?.headers).forEach((value, key) => headers.set(key, value));
  const method = options?.method?.toUpperCase() ?? 'GET';
  const mutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  try {
    if (mutation) headers.set('X-CSRF-Token', await getCsrfToken());
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch(url, { ...options, credentials: 'include', headers });
      const contentType = response.headers.get('content-type');
      const data: unknown =
        contentType && (contentType.includes('application/json') || contentType.includes('+json'))
          ? await response.json()
          : await response.text();
      if (response.ok) return data as T;

      if (response.status === 401) redirectToLogin();
      const detail =
        typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : undefined;
      // Only an explicit CSRF rejection is safe to replay automatically.
      if (
        attempt === 0 &&
        mutation &&
        response.status === 403 &&
        detail?.error === 'CSRF validation failed'
      ) {
        headers.set('X-CSRF-Token', await getCsrfToken(true));
        continue;
      }
      // Serverne svarer med JSON; en tekstkropp kommer fra en mellomtjener, som
      // HTML-siden nginx gir ved 502, og vises ikke.
      const message =
        typeof detail?.message === 'string'
          ? detail.message
          : `Serveren svarte med feilkode ${response.status} uten forklaring.`;
      throw new ApiError(response.status, message, data);
    }
    throw new ApiError(403, 'Kunne ikke bekrefte sesjonen.');
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof TypeError) throw new ApiError(0, NETTFEIL);
    throw new ApiError(500, LESEFEIL);
  }
}

/** Sender brukeren til innloggingen og tilbake hit etterpå. */
export function redirectToLogin() {
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.replace(
      `/login?return_to=${encodeURIComponent(window.location.pathname + window.location.search)}`
    );
  }
}
