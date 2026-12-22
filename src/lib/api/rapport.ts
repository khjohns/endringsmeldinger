import { API_BASE_URL, apiFetch } from './client.ts';
import type { Rapportsvaret } from '#lib/kontroll/rapport.ts';

const sti = (prosjektId: string) => `/api/projects/${encodeURIComponent(prosjektId)}/rapport`;

/** Rapporten for prosjektet, regnet av kjernen ved lesing (#3099). */
export const hentRapporten = (prosjektId: string): Promise<Rapportsvaret> =>
  apiFetch<Rapportsvaret>(sti(prosjektId), { headers: { 'X-Project-ID': prosjektId } });

/** De samme tallene som en Excel-fil. Prosjektet står i hodet, så en vanlig lenke er ikke nok. */
export async function hentRapportenSomExcel(prosjektId: string): Promise<Blob> {
  const svar = await fetch(`${API_BASE_URL}${sti(prosjektId)}/excel`, {
    credentials: 'include',
    headers: { 'X-Project-ID': prosjektId },
  });
  if (
    !svar.ok ||
    !svar.headers.get('content-type')?.startsWith('application/vnd.openxmlformats-officedocument')
  )
    throw new Error('Kunne ikke hente rapporten som Excel.');
  return svar.blob();
}
