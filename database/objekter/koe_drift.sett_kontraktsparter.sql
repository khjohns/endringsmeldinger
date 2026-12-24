-- Som i `20261214100000_partsopplysninger.sql`, med `@lest`, som er JSON med feltene fra
-- `koe_drift.kontraktsparter`, og bekreftelsen av at det er samme totalentreprenør (DL-U19).
CREATE OR ALTER PROCEDURE koe_drift.sett_kontraktsparter
  @prosjekt nvarchar(4000),
  @byggherre nvarchar(4000),
  @totalentreprenor nvarchar(4000),
  @kontraktsforkortelse nvarchar(4000),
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
  @lest nvarchar(max) = NULL,
  @samme_totalentreprenor bit = 0
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  IF DATALENGTH(@byggherre) > 800 OR koe.navn_paa_en_linje(@byggherre) = 0
    THROW 52065, N'Byggherrens navn er tomt, for langt, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF DATALENGTH(@totalentreprenor) > 800 OR koe.navn_paa_en_linje(@totalentreprenor) = 0
    THROW 52065, N'Totalentreprenørens navn er tomt, for langt, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF @kontraktsforkortelse IS NULL OR DATALENGTH(@kontraktsforkortelse) = 0 OR DATALENGTH(@kontraktsforkortelse) > 40
     OR @kontraktsforkortelse COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^A-Z0-9]%'
    THROW 52074, N'Kontraktsforkortelsen er tom, over 20 tegn eller har andre tegn enn A–Z og 0–9', 1;

  IF EXISTS (
    SELECT 1
      FROM (VALUES
        (@kontraktsnavn),
        (@websak_saksnummer),
        (@byggherre_representant_navn),
        (@byggherre_representant_stilling),
        (@totalentreprenor_representant_navn),
        (@totalentreprenor_representant_stilling)
      ) felt(verdi)
     WHERE DATALENGTH(verdi) > 0
       AND (DATALENGTH(verdi) > 800 OR koe.navn_paa_en_linje(verdi) = 0)
  )
    THROW 52065, N'En opplysning til brevhodet er for lang, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;

  IF (@bh_kopiliste IS NOT NULL AND ISJSON(@bh_kopiliste, ARRAY) <> 1)
     OR (@te_kopiliste IS NOT NULL AND ISJSON(@te_kopiliste, ARRAY) <> 1)
    THROW 52065, N'Kopilisten skal være en JSON-liste med navn og organisasjon', 1;
  DECLARE @kopi TABLE (side nvarchar(2), plass int, navn nvarchar(max), organisasjon nvarchar(max));
  IF EXISTS (
    SELECT 1 FROM (VALUES (@bh_kopiliste), (@te_kopiliste)) l(liste)
    CROSS APPLY OPENJSON(l.liste) r WHERE r.type <> 5
  )
    THROW 52065, N'Hver kopimottaker skal være et objekt med navn og organisasjon', 1;
  IF EXISTS (
    SELECT 1 FROM (VALUES (@bh_kopiliste), (@te_kopiliste)) l(liste)
    CROSS APPLY OPENJSON(l.liste) r
    CROSS APPLY (
      SELECT COUNT(*) AS antall,
             COUNT(CASE WHEN f.[key] = N'navn' AND f.type = 1 THEN 1 END) AS navn,
             COUNT(CASE WHEN f.[key] = N'organisasjon' AND f.type = 1 THEN 1 END) AS organisasjon
        FROM OPENJSON(r.value) f
    ) k
    WHERE k.antall <> 2 OR k.navn <> 1 OR k.organisasjon <> 1
  )
    THROW 52065, N'Hver kopimottaker skal ha navn og organisasjon som tekst', 1;
  INSERT @kopi
    SELECT l.side, CONVERT(int, r.[key]) + 1, k.navn, k.organisasjon
      FROM (VALUES (N'BH', @bh_kopiliste), (N'TE', @te_kopiliste)) l(side, liste)
      CROSS APPLY OPENJSON(l.liste) r
      CROSS APPLY OPENJSON(r.value) WITH (navn nvarchar(max), organisasjon nvarchar(max)) k;
  IF EXISTS (
    SELECT 1 FROM @kopi WHERE DATALENGTH(navn) > 800 OR koe.navn_paa_en_linje(navn) = 0
       OR DATALENGTH(organisasjon) > 800 OR koe.navn_paa_en_linje(organisasjon) = 0
  )
    THROW 52065, N'Hver kopimottaker skal ha navn og organisasjon på én linje, med høyst 400 tegn hver', 1;


  IF (@bh_opplysninger IS NOT NULL AND ISJSON(@bh_opplysninger, OBJECT) <> 1)
     OR (@te_opplysninger IS NOT NULL AND ISJSON(@te_opplysninger, OBJECT) <> 1)
    THROW 52085, N'Opplysningene om parten skal være et JSON-objekt', 1;
  IF EXISTS (
    SELECT 1 FROM (VALUES (@bh_opplysninger), (@te_opplysninger)) l(o)
    CROSS APPLY OPENJSON(l.o) r
     WHERE NOT (r.type = 1 AND r.[key] IN (N'organisasjonsnummer', N'organisasjonsform', N'epost', N'telefon'))
       AND NOT (r.type = 5 AND r.[key] IN (N'forretningsadresse', N'postadresse'))
  )
    THROW 52085, N'Opplysningene om parten har et ukjent felt, eller et felt som ikke er tekst', 1;
  IF EXISTS (
    SELECT 1 FROM (VALUES (@bh_opplysninger), (@te_opplysninger)) l(o)
    CROSS APPLY OPENJSON(l.o) r CROSS APPLY OPENJSON(r.value) a
     WHERE r.type = 5 AND NOT (a.type = 1 AND a.[key] IN (N'adresse', N'postnummer', N'poststed'))
  )
    THROW 52085, N'En adresse har bare adresse, postnummer og poststed som tekst', 1;
  DECLARE @parter TABLE (side nvarchar(2), felt nvarchar(100), verdi nvarchar(max));
  INSERT @parter
    SELECT l.side, f.felt, f.verdi
      FROM (VALUES (N'BH', @bh_opplysninger), (N'TE', @te_opplysninger)) l(side, o)
      CROSS APPLY koe.partsopplysningene(l.o) f
     WHERE l.o IS NOT NULL AND DATALENGTH(f.verdi) > 0;
  IF EXISTS (SELECT 1 FROM @parter GROUP BY side, felt HAVING COUNT(*) > 1)
    THROW 52085, N'Opplysningene om parten har et felt to ganger', 1;
  IF EXISTS (
    SELECT 1 FROM @parter WHERE DATALENGTH(verdi) > 800 OR koe.navn_paa_en_linje(verdi) = 0
  )
    THROW 52085, N'En opplysning om parten er for lang, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF EXISTS (
    SELECT 1 FROM @parter
     WHERE felt = N'organisasjonsnummer'
       AND verdi COLLATE Latin1_General_100_BIN2_UTF8 NOT LIKE N'[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
  )
    THROW 52085, N'Organisasjonsnummeret skal ha ni sifre', 1;
  IF EXISTS (
    SELECT 1 FROM @parter WHERE felt = N'epost' AND (verdi NOT LIKE N'%_@_%' OR verdi LIKE N'% %')
  )
    THROW 52085, N'E-postadressen skal ha @ og ingen mellomrom', 1;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  -- Venter på brevene som har lest partene, så saken til et av dem er lagret.
  DECLARE @registrert bit = 0, @navnet_endres bit = 0;
  SELECT @registrert = 1,
         @navnet_endres = IIF(totalentreprenor_navn = @totalentreprenor, 0, 1)
    FROM koe.kontraktsparter WITH (XLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt;
  IF (@registrert = 0 AND @lest IS NOT NULL)
     OR (@registrert = 1 AND NOT EXISTS (
       SELECT * FROM koe.partene(@prosjekt)
       INTERSECT
       SELECT *
         FROM OPENJSON(@lest) WITH (
                byggherre_navn nvarchar(max), totalentreprenor_navn nvarchar(max), kontraktsforkortelse nvarchar(max),
                kontraktsnavn nvarchar(max), websak_saksnummer nvarchar(max),
                byggherre_representant_navn nvarchar(max), byggherre_representant_stilling nvarchar(max),
                totalentreprenor_representant_navn nvarchar(max), totalentreprenor_representant_stilling nvarchar(max),
                bh_kopiliste nvarchar(max), te_kopiliste nvarchar(max),
                bh_opplysninger nvarchar(max), te_opplysninger nvarchar(max))))
    THROW 52097, N'Opplysningene om partene er registrert eller endret etter at de ble lest', 1;
  IF @navnet_endres = 1 AND ISNULL(@samme_totalentreprenor, 0) = 0
     AND EXISTS (SELECT 1 FROM koe.prosjekt_med_saker WHERE prosjekt_id = @prosjekt)
    THROW 52096, N'Kontrakten har saker: navnet på totalentreprenøren kan bare endres når det er bekreftet at det er samme totalentreprenør', 1;
  EXEC koe_drift.kontroller_kontraktsforkortelse @prosjekt, @kontraktsforkortelse;
  IF @registrert = 1
    UPDATE koe.kontraktsparter
       SET byggherre_navn = @byggherre, totalentreprenor_navn = @totalentreprenor,
           kontraktsforkortelse = @kontraktsforkortelse,
           kontraktsnavn = CASE WHEN @kontraktsnavn IS NULL THEN
             kontraktsnavn ELSE NULLIF(@kontraktsnavn, N'') END,
           websak_saksnummer = CASE WHEN @websak_saksnummer IS NULL THEN
             websak_saksnummer ELSE NULLIF(@websak_saksnummer, N'') END,
           byggherre_representant_navn = CASE WHEN @byggherre_representant_navn IS NULL THEN
             byggherre_representant_navn ELSE NULLIF(@byggherre_representant_navn, N'') END,
           byggherre_representant_stilling = CASE WHEN @byggherre_representant_stilling IS NULL THEN
             byggherre_representant_stilling ELSE NULLIF(@byggherre_representant_stilling, N'') END,
           totalentreprenor_representant_navn = CASE WHEN @totalentreprenor_representant_navn IS NULL THEN
             totalentreprenor_representant_navn ELSE NULLIF(@totalentreprenor_representant_navn, N'') END,
           totalentreprenor_representant_stilling = CASE WHEN @totalentreprenor_representant_stilling IS NULL THEN
             totalentreprenor_representant_stilling ELSE NULLIF(@totalentreprenor_representant_stilling, N'') END
     WHERE prosjekt_id = @prosjekt;
  ELSE
    INSERT koe.kontraktsparter (prosjekt_id, byggherre_navn, totalentreprenor_navn, kontraktsforkortelse,
      kontraktsnavn, websak_saksnummer,
      byggherre_representant_navn, byggherre_representant_stilling,
      totalentreprenor_representant_navn, totalentreprenor_representant_stilling)
    VALUES (@prosjekt, @byggherre, @totalentreprenor, @kontraktsforkortelse,
      NULLIF(@kontraktsnavn, N''),
      NULLIF(@websak_saksnummer, N''),
      NULLIF(@byggherre_representant_navn, N''),
      NULLIF(@byggherre_representant_stilling, N''),
      NULLIF(@totalentreprenor_representant_navn, N''),
      NULLIF(@totalentreprenor_representant_stilling, N''));
  DELETE FROM koe.kopimottaker
   WHERE prosjekt_id = @prosjekt
     AND ((side = N'BH' AND @bh_kopiliste IS NOT NULL) OR (side = N'TE' AND @te_kopiliste IS NOT NULL));
  INSERT koe.kopimottaker (prosjekt_id, side, plass, navn, organisasjon)
    SELECT @prosjekt, side, plass, navn, organisasjon FROM @kopi;
  DELETE FROM koe.partsopplysninger
   WHERE prosjekt_id = @prosjekt
     AND ((side = N'BH' AND @bh_opplysninger IS NOT NULL) OR (side = N'TE' AND @te_opplysninger IS NOT NULL));
  INSERT koe.partsopplysninger (prosjekt_id, side, organisasjonsnummer, organisasjonsform,
    forretningsadresse_adresse, forretningsadresse_postnummer, forretningsadresse_poststed,
    postadresse_adresse, postadresse_postnummer, postadresse_poststed, epost, telefon)
    SELECT @prosjekt, side,
           MAX(CASE WHEN felt = N'organisasjonsnummer' THEN verdi END),
           MAX(CASE WHEN felt = N'organisasjonsform' THEN verdi END),
           MAX(CASE WHEN felt = N'forretningsadresse_adresse' THEN verdi END),
           MAX(CASE WHEN felt = N'forretningsadresse_postnummer' THEN verdi END),
           MAX(CASE WHEN felt = N'forretningsadresse_poststed' THEN verdi END),
           MAX(CASE WHEN felt = N'postadresse_adresse' THEN verdi END),
           MAX(CASE WHEN felt = N'postadresse_postnummer' THEN verdi END),
           MAX(CASE WHEN felt = N'postadresse_poststed' THEN verdi END),
           MAX(CASE WHEN felt = N'epost' THEN verdi END),
           MAX(CASE WHEN felt = N'telefon' THEN verdi END)
      FROM @parter
     GROUP BY side;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_drift.sett_kontraktsparter TO koe_driftsrolle;
