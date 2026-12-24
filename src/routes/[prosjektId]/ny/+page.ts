import { fetchCaseList } from '#lib/api/cases.ts';
import { tilSakslistenNaarInaktiv } from '#lib/kontraktsstatus.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent }) => {
  const { project } = await parent();
  tilSakslistenNaarInaktiv(project);
  // Utkastet følger kontraktssiden (#3465). Er den ukjent, leses og lagres det ikke.
  const part = project
    ? await fetchCaseList(project.id).then(
        (saker) => saker.part,
        () => null
      )
    : null;
  return { part };
};
