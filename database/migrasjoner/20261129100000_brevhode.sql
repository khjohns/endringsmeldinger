-- Prosjektinnstillingene som fryses med brevet (LV-U88).
ALTER TABLE koe.kontraktsparter ADD
  kontraktsnavn nvarchar(400) NULL
    CONSTRAINT kontraktsparter_kontraktsnavn CHECK (kontraktsnavn IS NULL OR koe.navn_paa_en_linje(kontraktsnavn) = 1),
  websak_saksnummer nvarchar(400) NULL
    CONSTRAINT kontraktsparter_websak_saksnummer CHECK (websak_saksnummer IS NULL OR koe.navn_paa_en_linje(websak_saksnummer) = 1),
  byggherre_representant_navn nvarchar(400) NULL
    CONSTRAINT kontraktsparter_byggherre_representant_navn CHECK (byggherre_representant_navn IS NULL OR koe.navn_paa_en_linje(byggherre_representant_navn) = 1),
  byggherre_representant_stilling nvarchar(400) NULL
    CONSTRAINT kontraktsparter_byggherre_representant_stilling CHECK (byggherre_representant_stilling IS NULL OR koe.navn_paa_en_linje(byggherre_representant_stilling) = 1),
  totalentreprenor_representant_navn nvarchar(400) NULL
    CONSTRAINT kontraktsparter_totalentreprenor_representant_navn CHECK (totalentreprenor_representant_navn IS NULL OR koe.navn_paa_en_linje(totalentreprenor_representant_navn) = 1),
  totalentreprenor_representant_stilling nvarchar(400) NULL
    CONSTRAINT kontraktsparter_totalentreprenor_representant_stilling CHECK (totalentreprenor_representant_stilling IS NULL OR koe.navn_paa_en_linje(totalentreprenor_representant_stilling) = 1);
GO

CREATE TABLE koe.kopimottaker (
  prosjekt_id nvarchar(100) NOT NULL
    CONSTRAINT kopimottaker_kontraktsparter FOREIGN KEY REFERENCES koe.kontraktsparter (prosjekt_id)
    CONSTRAINT kopimottaker_prosjekt_id_tegnklasse
      CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  side nvarchar(2) COLLATE Latin1_General_100_BIN2_UTF8 NOT NULL
    CONSTRAINT kopimottaker_side CHECK (side IN (N'BH', N'TE')),
  plass int NOT NULL CONSTRAINT kopimottaker_plass CHECK (plass >= 1),
  navn nvarchar(400) NOT NULL CONSTRAINT kopimottaker_navn CHECK (koe.navn_paa_en_linje(navn) = 1),
  organisasjon nvarchar(400) NOT NULL CONSTRAINT kopimottaker_organisasjon CHECK (koe.navn_paa_en_linje(organisasjon) = 1),
  CONSTRAINT kopimottaker_side_tegnklasse
    CHECK (NOT side COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT kopimottaker_pk PRIMARY KEY (prosjekt_id, side, plass)
);
GO

-- NULL lar en opplysning stå. Tom streng fjerner et tekstfelt, og [] tømmer listen.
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
  @te_kopiliste nvarchar(max) = NULL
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
  COMMIT;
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
           WHERE prosjekt_id = k.prosjekt_id AND side = N'TE' ORDER BY plass FOR JSON PATH) AS te_kopiliste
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
         CASE WHEN @med_brevhode = 1 THEN p.name END AS prosjektnavn,
         CASE WHEN @med_brevhode = 1 THEN u.name END AS avsender_navn
    FROM koe.app_project_memberships m
    JOIN koe.projects p ON p.id = m.project_id
    JOIN koe.app_users u ON u.id = m.user_id
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
   WHERE m.project_id = @prosjekt AND m.user_id = @aktor AND m.active = 1
     AND (@med_brevhode = 1 OR k.prosjekt_id IS NOT NULL);
END
GO
