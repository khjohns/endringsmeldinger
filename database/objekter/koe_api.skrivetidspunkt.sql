-- Kommandoene prøver formen på argumentene før de skriver (#605, #607, #596).
-- Migrasjonen definerer prosedyrene fra `20261016120000_kommandoer.sql` med
-- samme navn og rettigheter. I `skriv_hendelse` er `@sak_id`, `@event_id`,
-- `@event_type`, `@dokumentnoekkel` og `@oppdrag_sha256` nvarchar(4000), og i
-- `opprett_sak` leses sakstypen inn i en nvarchar(4000), så en for lang verdi
-- ikke kortes stille til kolonnens lengde før kontrollen (#605). En verdi over
-- 4000 tegn kortes til 4000 og er da for lang for hver av kolonnene, så den
-- avvises.
--
-- Formene er skrankene på tabellene (`20261016100000_journal.sql` og
-- `20261016130000_mellomrom.sql`). Prosedyrene prøver dem selv, så et argument i
-- feil form gir 51422 med en melding som sier hva som hindrer, og ikke 547 fra en
-- skranke (#607). Saks-ID-en prøves mot `sak_metadata_sak_id_form`, og en annen
-- form gir 51403 som en ukjent sak: SQL Server ser bort fra mellomrom til slutt
-- når to tekster sammenliknes, så oppslaget alene ville funnet saken.
--
-- Feilkodene:
-- 51000 kommandoen kan ikke kjøres i denne økta: utenfor transaksjonen, uten
-- kontekst bundet til den, eller når `sys.dm_exec_sessions` ikke viser økta, så
-- tidspunktet ikke kan bindes til den (#596). Det siste er et avvik i miljøet,
-- ikke i argumentene. 51403 ukjent sak (likt for ingen tilgang, ukjent sak, sak i
-- et annet prosjekt og en saks-ID i en annen form). 51409 versjonskonflikt, med
-- meldingen `Versjonskonflikt: journalen har versjon N`, der N er journalens
-- versjon; `server/kommandoer.ts` leser N ut av meldingen, så formen er en
-- kontrakt. 51422 ugyldig argument.

CREATE OR ALTER PROCEDURE koe_api.skrivetidspunkt @tidspunkt datetime2(3) OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Tidspunktet hentes bare i en transaksjon med konteksten satt', 1;
  DECLARE @innlogget datetime2(3) = (SELECT CAST(login_time AS datetime2(3)) FROM sys.dm_exec_sessions WHERE session_id = @@SPID);
  IF @innlogget IS NULL
    THROW 51000, N'sys.dm_exec_sessions viser ikke økta, så tidspunktet kan ikke bindes til den', 1;
  SET @tidspunkt = DATETRUNC(millisecond, SYSUTCDATETIME());
  DELETE koe.skrivetidspunkt WHERE oekt = @@SPID;
  INSERT koe.skrivetidspunkt (oekt, transaksjon, innlogget, tidspunkt)
  VALUES (@@SPID, CURRENT_TRANSACTION_ID(), @innlogget, @tidspunkt);
END
GO

GRANT EXECUTE ON koe_api.skrivetidspunkt TO koe_runtime;
