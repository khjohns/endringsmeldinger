import { tilSakslistenNaarInaktiv } from '#lib/kontraktsstatus.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, parent }) => {
  tilSakslistenNaarInaktiv((await parent()).project, params.prosjektId);
};
