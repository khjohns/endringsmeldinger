import { setActiveProjectId } from '#lib/api/client.ts';
import { getProject } from '#lib/api/projects.ts';
import { lagreSistAapnet } from '#lib/components/prosjektvelger/sistAapnet.ts';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ params, parent }) => {
  const { user } = await parent();
  const { prosjektId } = params;
  // Keep mutation requests scoped to the project in the URL.
  setActiveProjectId(prosjektId);
  const project = await getProject(prosjektId);
  // Også en direktelenke til en sak eller en saksliste teller som sist åpnet (#2966).
  lagreSistAapnet(user?.id, project.id);
  return { project };
};
