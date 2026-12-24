-- Som i `20261222130000_registrer_kontrakt.sql`, med satsene for dagmulkten.
CREATE OR ALTER PROCEDURE koe_drift.registrer_kontrakt
  @prosjekt nvarchar(4000),
  @navn nvarchar(4000),
  @beskrivelse nvarchar(max),
  @organisasjon nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @bibliotek uniqueidentifier,
  @mappe uniqueidentifier,
  @board uniqueidentifier,
  @team nvarchar(max),
  @samleprosjekt uniqueidentifier = NULL,
  @samleprosjekt_navn nvarchar(4000) = NULL,
  @samleprosjekt_nummer nvarchar(4000) = NULL,
  @samleprosjekt_prosjekttype nvarchar(4000) = NULL,
  @samleprosjekt_adresse nvarchar(4000) = NULL,
  @samleprosjekt_websak_saksnummer nvarchar(4000) = NULL,
  @byggherre nvarchar(4000) = NULL,
  @totalentreprenor nvarchar(4000) = NULL,
  @kontraktsforkortelse nvarchar(4000) = NULL,
  @kontraktsnavn nvarchar(4000) = NULL,
  @websak_saksnummer nvarchar(4000) = NULL,
  @byggherre_representant_navn nvarchar(4000) = NULL,
  @byggherre_representant_stilling nvarchar(4000) = NULL,
  @totalentreprenor_representant_navn nvarchar(4000) = NULL,
  @totalentreprenor_representant_stilling nvarchar(4000) = NULL,
  @bh_kopiliste nvarchar(max) = NULL,
  @te_kopiliste nvarchar(max) = NULL,
  @bh_opplysninger nvarchar(max) = NULL,
  @te_opplysninger nvarchar(max) = NULL,
  @kontraktssum decimal(15, 2) = NULL,
  @frister nvarchar(max) = NULL,
  @dagmulktsatser nvarchar(max) = NULL,
  @bare_kontroll bit = 0
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @frister IS NOT NULL AND ISJSON(@frister, ARRAY) <> 1
    THROW 52092, N'Fristene er ikke en JSON-liste', 1;
  IF EXISTS (SELECT 1 FROM OPENJSON(@frister) WHERE type <> 5)
    THROW 52092, N'Hver frist skal være et objekt', 1;
  DECLARE @nytt_samleprosjekt bit = IIF(COALESCE(@samleprosjekt_navn, @samleprosjekt_nummer, @samleprosjekt_prosjekttype,
                                                 @samleprosjekt_adresse, @samleprosjekt_websak_saksnummer) IS NULL, 0, 1);
  IF @samleprosjekt IS NOT NULL AND @nytt_samleprosjekt = 1
    THROW 52065, N'Kontrakten kan ikke registreres både på et prosjekt som finnes, og på et nytt', 1;

  -- Svarene fra prosedyrene samles her, så kalleren får bare svaret nederst.
  DECLARE @samleprosjektsvar TABLE (id uniqueidentifier);
  DECLARE @svar TABLE (nytt bit, organisasjon_id nvarchar(100), board nvarchar(36));
  DECLARE @fristsvar TABLE (frist_id int);

  BEGIN TRANSACTION;
  EXEC koe_drift.kontroller_catenda_prosjekt @prosjekt, @catenda_prosjekt;
  IF @nytt_samleprosjekt = 1
  BEGIN
    INSERT @samleprosjektsvar
      EXEC koe_drift.registrer_samleprosjekt @samleprosjekt_navn, @samleprosjekt_nummer, @samleprosjekt_prosjekttype,
           @samleprosjekt_adresse, @samleprosjekt_websak_saksnummer;
    SELECT @samleprosjekt = id FROM @samleprosjektsvar;
  END
  INSERT @svar
    EXEC koe_drift.registrer_prosjekt @prosjekt, @navn, @beskrivelse, @organisasjon, @catenda_prosjekt, @bibliotek,
         @mappe, @board, @team, @samleprosjekt;

  IF COALESCE(@byggherre, @totalentreprenor, @kontraktsforkortelse, @kontraktsnavn, @websak_saksnummer,
              @byggherre_representant_navn, @byggherre_representant_stilling,
              @totalentreprenor_representant_navn, @totalentreprenor_representant_stilling,
              @bh_kopiliste, @te_kopiliste, @bh_opplysninger, @te_opplysninger) IS NOT NULL
    EXEC koe_drift.sett_kontraktsparter @prosjekt, @byggherre, @totalentreprenor, @kontraktsforkortelse,
         @kontraktsnavn, @websak_saksnummer, @byggherre_representant_navn, @byggherre_representant_stilling,
         @totalentreprenor_representant_navn, @totalentreprenor_representant_stilling,
         @bh_kopiliste, @te_kopiliste, @bh_opplysninger, @te_opplysninger;
  IF @kontraktssum IS NOT NULL
    EXEC koe_drift.sett_kontraktssum @prosjekt, @kontraktssum;
  IF @dagmulktsatser IS NOT NULL
    EXEC koe_drift.sett_dagmulktsatser @prosjekt, @dagmulktsatser;

  DECLARE @plass int = 0, @antall int = (SELECT COUNT(*) FROM OPENJSON(@frister));
  WHILE @plass < @antall
  BEGIN
    DECLARE @nummer nvarchar(max), @fristnavn nvarchar(max), @dato date, @fristtype nvarchar(max),
            @dagmulktbelagt bit, @delens_verdi decimal(15, 2);
    -- En verdi som ikke kan leses, blir NULL og avvises av `sett_kontraktsfrist`.
    SELECT @nummer = f.nummer, @fristnavn = f.navn, @dato = TRY_CONVERT(date, f.dato, 23),
           @dagmulktbelagt = CASE f.dagmulktbelagt WHEN N'true' THEN 1 WHEN N'false' THEN 0 END,
           @fristtype = f.fristtype,
           -- NULL er en verdi som ikke er registrert, så en ugyldig verdi blir 0 og avvises.
           @delens_verdi = IIF(f.delens_verdi IS NULL, NULL, ISNULL(TRY_CONVERT(decimal(15, 2), f.delens_verdi), 0))
      FROM OPENJSON(@frister) e
     CROSS APPLY OPENJSON(e.value) WITH (
             nummer nvarchar(max), navn nvarchar(max), dato nvarchar(40), dagmulktbelagt nvarchar(10),
             fristtype nvarchar(max), delens_verdi nvarchar(40)) f
     WHERE CONVERT(int, e.[key]) = @plass;
    INSERT @fristsvar
      EXEC koe_drift.sett_kontraktsfrist @prosjekt, NULL, @nummer, @fristnavn, @dato, @fristtype, @dagmulktbelagt,
           @delens_verdi;
    SET @plass += 1;
  END

  IF @bare_kontroll = 1
    ROLLBACK;
  ELSE
    COMMIT;
  SELECT nytt, organisasjon_id, board FROM @svar;
END
GO

GRANT EXECUTE ON koe_drift.registrer_kontrakt TO koe_driftsrolle;
