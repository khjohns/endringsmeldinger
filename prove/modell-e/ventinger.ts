import * as F from './felles.ts';
import { execSync } from 'node:child_process';
const cpus = (n: string) => execSync(`docker update --cpus=${n} ${process.env.KONT}`, { stdio: 'ignore' });
const kj = process.argv[2] ?? '0.1';
cpus('4');
const o = await F.lagOppsett(); const eier = o.datalag.base.pool; const kp: any = o.datalag.kjoeretid.pool; const srv = await F.startServer(o);
try {
  const s = await F.opprettKjernesak(o); const k = await F.medLaastTekst(o, s, F.PAABEROPELSE);
  kp.config.requestTimeout = 15000; kp.config.options.requestTimeout = 15000; for (const x of kp.pool.free) x.resource.config.options.requestTimeout = 15000;
  await eier.request().query('SELECT 1 a');
  cpus(kj); 
  let t = Date.now(); const c0 = await F.cpu(eier); await eier.request().query("DECLARE @i int=0, @s datetime2=SYSUTCDATETIME(); WHILE DATEDIFF(ms,@s,SYSUTCDATETIME())<3000 SET @i+=1; SELECT @i i"); const c1 = await F.cpu(eier);
  console.log(`kalibrering: ${c1 - c0} ms prosessortid på ${Date.now() - t} ms`);
  await F.toem(eier);
  const t0 = Date.now(); let ferdig = false; let sist = '';
  const pr = (async () => { while (!ferdig) { try {
    const r = (await eier.request().query(`SELECT r.status, r.wait_type, r.wait_time w, r.blocking_session_id b, r.cpu_time c, r.command, OBJECT_NAME(t.objectid,t.dbid) obj, SUBSTRING(t.text, r.statement_start_offset/2+1, 60) st FROM sys.dm_exec_requests r CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t WHERE r.session_id<>@@SPID AND r.database_id=DB_ID()`)).recordset;
    for (const x of r) { const l = `${x.obj} ${x.status} ${x.wait_type} blokkert av ${x.b} cpu ${x.c}: ${String(x.st).replace(/\s+/g,' ')}`; if (l !== sist) console.log(((Date.now()-t0)/1000).toFixed(1), l); sist = l; }
  } catch (e: any) { console.log('sonde', e.message); } await new Promise(r => setTimeout(r, 700)); } })();
  if (process.argv[3]==='jobb') { try { await F.kjoerEnJobb(F.jobbavh(o)); console.log('jobb ferdig'); } catch (e: any) { console.log('jobb', e.code); } }
  const id = crypto.randomUUID();
  for (let i = 1; i <= 3; i++) { const f = Date.now(); const r = await F.sendMedTekst(srv.url, o, s, { versjon: 1, kommando: k, kommandoId: id }); console.log(`sending ${i}: ${((Date.now()-f)/1000).toFixed(1)} s → ${r.status} ${r.kropp.error ?? ''}`); if (r.status < 300) break; }
  ferdig = true; await pr;
} finally { cpus('4'); await srv.stopp(); await F.rydd(o); }
process.exit(0);
