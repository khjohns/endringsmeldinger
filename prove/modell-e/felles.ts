import { lagOppsett, opprettKjernesak, medLaastTekst, sendMedTekst, kall, startServer, rydd, PAABEROPELSE } from '../../server/tester/testbase.ts';
import { koble } from '../../server/tester/sqlserver.ts';
export { lagOppsett, opprettKjernesak, medLaastTekst, sendMedTekst, kall, startServer, rydd, PAABEROPELSE, koble };
export const PLANER = `
SELECT OBJECT_SCHEMA_NAME(t.objectid, t.dbid)+'.'+OBJECT_NAME(t.objectid, t.dbid) AS obj,
  LEFT(REPLACE(REPLACE(t.text, CHAR(10),' '),'  ',''),90) AS tekst, qp.query_plan AS plan_tekst,
  cp.size_in_bytes/1024 AS kb,
  (SELECT SUM(total_worker_time)/1000 FROM sys.dm_exec_query_stats s WHERE s.plan_handle=cp.plan_handle) AS arbeid_ms
FROM sys.dm_exec_cached_plans cp CROSS APPLY sys.dm_exec_sql_text(cp.plan_handle) t CROSS APPLY sys.dm_exec_text_query_plan(cp.plan_handle,0,-1) qp
WHERE t.dbid = DB_ID() AND t.text NOT LIKE '%dm_exec%' AND t.text NOT LIKE '%dm_os%'`;
export async function toem(pool: any) { await pool.request().batch('DBCC FREEPROCCACHE WITH NO_INFOMSGS; DBCC FREESYSTEMCACHE(\'ALL\') WITH NO_INFOMSGS;'); }
export async function planer(pool: any, vis = 12) {
  const r = (await pool.request().query(PLANER)).recordset;
  for (const x of r) { const m = [...String(x.plan_tekst ?? '').matchAll(/CompileCPU="(\d+)"/g)]; x.cpu = m.reduce((s: number, y: any) => s + Number(y[1]), 0); x.setninger = m.length; x.arbeid_ms = Number(x.arbeid_ms ?? 0); }
  r.sort((a: any, b: any) => (b.cpu ?? 0) - (a.cpu ?? 0));
  const sum = (k: string) => r.reduce((s: number, x: any) => s + (x[k] ?? 0), 0);
  console.log(`  planer ${r.length}, setninger ${sum('setninger')}, kompilering cpu ${sum('cpu')} ms, kjøring ${sum('arbeid_ms')} ms, ${sum('kb')} kB`);
  for (const x of r.slice(0, vis)) console.log(`   ${String(x.cpu).padStart(6)} ms ${String(x.setninger).padStart(3)} setn ${String(x.kb).padStart(6)} kB  ${x.obj ?? x.tekst}`);
}
export async function cpu(pool: any) { return Number((await pool.request().query('SELECT process_kernel_time_ms+process_user_time_ms AS c FROM sys.dm_os_sys_info')).recordset[0].c); }
export async function maal(pool: any, navn: string, f: () => Promise<any>) {
  const c0 = await cpu(pool), t0 = performance.now();
  let u: any; try { u = await f(); } catch (e: any) { u = { status: 'FEIL ' + e.message }; }
  const t = performance.now() - t0, c = (await cpu(pool)) - c0;
  console.log(`${navn}: ${t.toFixed(0)} ms, serverens prosessortid ${c} ms, svar ${u?.status ?? ''} ${u?.kropp?.error ?? ''}`);
  return u;
}

import { randomUUID } from 'node:crypto';
import { kjoerEnJobb } from '../../server/jobber.ts';
export function jobbavh(o: any): any {
  const bib = new Map<string, string>(), id = () => randomUUID().replaceAll('-', '');
  const dok: any = new Proxy({}, { get: (_m, n: string) => async (...a: any[]) => {
    if (n.startsWith('finn')) return null;
    if (n === 'opprettMappe') return randomUUID(); if (n === 'dokumentreferanser') return [];
    return id(); } });
  return { datalag: o.datalag.kjoeretid.pool, catenda: { opprettTopic: async () => ({ guid: randomUUID(), nummer: null }) }, dokumenter: dok, saksadresse: (p: string, s: string) => `https://x.invalid/${p}/${s}` };
}
export { kjoerEnJobb };
