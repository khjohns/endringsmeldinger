// Oppdelt per setning, også planene som er for store for XML
import * as F from './felles.ts';
const Q = `SELECT ISNULL(OBJECT_SCHEMA_NAME(t.objectid,t.dbid)+'.'+OBJECT_NAME(t.objectid,t.dbid),'(spørring)') obj,
 REPLACE(SUBSTRING(t.text,s.statement_start_offset/2+1,(CASE s.statement_end_offset WHEN -1 THEN 4000 ELSE (s.statement_end_offset-s.statement_start_offset)/2+1 END)),CHAR(10),' ') st,
 q.query_plan p, s.total_worker_time/1000 ms, s.plan_generation_num gen, s.execution_count n
 FROM sys.dm_exec_query_stats s CROSS APPLY sys.dm_exec_sql_text(s.plan_handle) t CROSS APPLY sys.dm_exec_text_query_plan(s.plan_handle,s.statement_start_offset,s.statement_end_offset) q
 WHERE t.dbid=DB_ID() AND t.text NOT LIKE '%dm_exec_query_stats%' AND t.text NOT LIKE '%dm_os_sys_info%'`;
const o = await F.lagOppsett(); const srv = await F.startServer(o); const eier = o.datalag.base.pool;
async function vis(antall = 14) {
  const r = (await eier.request().query(Q)).recordset;
  for (const x of r) { x.cpu = Number(/CompileCPU="(\d+)"/.exec(x.p ?? '')?.[1] ?? 0); x.ops = (String(x.p).match(/<RelOp /g) ?? []).length; }
  r.sort((a: any, b: any) => b.cpu - a.cpu);
  console.log('  sum kompilering', r.reduce((s: number, x: any) => s + x.cpu, 0), 'ms i', r.length, 'setninger, kjøring', r.reduce((s: number, x: any) => s + Number(x.ms), 0));
  for (const x of r.slice(0, antall)) console.log(`  ${String(x.cpu).padStart(5)} ms ${String(x.ops).padStart(5)} operatorer ×${x.n} g${x.gen} ${x.obj}: ${String(x.st).replace(/\s+/g, ' ').slice(0, 80)}`);
}
try {
  const s = await F.opprettKjernesak(o); const k = await F.medLaastTekst(o, s, F.PAABEROPELSE);
  await F.toem(eier); await F.maal(eier, 'sending', () => F.sendMedTekst(srv.url, o, s, { versjon: 1, kommando: k })); await vis(20);
  await F.toem(eier); const avh = F.jobbavh(o);
  await F.maal(eier, 'hent topic', () => F.kjoerEnJobb(avh)); await vis(6);
  await F.maal(eier, 'levering', () => F.kjoerEnJobb(avh)); await vis(14);
} finally { await srv.stopp(); await F.rydd(o); }
process.exit(0);
