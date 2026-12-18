import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
  return { sakId: params.sakId, prosjektId: params.prosjektId };
};
