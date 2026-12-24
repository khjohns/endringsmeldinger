import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { fetchCaseList } from '#lib/api/cases.ts';
import { tilSakslistenNaarInaktiv } from '#lib/kontraktsstatus.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, params: { prosjektId } }) => {
  tilSakslistenNaarInaktiv((await parent()).project);
  // Skjemaet og utkastet er totalentreprenørens (#3465). Kan siden ikke hentes, sier sakslisten hvorfor.
  const part = await fetchCaseList(prosjektId).then(
    (saker) => saker.part,
    () => null
  );
  if (part !== 'TE') redirect(307, resolve('/[prosjektId]', { prosjektId }));
};
