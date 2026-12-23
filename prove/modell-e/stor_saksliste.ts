// Kostnaden per rad: sakslisten med mange hendelser
import * as F from './felles.ts'; import * as M from './modeller.ts';
const modell = process.argv[2]; const o = await F.lagOppsett(); const eier = o.datalag.base.pool; const srv = await F.startServer(o);
try {
  if (modell === 'skalar') await M.skalar(eier); if (modell === 'felt') await M.felt(eier);
  for (let i = 0; i < 400; i++) await F.opprettKjernesak(o);
  const hent = () => F.kall(srv.url, `/api/projects/${o.prosjekt.id}/saker`, { bruker: o.te, prosjektId: o.prosjekt.id });
  await hent(); const c0 = await F.cpu(eier); let r: any; for (let i = 0; i < 10; i++) r = await hent(); console.log(`== ${modell}: sakslisten varm med 400 saker, cpu ${((await F.cpu(eier)) - c0) / 10} ms, svar ${r.status}`);
} finally { await srv.stopp(); await F.rydd(o); } process.exit(0);
