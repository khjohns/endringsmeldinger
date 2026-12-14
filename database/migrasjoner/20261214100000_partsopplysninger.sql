-- Opplysningene om hver kontraktspart, etter feltene i Enhetsregisteret uten næringskoden
-- (#2937). Driften skriver dem inn for hånd med driftsskriptet. Avsenderens opplysninger
-- fryses med brevhodet når brevet sendes (LV-U88 punkt 5), så en retting her endrer ikke
-- et sendt brev. En opplysning som mangler, er NULL.
CREATE TABLE koe.partsopplysninger (
  prosjekt_id nvarchar(100) NOT NULL
    CONSTRAINT partsopplysninger_kontraktsparter FOREIGN KEY REFERENCES koe.kontraktsparter (prosjekt_id)
    CONSTRAINT partsopplysninger_prosjekt_id_tegnklasse
      CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  side nvarchar(2) COLLATE Latin1_General_100_BIN2_UTF8 NOT NULL
    CONSTRAINT partsopplysninger_side CHECK (side IN (N'BH', N'TE')),
  organisasjonsnummer nvarchar(9) COLLATE Latin1_General_100_BIN2_UTF8 NULL
    CONSTRAINT partsopplysninger_organisasjonsnummer
      CHECK (organisasjonsnummer IS NULL OR organisasjonsnummer LIKE N'[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
  organisasjonsform nvarchar(400) NULL
    CONSTRAINT partsopplysninger_organisasjonsform CHECK (organisasjonsform IS NULL OR koe.navn_paa_en_linje(organisasjonsform) = 1),
  forretningsadresse_adresse nvarchar(400) NULL
    CONSTRAINT partsopplysninger_forretningsadresse_adresse CHECK (forretningsadresse_adresse IS NULL OR koe.navn_paa_en_linje(forretningsadresse_adresse) = 1),
  forretningsadresse_postnummer nvarchar(400) NULL
    CONSTRAINT partsopplysninger_forretningsadresse_postnummer CHECK (forretningsadresse_postnummer IS NULL OR koe.navn_paa_en_linje(forretningsadresse_postnummer) = 1),
  forretningsadresse_poststed nvarchar(400) NULL
    CONSTRAINT partsopplysninger_forretningsadresse_poststed CHECK (forretningsadresse_poststed IS NULL OR koe.navn_paa_en_linje(forretningsadresse_poststed) = 1),
  postadresse_adresse nvarchar(400) NULL
    CONSTRAINT partsopplysninger_postadresse_adresse CHECK (postadresse_adresse IS NULL OR koe.navn_paa_en_linje(postadresse_adresse) = 1),
  postadresse_postnummer nvarchar(400) NULL
    CONSTRAINT partsopplysninger_postadresse_postnummer CHECK (postadresse_postnummer IS NULL OR koe.navn_paa_en_linje(postadresse_postnummer) = 1),
  postadresse_poststed nvarchar(400) NULL
    CONSTRAINT partsopplysninger_postadresse_poststed CHECK (postadresse_poststed IS NULL OR koe.navn_paa_en_linje(postadresse_poststed) = 1),
  epost nvarchar(400) NULL
    CONSTRAINT partsopplysninger_epost CHECK (epost IS NULL OR (koe.navn_paa_en_linje(epost) = 1 AND epost LIKE N'%_@_%' AND epost NOT LIKE N'% %')),
  telefon nvarchar(400) NULL
    CONSTRAINT partsopplysninger_telefon CHECK (telefon IS NULL OR koe.navn_paa_en_linje(telefon) = 1),
  CONSTRAINT partsopplysninger_side_tegnklasse
    CHECK (NOT side COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT partsopplysninger_pk PRIMARY KEY (prosjekt_id, side)
);
GO

-- Opplysningene om én part fra driftsskriptet som rader med feltet og verdien, med en adresse
-- som `postadresse_poststed` og så videre. `koe_drift.sett_kontraktsparter` kontrollerer formen først.
CREATE FUNCTION koe.partsopplysningene(@opplysninger nvarchar(max))
RETURNS @felt TABLE (felt nvarchar(100), verdi nvarchar(max))
AS
BEGIN
  INSERT @felt
    SELECT r.[key], r.value FROM OPENJSON(@opplysninger) r WHERE r.type = 1;
  INSERT @felt
    SELECT r.[key] + N'_' + a.[key], a.value
      FROM OPENJSON(@opplysninger) r CROSS APPLY OPENJSON(r.value) a
     WHERE r.type = 5 AND a.type = 1;
  RETURN;
END
GO

-- Som i `20261129100000_brevhode.sql`, med opplysningene om partene (#2937). NULL lar
-- opplysningene om parten stå. Et objekt erstatter dem, så et felt som utelates, fjernes,
-- og `{}` fjerner alle.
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
  @te_opplysninger nvarchar(max) = NULL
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
  IF EXISTS (SELECT 1 FROM koe.kontraktsparter WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt)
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

-- Opplysningene om parten på `side` i prosjektet som et JSON-objekt i formen driftsskriptet
-- skriver dem, uten felt for det som mangler. NULL når ingen opplysninger er satt.
CREATE FUNCTION koe.partsopplysninger_json(@prosjekt nvarchar(100), @side nvarchar(2))
RETURNS nvarchar(max)
AS
BEGIN
  RETURN (
    SELECT o.organisasjonsnummer, o.organisasjonsform,
           o.forretningsadresse_adresse AS [forretningsadresse.adresse],
           o.forretningsadresse_postnummer AS [forretningsadresse.postnummer],
           o.forretningsadresse_poststed AS [forretningsadresse.poststed],
           o.postadresse_adresse AS [postadresse.adresse],
           o.postadresse_postnummer AS [postadresse.postnummer],
           o.postadresse_poststed AS [postadresse.poststed],
           o.epost, o.telefon
      FROM koe.partsopplysninger o
     WHERE o.prosjekt_id = @prosjekt AND o.side = @side
       FOR JSON PATH, WITHOUT_ARRAY_WRAPPER
  );
END
GO

CREATE OR ALTER PROCEDURE koe_drift.kontraktsparter
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  SELECT k.byggherre_navn, k.totalentreprenor_navn, k.kontraktsforkortelse,
         k.kontraktsnavn, k.websak_saksnummer,
         k.byggherre_representant_navn, k.byggherre_representant_stilling,
         k.totalentreprenor_representant_navn, k.totalentreprenor_representant_stilling,
         (SELECT navn, organisasjon FROM koe.kopimottaker
           WHERE prosjekt_id = k.prosjekt_id AND side = N'BH' ORDER BY plass FOR JSON PATH) AS bh_kopiliste,
         (SELECT navn, organisasjon FROM koe.kopimottaker
           WHERE prosjekt_id = k.prosjekt_id AND side = N'TE' ORDER BY plass FOR JSON PATH) AS te_kopiliste,
         koe.partsopplysninger_json(k.prosjekt_id, N'BH') AS bh_opplysninger,
         koe.partsopplysninger_json(k.prosjekt_id, N'TE') AS te_opplysninger
    FROM koe.kontraktsparter k
   WHERE k.prosjekt_id = @prosjekt;
END
GO

CREATE OR ALTER PROCEDURE koe_api.kontraktsparter
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000),
  @med_brevhode bit = 0
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  SELECT k.byggherre_navn, k.totalentreprenor_navn, k.kontraktsforkortelse,
         k.kontraktsnavn, k.websak_saksnummer,
         k.byggherre_representant_navn, k.byggherre_representant_stilling,
         k.totalentreprenor_representant_navn, k.totalentreprenor_representant_stilling,
         (SELECT navn, organisasjon FROM koe.kopimottaker
           WHERE prosjekt_id = k.prosjekt_id AND side = N'BH' ORDER BY plass FOR JSON PATH) AS bh_kopiliste,
         (SELECT navn, organisasjon FROM koe.kopimottaker
           WHERE prosjekt_id = k.prosjekt_id AND side = N'TE' ORDER BY plass FOR JSON PATH) AS te_kopiliste,
         koe.partsopplysninger_json(k.prosjekt_id, N'BH') AS bh_opplysninger,
         koe.partsopplysninger_json(k.prosjekt_id, N'TE') AS te_opplysninger,
         CASE WHEN @med_brevhode = 1 THEN p.name END AS prosjektnavn,
         CASE WHEN @med_brevhode = 1 THEN u.name END AS avsender_navn
    FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @aktor) m
    JOIN koe.projects p ON p.id = m.project_id
    JOIN koe.app_users u ON u.id = m.user_id
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
   WHERE (@med_brevhode = 1 OR k.prosjekt_id IS NOT NULL);
END
GO
