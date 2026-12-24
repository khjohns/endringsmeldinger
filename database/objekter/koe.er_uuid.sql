-- Formkontrollen av kommandoen i én funksjon (#792 punkt 5), og siden i konteksten
-- lest uten avkutting i godkjenningen (#829 punkt 1).
--
-- `koe.er_uuid` er formen kvitteringen krever av kommando-ID-en, og summen er
-- `koe.er_hash` fra `20261016190000_sesjon.sql`. De tre prosedyrene som tar imot
-- kommandoen, bruker dem. Kontrollene `kvittering_kommando_id_form` og
-- `kvittering_sum` på tabellen står uendret: katalogvakten i
-- `server/tester/mellomrom.test.ts` godtar bare de faste formene der, og sier fra om
-- en av dem glir.
--
-- `lag_godkjenningspakke` og `registrer_godkjenningshandling` leste siden som
-- `nvarchar(2)`, prosjektet som `nvarchar(100)` og teamet som `nvarchar(32)`, som
-- kutter av en lengre verdi uten feil. Nå leses de som `nvarchar(4000)`, som i
-- `koe_api.skriv_hendelse`: en side som ikke er `BH`, avvises, og et for langt prosjekt
-- eller team finner ingen sak eller pakke, eller får ikke plass i kolonnen.
--
-- Prosedyrene er ellers som i `20261018200000_kvitteringslaas.sql`,
-- `20261018123000_kvittering.sql` og `20261019110000_godkjenning.sql`, med samme
-- feilkoder og rettigheter.

-- 1 når `@verdi` er en UUID i 36 tegn med små bokstaver. `DATALENGTH` fordi `=` og
-- `LEN` ser bort fra mellomrom til slutt.
CREATE OR ALTER FUNCTION koe.er_uuid (@verdi nvarchar(4000))
RETURNS bit
AS
BEGIN
  RETURN CASE
    WHEN @verdi IS NOT NULL AND TRY_CAST(@verdi AS uniqueidentifier) IS NOT NULL AND DATALENGTH(@verdi) = 72
      AND @verdi COLLATE Latin1_General_100_BIN2_UTF8 = LOWER(@verdi) THEN 1
    ELSE 0
  END;
END
