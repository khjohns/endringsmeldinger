-- NULL lar opplysningen stå, og en tom tekst fjerner den, som i `koe_drift.sett_kontraktsparter`.
CREATE OR ALTER PROCEDURE koe_drift.rett_samleprosjekt
  @samleprosjekt uniqueidentifier,
  @navn nvarchar(4000) = NULL,
  @nummer nvarchar(4000) = NULL,
  @prosjekttype nvarchar(4000) = NULL,
  @adresse nvarchar(4000) = NULL,
  @websak_saksnummer nvarchar(4000) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF DATALENGTH(@navn) = 0
    THROW 52065, N'Prosjektet må ha et navn', 1;
  EXEC koe_drift.kontroller_prosjektopplysninger @nummer, @navn, @prosjekttype, @adresse, @websak_saksnummer;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.samleprosjekt WITH (UPDLOCK, HOLDLOCK) WHERE id = @samleprosjekt)
    THROW 52088, N'Prosjektet finnes ikke', 1;
  IF EXISTS (SELECT 1 FROM koe.samleprosjekt
              WHERE id = @samleprosjekt
                AND ((@nummer IS NOT NULL AND oekonomi_nummer IS NOT NULL)
                  OR (@navn IS NOT NULL AND oekonomi_navn IS NOT NULL)
                  OR (@prosjekttype IS NOT NULL AND oekonomi_prosjekttype IS NOT NULL)))
    THROW 52089, N'Opplysningen er hentet fra økonomisystemet og rettes der', 1;
  EXEC koe_drift.kontroller_prosjektnummer @samleprosjekt, @nummer;
  UPDATE koe.samleprosjekt
     SET registrert_navn = ISNULL(@navn, registrert_navn),
         registrert_nummer = NULLIF(ISNULL(@nummer, registrert_nummer), N''),
         registrert_prosjekttype = NULLIF(ISNULL(@prosjekttype, registrert_prosjekttype), N''),
         adresse = NULLIF(ISNULL(@adresse, adresse), N''),
         websak_saksnummer = NULLIF(ISNULL(@websak_saksnummer, websak_saksnummer), N'')
   WHERE id = @samleprosjekt;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_drift.rett_samleprosjekt TO koe_driftsrolle;
