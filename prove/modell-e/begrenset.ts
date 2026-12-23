// Begrenset prosessor: modell, kjerner, driverens grense (ms), sending|levering
import * as F from './felles.ts'; import * as M from './modeller.ts'; import { execSync } from 'node:child_process';
const [modell, kj, grense, hva] = process.argv.slice(2); const cpus = (n: string) => execSync(`docker update --cpus=${n} ${process.env.KONT}`, { stdio: 'ignore' });
cpus('4'); const o = await F.lagOppsett(); const srv = await F.startServer(o); const eier = o.datalag.base.pool; const kp: any = o.datalag.kjoeretid.pool;
const s1 = (t: number) => ((Date.now() - t) / 1000).toFixed(1);
try {
  if (modell === 'skalar') await M.skalar(eier); if (modell === 'felt') await M.felt(eier);
  const s = await F.opprettKjernesak(o), v = await F.opprettKjernesak(o); const k = await F.medLaastTekst(o, s, F.PAABEROPELSE);
  kp.config.requestTimeout = +grense; kp.config.options.requestTimeout = +grense; for (const x of kp.pool.free) x.resource.config.options.requestTimeout = +grense;
  const linje: string[] = [];
  if (hva === 'levering') {
    await F.sendMedTekst(srv.url, o, s, { versjon: 1, kommando: k }); const avh = F.jobbavh(o); await F.kjoerEnJobb(avh); await F.kjoerEnJobb(avh);
    const mal = (p: any) => new Proxy(p, { get: (m, n) => { if (n !== 'request') { const x = Reflect.get(m, n, m); return typeof x === 'function' ? x.bind(m) : x; } return () => { const r = m.request(); const e = r.execute.bind(r); r.execute = async (pr: string) => { const t = Date.now(); try { return await e(pr); } finally { linje.push(`${pr.replace('koe_api.', '')} ${s1(t)}`); } }; return r; }; } });
    avh.datalag = mal(kp); await F.toem(eier); cpus(kj); const t = Date.now(); await F.kjoerEnJobb(avh); linje.push(`SUM kald ${s1(t)} s`);
    cpus('4'); await F.sendMedTekst(srv.url, o, v, { versjon: 1, kommando: await F.medLaastTekst(o, v, F.PAABEROPELSE) }); cpus(kj); const t2 = Date.now(); let n = 0; while (n < 3 && await F.kjoerEnJobb(avh)) n++; linje.push(`SUM varm ${s1(t2)} s`);
  } else { await F.toem(eier); cpus(kj); const id = crypto.randomUUID();
    if (modell === 'varm') { const t = Date.now(); const { utenKontekst } = await import('../../server/datalag.ts'); const { koble } = F as any; void utenKontekst; const vp = kp; vp.config.options.requestTimeout = 120000; for (const x of vp.pool.free) x.resource.config.options.requestTimeout = 120000;
      for (const n of ['les_sesjon','prosjektkobling','prosjektmedlemskap','medlemsliste_alder','kontraktsteam','saker_i_prosjektet','kvittering','sakskode','laas_journalen','leveringsmaal','kontraktsparter','kontraktsfrister','skrivetidspunkt','skriv_hendelse','stansede_leveringer','leverte_vedlegg']) { const par = (await eier.request().query(`SELECT name FROM sys.parameters WHERE object_id=OBJECT_ID('koe_api.${n}') AND name<>''`)).recordset; await kp.request().batch(`BEGIN TRAN; EXEC koe_api.${n} ${par.map((p: any) => p.name + '=NULL').join(', ')}; ROLLBACK`).catch(() => {}); }
      linje.push(`oppvarmingen tok ${s1(t)} s`); vp.config.options.requestTimeout = +grense; for (const x of vp.pool.free) x.resource.config.options.requestTimeout = +grense; }
    const lagretNaa = async () => (await (await import('../../server/datalag.ts')).transaksjon(eier, { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' } as any, async (f: any) => (await f().query("SELECT COUNT(*) n FROM koe.hendelse WHERE event_type='dokument_registrert'")).recordset[0].n)).toString();
    for (let i = 1; i <= 3; i++) { const t = Date.now(); const r = await F.sendMedTekst(srv.url, o, s, { versjon: 1, kommando: k, kommandoId: id }); linje.push(`forsøk ${i}: ${s1(t)} s → ${r.status} ${r.kropp.error ?? ''}, brev i journalen ${await (async () => { cpus('4'); const n = await lagretNaa(); cpus(kj); return n; })()}`); if (r.status < 300) break; } }
  console.log(`== ${modell} ${kj} kjerner, grense ${grense} ms, ${hva}: ${linje.join(' | ')}`);
} finally { cpus('4'); await srv.stopp(); await F.rydd(o); } process.exit(0);
