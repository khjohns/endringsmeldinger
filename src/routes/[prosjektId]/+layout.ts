import { error } from '@sveltejs/kit';
import { ApiError, setActiveProjectId } from '#lib/api/client.ts';
import { getProject, listProjects } from '#lib/api/projects.ts';
import type { LayoutLoad } from './$types';

// Med ett prosjekt er prosjektnavnet i topplinja ikke en lenke til prosjektvelgeren (#2987
// valg 2). Kan listen ikke hentes, står lenken.
async function harFlereProsjekter() {
  try {
    return (await listProjects()).length !== 1;
  } catch {
    return true;
  }
}

// Feilsiden viser teksten for `art`, og ikke serverens melding (`+error.svelte`).
function prosjektfeil(e: unknown): never {
  if (!(e instanceof ApiError)) throw e;
  if (e.status === 403 || e.status === 404)
    error(404, { message: e.message, art: 'prosjektet-finnes-ikke' });
  // Status 0 er et kall uten svar (`NETTFEIL`).
  if (e.status === 0) error(503, { message: e.message, art: 'prosjektet-nett' });
  error(500, { message: e.message, art: 'prosjektet' });
}

export const load: LayoutLoad = async ({ params, parent }) => {
  await parent();
  const { prosjektId } = params;
  // Keep mutation requests scoped to the project in the URL.
  setActiveProjectId(prosjektId);
  const [project, flereProsjekter] = await Promise.all([
    getProject(prosjektId).catch(prosjektfeil),
    harFlereProsjekter(),
  ]);
  return { project, flereProsjekter };
};
