import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { fetchCaseList } from '#lib/api/cases.ts';
import { fanen, sakskodeI } from '#lib/components/varden/saksliste.ts';
import { tilSakslistenNaarInaktiv } from '#lib/kontraktsstatus.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, params: { prosjektId } }) => {
  tilSakslistenNaarInaktiv((await parent()).project);
  // Skjemaet og utkastet er totalentreprenørens (#3465). Kan siden ikke hentes, sier sakslisten hvorfor.
  const liste = await fetchCaseList(prosjektId).catch(() => null);
  if (liste?.part !== 'TE') redirect(307, resolve('/[prosjektId]', { prosjektId }));
  return {
    kandidater: liste.saker
      .filter((s) => fanen(s) === 'koe')
      .map((s) => ({ sakId: s.sak_id, tittel: s.sakstittel, sakskode: sakskodeI(s) })),
  };
};
