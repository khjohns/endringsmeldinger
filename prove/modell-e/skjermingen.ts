// Hva stopper modellen når noe glemmes eller endres underveis?
import * as F from './felles.ts'; import * as M from './modeller.ts'; import { transaksjon, utenKontekst, Tilbakerulling } from '../../server/datalag.ts'; import { catendaId } from '../../server/autorisasjon.ts';
const modell = process.argv[2]; const o = await F.lagOppsett(); const eier = o.datalag.base.pool, kp = o.datalag.kjoeretid.pool;
try {
  if (modell === 'skalar') await M.skalar(eier); if (modell === 'felt') await M.felt(eier);

  await F.opprettKjernesak(o); await F.opprettKjernesak(o, o.annetProsjekt);
  const te = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const, team: catendaId(o.prosjekt.teTeam)! };
  const n = (k: any, f?: any) => transaksjon(kp, k, async (r: any) => { if (f) await f(r); return new Tilbakerulling((await r().query('SELECT COUNT(*) n FROM koe.hendelse')).recordset[0].n); }).catch((e: any) => 'feil ' + (e.number ?? e.message));
  const ut: any = { 'TE i eget prosjekt': await n(te), 'uten kontekst': (await utenKontekst(kp).query('SELECT COUNT(*) n FROM koe.hendelse')).recordset[0].n,
    'ikke medlem': await n({ ...te, aktor: o.utenfor.id }), 'annet prosjekt': await n({ ...te, prosjekt: o.annetProsjekt.id }), 'feil side for teamet': await n({ ...te, side: 'BH' }), 'uten side': await n({ aktor: o.te.id, prosjekt: o.prosjekt.id }) };
  ut['trukket tilbake midt i transaksjonen'] = await n(te, async () => { await eier.request().query(`UPDATE koe.app_project_memberships SET active = 0 WHERE user_id = '${o.te.id}'`); });
  console.log('==', modell, JSON.stringify(ut));
} catch (e: any) { console.log('==', modell, e.message); } finally { await F.rydd(o); } process.exit(0);
