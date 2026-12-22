import { apiFetch, hentFil, prosjekthode } from './client.ts';
import type { Rapportsvaret } from '#lib/kontroll/rapport.ts';

const sti = (prosjektId: string) => `/api/projects/${encodeURIComponent(prosjektId)}/rapport`;

/** Rapporten for prosjektet, regnet av kjernen ved lesing (#3099). */
export const hentRapporten = (prosjektId: string): Promise<Rapportsvaret> =>
  apiFetch<Rapportsvaret>(sti(prosjektId), { headers: prosjekthode(prosjektId) });

/** De samme tallene som en Excel-fil. Prosjektet står i hodet, så en vanlig lenke er ikke nok. */
export const hentRapportenSomExcel = (prosjektId: string): Promise<Blob> =>
  hentFil(
    `${sti(prosjektId)}/excel`,
    prosjektId,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Kunne ikke hente rapporten som Excel.'
  );
