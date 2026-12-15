import { setActiveProjectId } from '#lib/api/client.ts';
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

export const load: LayoutLoad = async ({ params, parent }) => {
  await parent();
  const { prosjektId } = params;
  // Keep mutation requests scoped to the project in the URL.
  setActiveProjectId(prosjektId);
  const [project, flereProsjekter] = await Promise.all([
    getProject(prosjektId),
    harFlereProsjekter(),
  ]);
  return { project, flereProsjekter };
};
