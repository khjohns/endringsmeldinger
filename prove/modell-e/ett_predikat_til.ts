// Den samlede kompileringen av prosedyrene og marginen med ett oppslag til i predikatet for saken
import * as F from './felles.ts'; import * as M from './modeller.ts'; import { transaksjon, Tilbakerulling } from '../../server/datalag.ts';
const [modell, ekstra] = process.argv.slice(2); const o = await F.lagOppsett(); const srv = await F.startServer(o); const eier = o.datalag.base.pool, kp = o.datalag.kjoeretid.pool;
try {
  if (ekstra) { // én gren til i medlem(), som i godkjenner-grenen: samme form som predikatene som kom med GFK-U9
    const liste = (await eier.request().query(`SELECT sp.predicate_type_desc t, sp.operation_desc o, sp.predicate_definition d, OBJECT_NAME(sp.target_object_id) tab, sp.security_predicate_id i FROM sys.security_predicates sp ORDER BY i`)).recordset;
    await eier.request().batch('DROP SECURITY POLICY koe_sikkerhet.tilgang');
    await eier.request().batch(`CREATE FUNCTION koe_sikkerhet.ny_gren(@prosjekt_id nvarchar(100)) RETURNS TABLE WITH SCHEMABINDING AS RETURN SELECT 1 AS tilgang FROM koe_sikkerhet.medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m WHERE m.project_id = @prosjekt_id AND USER_NAME() = N'finnes_ikke'`);
    const def = (await eier.request().query("SELECT OBJECT_DEFINITION(OBJECT_ID('koe_sikkerhet.sak_synlig')) d")).recordset[0].d as string;
    await eier.request().batch(def.replace('CREATE FUNCTION koe_sikkerhet.sak_synlig(', 'CREATE FUNCTION koe_sikkerhet.sak_synlig_ny(').replace(/;\s*$/, '') + '\nUNION ALL SELECT tilgang FROM koe_sikkerhet.ny_gren(@prosjekt_id);');
    await M.policy(eier, liste, (d) => d.replace('[sak_synlig](', '[sak_synlig_ny]('));
  }
  if (modell === 'skalar') await M.skalar(eier); if (modell === 'felt') await M.felt(eier);
  const s = await F.opprettKjernesak(o); const k = await F.medLaastTekst(o, s, F.PAABEROPELSE);
  const bare = async (n: string, u: string) => { let sum = 0; for (let i = 0; i < 2; i++) { await F.toem(eier); await eier.request().query('SELECT 1 a'); const c0 = await F.cpu(eier); await transaksjon(kp, { aktor: crypto.randomUUID(), prosjekt: 'x' }, async (f: any) => { try { await f().batch(u); } catch {} return new Tilbakerulling(null); }); sum += (await F.cpu(eier)) - c0; } return `${n} ${Math.round(sum / 2)}`; };
  const a = ['sak_id', 'forventet_versjon', 'event_id', 'event_type', 'tidsstempel', 'format', 'projeksjonsversjon', 'regelversjon', 'data', 'kommando_id', 'kommando_sha256'].map((x) => `@${x}=NULL`).join(',');
  const ut = [await bare('skriv_hendelse', `EXEC koe_api.skriv_hendelse ${a}`), await bare('hent_jobb', 'EXEC koe_api.hent_jobb @leasetid_sekunder=NULL')];
  let sum = 0; for (let i = 0; i < 1; i++) { await F.toem(eier); const c0 = await F.cpu(eier); const r = await F.sendMedTekst(srv.url, o, s, { versjon: 1, kommando: k }); sum = (await F.cpu(eier)) - c0; ut.push(`hele første sending ${sum} (${r.status})`); }
  console.log(`== ${modell}${ekstra ? ' + én gren til i sak_synlig' : ''}: ${ut.join(' | ')} (ms prosessortid)`);
} catch (e: any) { console.log('==', modell, ekstra, 'FEIL', e.message); } finally { await srv.stopp(); await F.rydd(o); } process.exit(0);
