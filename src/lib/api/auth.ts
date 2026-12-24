import { merkUtlogget } from '#lib/components/varden/lagredeutkast.ts';
import { API_BASE_URL, apiFetch, ApiError, clearCsrfToken } from './client';

export interface AuthUser {
  id: string;
  name: string;
}

export async function getSession(): Promise<AuthUser> {
  const response = await fetch(`${API_BASE_URL}/api/auth/session`, { credentials: 'include' });
  if (!response.ok) throw new ApiError(response.status, 'Kunne ikke bekrefte innlogging.');
  return (await response.json()).user;
}

export function loginUrl(returnTo = '/'): string {
  return `${API_BASE_URL}/api/auth/catenda/login?return_to=${encodeURIComponent(returnTo)}`;
}

/** Sender nettleseren til innloggingen hos Catenda, som kommer tilbake til `returnTo`. */
export function gaaTilInnlogging(returnTo = '/'): void {
  window.location.assign(loginUrl(returnTo));
}

export async function logout(): Promise<void> {
  await apiFetch('/api/auth/logout', { method: 'POST' });
  clearCsrfToken();
  // Fanens lagring har skjemaet for ny sak som ikke er sendt (`lagreVentende` i
  // `varden/ventende.ts`). Neste bruker i samme fane skal ikke få det (#1678).
  try {
    sessionStorage.clear();
  } catch {
    // Uten tilgang til lagringen er ingenting lagret der.
  }
  merkUtlogget();
  window.location.replace('/login');
}
