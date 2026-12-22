import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { RAPPORTPROSJEKTET, RAPPORTPUNKTET } from '#lib/kjernesak/demorapport.ts';
import { sakenFinnesVedPunktet } from '#lib/kjernesak/demosak.ts';
import type { PageLoad } from './$types';

/** En sak som ikke er i eksempelprosjektet, som i en gammel lenke, fører til rapporten. */
export const load: PageLoad = ({ params }) => {
  if (!sakenFinnesVedPunktet(RAPPORTPROSJEKTET, RAPPORTPUNKTET.id, params.sakId))
    redirect(307, resolve('/demo/rapport'));
};
