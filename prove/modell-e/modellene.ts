import * as F from './felles.ts'; import * as M from './modeller.ts';
const [modell, cpu] = process.argv.slice(2);
const o = await F.lagOppsett(); const srv = await F.startServer(o); const eier = o.datalag.base.pool;
const c = async (f: () => Promise<any>) => { const c0 = await F.cpu(eier), t = performance.now(); let u: any; try { u = await f(); } catch (e: any) { u = { status: e.message }; } return { u, t: Math.round(performance.now() - t), c: (await F.cpu(eier)) - c0 }; };
try {
  if (modell === 'av') await eier.request().batch('ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = OFF)');
  if (modell === 'skalar') await M.skalar(eier);
  if (modell === 'felt') await M.felt(eier);
  const saker: string[] = []; for (let i = 0; i < 60; i++) saker.push(await F.opprettKjernesak(o));
  const send = (s: string, k: any) => F.sendMedTekst(srv.url, o, s, { versjon: 1, kommando: k });
  const hent = (sti: string) => () => F.kall(srv.url, sti, { bruker: o.te, prosjektId: o.prosjekt.id });
  const ut: string[] = []; const L = (n: string, r: any) => ut.push(`${n.padEnd(26)} cpu ${String(r.c).padStart(5)} ms  tid ${String(r.t).padStart(5)} ms  ${r.u?.status ?? ''} ${r.u?.kropp?.error ?? ''}`);
  await eier.request().batch('EXEC sp_updatestats').catch(() => {});
  for (let runde = 0; runde < 2; runde++) {
    const k = await F.medLaastTekst(o, saker[runde], F.PAABEROPELSE); await F.toem(eier); L(`sending kald ${runde + 1}`, await c(() => send(saker[runde], k)));
  }
  let sum = 0; for (let i = 2; i < 8; i++) { const k = await F.medLaastTekst(o, saker[i], F.PAABEROPELSE); const r = await c(() => send(saker[i], k)); if (i > 2) sum += r.c; } ut.push(`sending varm, snitt av 5    cpu ${(sum / 5).toFixed(0)} ms`);
  await F.toem(eier); L('sakslisten kald (60 saker)', await c(hent(`/api/projects/${o.prosjekt.id}/saker`)));
  let r = await c(async () => { for (let i = 0; i < 10; i++) await hent(`/api/projects/${o.prosjekt.id}/saker`)(); }); ut.push(`sakslisten varm, per gang   cpu ${(r.c / 10).toFixed(0)} ms`);
  await F.toem(eier); L('en sak kald', await c(hent(`/api/kjerne/saker/${saker[0]}`)));
  r = await c(async () => { for (let i = 0; i < 10; i++) await hent(`/api/kjerne/saker/${saker[0]}`)(); }); ut.push(`en sak varm, per gang       cpu ${(r.c / 10).toFixed(0)} ms`);
  const avh = F.jobbavh(o); await F.toem(eier); L('én jobb kald (topic)', await c(() => F.kjoerEnJobb(avh)));
  console.log(`\n== ${modell}\n${ut.join('\n')}`);
} finally { await srv.stopp(); await F.rydd(o); }
process.exit(0);
