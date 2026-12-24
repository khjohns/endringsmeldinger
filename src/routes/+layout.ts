export const ssr = false;
export const prerender = false;

import { redirect } from '@sveltejs/kit';
import { getSession } from '#lib/api/auth.ts';
import { ApiError } from '#lib/api/client.ts';
import { merkInnlogget } from '#lib/components/varden/lagredeutkast.ts';
import { fjernAndresVentende } from '#lib/components/varden/ventende.ts';
import { OM_TERMINO_STI } from '#lib/components/om-varden/sti.ts';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ url }) => {
  // Demoruta for brukerforløpene (#1330) bruker lokale data og trenger ingen sesjon.
  // «Om Termino» leses før innloggingen uten sesjon (#1452).
  const demo = url.pathname === '/demo' || url.pathname.startsWith('/demo/');
  if (url.pathname === '/login' || url.pathname === OM_TERMINO_STI || demo) {
    return { user: null };
  }
  try {
    const user = await getSession();
    // Forrige brukers utkast for ny sak skal ikke ligge igjen i fanen (#1678).
    if (user) {
      fjernAndresVentende(user.id);
      merkInnlogget(user.id);
    }
    return { user };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      redirect(303, `/login?return_to=${encodeURIComponent(url.pathname + url.search)}`);
    }
    // Oppsettet viser feilsiden i stedet for siden, også når siden selv feiler.
    return { user: null, innloggingenSvarerIkke: true };
  }
};
