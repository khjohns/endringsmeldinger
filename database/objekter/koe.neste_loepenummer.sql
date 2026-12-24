-- Løpenumrene låses med en navngitt lås for kontrakten og koden, ikke med et område (#3359).
--
-- `koe_api.sakskode` og `koe_api.skriv_hendelse` leste det høyeste nummeret med HOLDLOCK. Uten
-- numre fra før venter den andre på slutten av området. Den tredje, som kommer etter at det
-- første nummeret er skrevet, venter på raden. Når den første er ferdig, har de hver sin lås og
-- venter på den andre sin (1205). Låsen er på samme sted som før, så låserekkefølgen er
-- uendret. `sakskode` ser også etter om saken selv fikk koden mens den ventet, ellers viste
-- brevkontrollen neste nummer i stedet for sakens. Prosedyrene er ellers ordrett som i
-- `20261215110000_sakstype_og_kodeliste.sql` og `20261223120000_journallaasen.sql`.

-- Det neste løpenummeret for koden i prosjektet. Låsen holdes til transaksjonen er ferdig, så
-- rekken ikke får hull (LV-U46). Nummeret leses i en egen setning etter låsen, så skrivingen
-- det ble ventet på, er med.
CREATE OR ALTER PROCEDURE koe.neste_loepenummer @prosjekt nvarchar(100), @kode nvarchar(3), @neste int OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @ressurs nvarchar(255) = CONCAT(N'koe.loepenummer:', @prosjekt, N':', @kode), @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas < 0
    THROW 51407, N'Fikk ikke låsen på løpenumrene', 1;
  SET @neste = 1 + ISNULL(
    (SELECT MAX(loepenummer) FROM koe.sak_kode WHERE prosjekt_id = @prosjekt AND kode = @kode), 0);
END
