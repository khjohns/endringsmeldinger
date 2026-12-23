type P = any;
const preds = (p: P) => p.request().query(`SELECT sp.predicate_type_desc t, sp.operation_desc o, sp.predicate_definition d, OBJECT_NAME(sp.target_object_id) tab, sp.security_predicate_id i FROM sys.security_predicates sp ORDER BY i`).then((r: any) => r.recordset);
const klipp = (d: string) => d.replace(/^\(|\)$/g, '');
export async function policy(p: P, liste: any[], hvordan: (d: string, x: any) => string) {
  let forst = true;
  for (const x of liste) {
    const def = `${x.t === 'FILTER' ? 'FILTER' : 'BLOCK'} PREDICATE ${hvordan(klipp(x.d), x)} ON koe.[${x.tab}]${x.o ? ' ' + x.o : ''}`;
    await p.request().batch(forst ? `CREATE SECURITY POLICY koe_sikkerhet.tilgang ADD ${def} WITH (STATE=ON, SCHEMABINDING=ON)` : `ALTER SECURITY POLICY koe_sikkerhet.tilgang ADD ${def}`);
    forst = false;
  }
}
export async function skalar(p: P) {
  const liste = await preds(p);
  await p.request().batch('DROP SECURITY POLICY koe_sikkerhet.tilgang');
  const navn = [...new Set(liste.map((x: any) => /\[koe_sikkerhet\]\.\[(\w+)\]/.exec(x.d)![1]))] as string[];
  for (const n of navn) {
    const par = (await p.request().query(`SELECT pa.name, t.name ty, pa.max_length l FROM sys.parameters pa JOIN sys.types t ON t.user_type_id=pa.user_type_id WHERE object_id=OBJECT_ID('koe_sikkerhet.${n}') ORDER BY parameter_id`)).recordset;
    const typ = (x: any) => x.ty === 'nvarchar' ? `nvarchar(${x.l < 0 ? 'max' : x.l / 2})` : x.ty;
    const d = par.map((x: any) => `${x.name} ${typ(x)}`).join(', '), a = par.map((x: any) => x.name).join(', ');
    await p.request().batch(`CREATE FUNCTION koe_sikkerhet.s_${n}(${d}) RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS BEGIN RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.${n}(${a})), 1, 0); END`);
    await p.request().batch(`CREATE FUNCTION koe_sikkerhet.w_${n}(${d}) RETURNS TABLE WITH SCHEMABINDING AS RETURN SELECT 1 AS tilgang WHERE koe_sikkerhet.s_${n}(${a}) = 1`);
  }
  await policy(p, liste, (d) => d.replace('[koe_sikkerhet].[', '[koe_sikkerhet].[w_'));
}
// B: predikatene leser bare raden og den kontrollerte konteksten
const C = (k: string, t = 'nvarchar(4000)') => `TRY_CAST(SESSION_CONTEXT(N'${k}') AS ${t})`;
const TX = `${C('koe_tx', 'bigint')} = CURRENT_TRANSACTION_ID()`;
const LIK = (a: string, k: string) => `${a} = ${C(k)} AND DATALENGTH(${a}) = DATALENGTH(${C(k)})`;
export async function felt(p: P) {
  const liste = await preds(p);
  await p.request().batch('DROP SECURITY POLICY koe_sikkerhet.tilgang');
  // Kontrollen, én gang per transaksjon, med dagens funksjoner som kilde.
  await p.request().batch(`CREATE PROCEDURE koe_api.aapne_tilgang AS BEGIN SET NOCOUNT ON;
    DECLARE @p nvarchar(100) = ${C('koe_prosjekt')}, @a uniqueidentifier = ${C('koe_aktor', 'uniqueidentifier')}, @akt bit, @leser bit, @kontrakt bit = 0;
    SELECT @akt = prosjekt_aktivt, @leser = viewer_override FROM koe_sikkerhet.medlemskap(@p, @a);
    IF @leser = 0 AND EXISTS (SELECT 1 FROM koe_sikkerhet.kontraktsmedlem(@p)) SET @kontrakt = 1;
    DECLARE @v nvarchar(20) = CASE WHEN @akt IS NULL THEN N'' ELSE N'M' + IIF(@akt=1,N'A',N'') + IIF(@leser=1,N'L',N'') + IIF(@kontrakt=1,N'K',N'') END;
    EXEC sp_set_session_context N'koe_tilgang', @v, @read_only = 1; END`);
  await p.request().batch('GRANT EXECUTE ON koe_api.aapne_tilgang TO koe_runtime');
  const HAR = (b: string) => `${C('koe_tilgang')} LIKE N'%${b}%'`;
  const f = (n: string, par: string, uttr: string) => p.request().batch(`CREATE FUNCTION koe_sikkerhet.f_${n}(${par}) RETURNS TABLE WITH SCHEMABINDING AS RETURN SELECT 1 AS tilgang WHERE ${uttr}`);
  const pr = '@prosjekt_id nvarchar(100)', PR = `(${LIK('@prosjekt_id', 'koe_prosjekt')} AND ${TX})`;
  const K = `(${PR} AND ${HAR('K')})`, M = `(${PR} AND (${HAR('K')} OR ${HAR('L')}))`, A = HAR('A'), J = `USER_NAME() = N'koe_jobbkjoerer'`;
  const G = (sak: string) => `(${PR} AND ${LIK(sak, 'koe_godkjennersak')})`;
  const TEAM = (t: string) => `(${K} AND ${LIK(t, 'koe_team')})`;
  const SKR = (kreves: string) => `(${K} AND @aktor_id = ${C('koe_aktor', 'uniqueidentifier')} AND ${LIK('@aktor_rolle', 'koe_side')} AND (${LIK('@aktor_team_id', 'koe_team')} OR (@aktor_team_id IS NULL AND SESSION_CONTEXT(N'koe_team') IS NULL AND ${kreves})))`;
  const sk = `${pr}, @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2), @aktor_team_id nvarchar(32)`;
  const D: Record<string, [string, string]> = {
    jobbkjoerer: [pr, `${J} AND @prosjekt_id IS NOT NULL`],
    egen_brevlesing: [`${pr}, @aktor_id uniqueidentifier`, `${M} AND @aktor_id = ${C('koe_aktor', 'uniqueidentifier')}`],
    leveringskvittering_synlig: [`${pr}, @leveringsoppdrag_id uniqueidentifier`, `${J} OR ${M} OR (${PR} AND @leveringsoppdrag_id IS NOT NULL AND SESSION_CONTEXT(N'koe_godkjennersak') IS NOT NULL)`],
    handling_skriver: [`${pr}, @pakke_id uniqueidentifier, @steg tinyint, @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2), @aktor_team_id nvarchar(32)`, `${SKR('1=0')} AND ${A}`],
    handling_synlig_eller_oppslag: [`${pr}, @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier, @aktor_id uniqueidentifier`, `${TEAM('@aktor_team_id')} OR USER_NAME() = N'koe_godkjenneroppslag'`],
    pakke_synlig_eller_oppslag: [`${pr}, @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier`, `${TEAM('@aktor_team_id')} OR USER_NAME() = N'koe_godkjenneroppslag'`],
    skriver: [`${sk}, @team_kreves bit`, `${SKR('@team_kreves = 0')} AND ${A}`],
    skriver_ogsaa_inaktiv: [`${sk}, @team_kreves bit`, SKR('@team_kreves = 0')],
    teamet_i_aktivt_prosjekt: [`${pr}, @aktor_team_id nvarchar(32)`, `${TEAM('@aktor_team_id')} AND ${A}`],
    hendelse_skriver: [`${sk}, @event_type nvarchar(100), @data nvarchar(max)`, `${SKR('1=1')} AND (${A} OR EXISTS (SELECT 1 FROM koe_sikkerhet.innlegg(@event_type, @data)))`],
    sak_synlig: [`${pr}, @sak_id nvarchar(36)`, `${M} OR ${G('@sak_id')}`],
    sak_synlig_eller_grenseoppslag: [`${pr}, @sak_id nvarchar(36)`, `${M} OR ${G('@sak_id')} OR (${PR} AND USER_NAME() = N'koe_grenseoppslag' AND ${HAR('M')})`],
    oppdrag_synlig: [`${pr}, @sak_id nvarchar(36)`, `${J} OR ${M} OR ${G('@sak_id')}`],
    jobbkjoerer_eller_kontraktsmedlem: [pr, `${J} OR ${K}`],
    jobbkjoerer_eller_medlem: [pr, `${J} OR ${M}`],
    kontraktsmedlem: [pr, K], medlem: [pr, M], aktivt_kontraktsmedlem: [pr, `${K} AND ${A}`],
    medlem_grenseoppslag_eller_innboksoppslag: [pr, `${M} OR (${PR} AND USER_NAME() = N'koe_grenseoppslag' AND ${HAR('M')}) OR USER_NAME() = N'koe_innboksoppslag'`],
    notat_synlig: [`${pr}, @aktor_team_id nvarchar(32)`, TEAM('@aktor_team_id')],
    oppretter: [`${pr}, @created_by uniqueidentifier`, `${K} AND ${A} AND @created_by = ${C('koe_aktor', 'uniqueidentifier')}`],
    vedlegg_synlig_for_godkjenner: [`${pr}, @lastet_opp_team nvarchar(32), @bundet_av_event_id nvarchar(36), @sak_id nvarchar(36)`, `${TEAM('@lastet_opp_team')} OR (@bundet_av_event_id IS NOT NULL AND (${K} OR ${J} OR ${G('@sak_id')}))`],
  };
  for (const [n, [par, u]] of Object.entries(D)) await f(n, par, u);
  await policy(p, liste, (d) => d.replace('[koe_sikkerhet].[', '[koe_sikkerhet].[f_'));
}
