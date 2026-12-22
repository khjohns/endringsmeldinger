-- Kontraktsforkortelsen er unik og låst når kontrakten har et sendt brev, og drift retter det som er
-- registrert uten en ny registrering (#3247, G-7 og G-12 i BF-54).
--
-- Prosedyrene som retter, får opplysningene slik de var da de ble lest (`@lest`), og avviser med
-- 52097 når de er andre nå. NULL betyr at ingenting var registrert.

ALTER TABLE koe.kontraktsparter ADD CONSTRAINT kontraktsparter_kontraktsforkortelse_unik UNIQUE (kontraktsforkortelse);
ALTER TABLE koe.kontraktsparter ADD CONSTRAINT kontraktsparter_kontraktsforkortelse_tegnklasse
  CHECK (NOT kontraktsforkortelse COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%');
GO

-- Kontraktene med et sendt brev (LV-U113). Radsikkerheten skjuler
-- brevene også for eieren, så triggeren fører kontrakten i transaksjonen som skriver brevet.
CREATE TABLE koe.prosjekt_med_brev (
  prosjekt_id nvarchar(100) NOT NULL CONSTRAINT prosjekt_med_brev_pk PRIMARY KEY
    CONSTRAINT prosjekt_med_brev_prosjekt FOREIGN KEY REFERENCES koe.projects (id)
    CONSTRAINT prosjekt_med_brev_prosjekt_id_tegnklasse
      CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  created_at datetime2(3) NOT NULL CONSTRAINT prosjekt_med_brev_created_at DEFAULT DATETRUNC(millisecond, SYSUTCDATETIME())
);
GO

CREATE TRIGGER koe.prosjekt_med_brev_uforanderlig ON koe.prosjekt_med_brev INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'At kontrakten har et sendt brev, endres ikke', 1;
END
GO

ALTER TABLE koe.toemmingsvern ADD
  prosjekt_med_brev_id nvarchar(100) NULL
    CONSTRAINT toemmingsvern_prosjekt_med_brev_id_tegnklasse
      CHECK (NOT prosjekt_med_brev_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%');
GO
ALTER TABLE koe.toemmingsvern ADD CONSTRAINT toemmingsvern_prosjekt_med_brev
  FOREIGN KEY (prosjekt_med_brev_id) REFERENCES koe.prosjekt_med_brev (prosjekt_id);
GO

-- Et brev fra løsningen har `brevtekst`, som i `koe_api.skriv_hendelse`. Bare kontraktens
-- første brev tar låsen, så senere brev venter ikke på hverandre.
CREATE TRIGGER koe.hendelse_prosjekt_med_brev ON koe.hendelse AFTER INSERT AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @nye TABLE (prosjekt_id nvarchar(100));
  INSERT @nye (prosjekt_id)
  SELECT DISTINCT i.prosjekt_id
    FROM inserted i
   WHERE i.event_type = N'dokument_registrert' AND JSON_PATH_EXISTS(i.data, N'$.brevtekst') = 1
     AND NOT EXISTS (SELECT 1 FROM koe.prosjekt_med_brev b WHERE b.prosjekt_id = i.prosjekt_id);
  IF NOT EXISTS (SELECT 1 FROM @nye)
    RETURN;
  INSERT koe.prosjekt_med_brev (prosjekt_id)
  SELECT n.prosjekt_id
    FROM @nye n
   WHERE NOT EXISTS (SELECT 1 FROM koe.prosjekt_med_brev b WITH (UPDLOCK, HOLDLOCK)
                      WHERE b.prosjekt_id = n.prosjekt_id);
END
GO

-- Brevene fra før leses med policyen av, som i `20261222120000_kontraktsoversikt.sql`.
ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = OFF);
GO
INSERT koe.prosjekt_med_brev (prosjekt_id)
SELECT DISTINCT prosjekt_id FROM koe.hendelse
 WHERE event_type = N'dokument_registrert' AND JSON_PATH_EXISTS(data, N'$.brevtekst') = 1;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = ON);
GO

-- LV-U113, for hver vei inn til tabellen. Endringen har alt ventet på brevene som leste
-- forkortelsen (`koe_api.kontraktsparter`), så raden til det første av dem er lagret.
CREATE TRIGGER koe.kontraktsparter_forkortelsen_laast ON koe.kontraktsparter AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1
               FROM inserted i
               JOIN deleted d ON d.prosjekt_id = i.prosjekt_id
               JOIN koe.prosjekt_med_brev b ON b.prosjekt_id = i.prosjekt_id
              WHERE i.kontraktsforkortelse <> d.kontraktsforkortelse)
    THROW 52094, N'Kontraktsforkortelsen kan ikke endres fordi det er sendt brev i kontrakten', 1;
END
GO

-- Som i `20261222150000_inaktiv_kontrakt.sql`. Lesingen til et brev holder partene til brevet er
-- skrevet, så forkortelsen ikke endres mellom merkingen og skrivingen (LV-U113).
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
  IF @med_brevhode = 1 AND EXISTS (SELECT 1 FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor))
  BEGIN
    DECLARE @laast int;
    SELECT @laast = COUNT(*) FROM koe.kontraktsparter WITH (HOLDLOCK) WHERE prosjekt_id = @prosjekt;
  END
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
    FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor) m
    JOIN koe.projects p ON p.id = m.project_id
    JOIN koe.app_users u ON u.id = m.user_id
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
   WHERE (@med_brevhode = 1 OR k.prosjekt_id IS NOT NULL);
END
GO

-- Partene slik drift leser dem. `koe_drift.sett_kontraktsparter` sammenligner med det samme.
CREATE FUNCTION koe.partene(@prosjekt nvarchar(4000))
RETURNS TABLE AS
RETURN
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
GO

CREATE OR ALTER PROCEDURE koe_drift.kontraktsparter
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  SELECT * FROM koe.partene(@prosjekt);
END
GO

-- Avviser en forkortelse en annen kontrakt har. Låser nøkkelen til transaksjonen er ferdig, så to
-- samtidige registreringer ikke når den unike nøkkelen.
CREATE PROCEDURE koe_drift.kontroller_kontraktsforkortelse
  @prosjekt nvarchar(4000),
  @kontraktsforkortelse nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @opptatt nvarchar(100);
  SELECT @opptatt = prosjekt_id
    FROM koe.kontraktsparter WITH (UPDLOCK, HOLDLOCK)
   WHERE kontraktsforkortelse = @kontraktsforkortelse AND prosjekt_id <> @prosjekt;
  IF @opptatt IS NULL
    RETURN;
  DECLARE @melding nvarchar(2048);
  SELECT @melding = CONCAT(N'Kontraktsforkortelsen er i bruk av kontrakten «', COALESCE(k.kontraktsnavn, p.name),
                           N'» med prosjekt-ID-en ', p.id)
    FROM koe.projects p
    JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
   WHERE p.id = @opptatt;
  THROW 52095, @melding, 1;
END
GO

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
         @navnet_endres = IIF(totalentreprenor_navn COLLATE Latin1_General_100_BIN2_UTF8 = @totalentreprenor, 0, 1)
    FROM koe.kontraktsparter WITH (XLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt;
  IF (@registrert = 0 AND @lest IS NOT NULL)
     OR (@registrert = 1 AND NOT EXISTS (
       SELECT * FROM koe.partene(@prosjekt)
       INTERSECT
       SELECT byggherre_navn COLLATE Latin1_General_100_BIN2_UTF8,
              totalentreprenor_navn COLLATE Latin1_General_100_BIN2_UTF8,
              kontraktsforkortelse COLLATE Latin1_General_100_BIN2_UTF8,
              kontraktsnavn COLLATE Latin1_General_100_BIN2_UTF8,
              websak_saksnummer COLLATE Latin1_General_100_BIN2_UTF8,
              byggherre_representant_navn COLLATE Latin1_General_100_BIN2_UTF8,
              byggherre_representant_stilling COLLATE Latin1_General_100_BIN2_UTF8,
              totalentreprenor_representant_navn COLLATE Latin1_General_100_BIN2_UTF8,
              totalentreprenor_representant_stilling COLLATE Latin1_General_100_BIN2_UTF8,
              bh_kopiliste COLLATE Latin1_General_100_BIN2_UTF8,
              te_kopiliste COLLATE Latin1_General_100_BIN2_UTF8,
              bh_opplysninger COLLATE Latin1_General_100_BIN2_UTF8,
              te_opplysninger COLLATE Latin1_General_100_BIN2_UTF8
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

-- Prosjektets navn i brevene (LV-U114). Beskrivelsen registreringen laget av navnet, følger navnet.
CREATE PROCEDURE koe_drift.rett_prosjektnavn
  @prosjekt nvarchar(4000),
  @navn nvarchar(4000),
  @lest nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @navn IS NULL OR LEN(@navn) = 0 OR DATALENGTH(@navn) > 800
    THROW 52065, N'Navnet er tomt eller for langt', 1;
  BEGIN TRANSACTION;
  DECLARE @naa nvarchar(400);
  SELECT @naa = name FROM koe.projects WITH (UPDLOCK, HOLDLOCK)
   WHERE id = @prosjekt AND DATALENGTH(id) = DATALENGTH(@prosjekt);
  IF @naa IS NULL
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  IF @lest IS NULL OR @naa COLLATE Latin1_General_100_BIN2_UTF8 <> @lest
    THROW 52097, N'Prosjektets navn er endret etter at det ble lest', 1;
  UPDATE koe.projects
     SET name = @navn,
         description = IIF(description = N'Prosjekt ' + @naa, N'Prosjekt ' + @navn, description)
   WHERE id = @prosjekt;
  COMMIT;
END
GO

-- Koblingen til Catenda, for registreringen og rettingen. Kalles i transaksjonen som har låst
-- kontrakten. Om koblingen er aktiv, endres ikke.
CREATE PROCEDURE koe_drift.skriv_kobling
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @bibliotek uniqueidentifier,
  @mappe uniqueidentifier,
  @board uniqueidentifier,
  @team nvarchar(max),
  @ny_kontrakt bit
AS
BEGIN
  SET NOCOUNT ON;
  IF @catenda_prosjekt IS NULL OR @bibliotek IS NULL
    THROW 52065, N'Catenda-prosjektet og biblioteket må oppgis', 1;
  DECLARE @forrige uniqueidentifier;
  SELECT @forrige = catenda_project_id
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
   WHERE internal_project_id = @prosjekt;
  IF @ny_kontrakt = 0
    EXEC koe_drift.kontroller_bytte @prosjekt, @catenda_prosjekt, @bibliotek;
  IF @ny_kontrakt = 0 AND (@forrige IS NULL OR @forrige <> @catenda_prosjekt) AND @team IS NULL
    THROW 52067, N'Catenda-prosjektet byttes: kontraktsteamene må oppgis på nytt med --bh og --te', 1;
  EXEC koe_drift.kontroller_mappe @prosjekt, @catenda_prosjekt, @bibliotek, @mappe;

  IF @forrige IS NOT NULL
    UPDATE koe.catenda_project_configs
       SET catenda_project_id = @catenda_prosjekt, library_id = @bibliotek,
           folder_id = CASE WHEN @mappe IS NOT NULL THEN @mappe
                            WHEN catenda_project_id = @catenda_prosjekt
                                 AND library_id = @bibliotek THEN folder_id END,
           topic_board_id = CASE WHEN @board IS NOT NULL THEN @board
                                 WHEN catenda_project_id = @catenda_prosjekt THEN topic_board_id END
     WHERE internal_project_id = @prosjekt;
  ELSE
    INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, folder_id, topic_board_id, is_active)
    VALUES (@prosjekt, @catenda_prosjekt, @bibliotek, @mappe, @board, 1);

  IF @team IS NOT NULL
    EXEC koe_drift.sett_kontraktsteam @prosjekt, @team;
END
GO

-- Som i `20261222150000_inaktiv_kontrakt.sql`, med koblingen skrevet av `koe_drift.skriv_kobling`.
CREATE OR ALTER PROCEDURE koe_drift.registrer_prosjekt
  @prosjekt nvarchar(4000),
  @navn nvarchar(4000),
  @beskrivelse nvarchar(max),
  @organisasjon nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @bibliotek uniqueidentifier,
  @mappe uniqueidentifier,
  @board uniqueidentifier,
  @team nvarchar(max),
  @samleprosjekt uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @prosjekt IS NULL OR DATALENGTH(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(LTRIM(RTRIM(@prosjekt)))
    THROW 52065, N'Prosjekt-ID-en er tom, for lang eller har mellomrom i endene', 1;
  IF @organisasjon IS NULL OR DATALENGTH(@organisasjon) = 0 OR DATALENGTH(@organisasjon) > 200
     OR DATALENGTH(@organisasjon) <> DATALENGTH(LTRIM(RTRIM(@organisasjon)))
    THROW 52065, N'Virksomheten er tom, for lang eller har mellomrom i endene; det finnes ingen standardvirksomhet', 1;
  IF @navn IS NULL OR LEN(@navn) = 0 OR DATALENGTH(@navn) > 800
    THROW 52065, N'Navnet er tomt eller for langt', 1;

  BEGIN TRANSACTION;
  DECLARE @nytt bit = 1;
  IF EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    SET @nytt = 0;

  IF @samleprosjekt IS NOT NULL
     AND EXISTS (SELECT 1 FROM koe.projects WHERE id = @prosjekt AND samleprosjekt_id <> @samleprosjekt)
    THROW 52090, N'Kontrakten hører til et annet prosjekt: flytt den med koe_drift.flytt_kontrakt', 1;

  IF @nytt = 0
    UPDATE koe.projects
       SET name = @navn, description = ISNULL(@beskrivelse, N'Prosjekt ' + @navn)
     WHERE id = @prosjekt;
  ELSE
    INSERT koe.projects (id, name, description, organisasjon_id, is_active)
    VALUES (@prosjekt, @navn, ISNULL(@beskrivelse, N'Prosjekt ' + @navn), @organisasjon, 1);

  EXEC koe_drift.skriv_kobling @prosjekt, @catenda_prosjekt, @bibliotek, @mappe, @board, @team, @nytt;
  UPDATE koe.catenda_project_configs SET is_active = 1 WHERE internal_project_id = @prosjekt AND is_active = 0;

  IF @samleprosjekt IS NOT NULL
    EXEC koe_drift.flytt_kontrakt @prosjekt, @samleprosjekt;

  COMMIT;

  SELECT @nytt AS nytt, p.organisasjon_id,
         LOWER(CONVERT(nvarchar(36), c.topic_board_id)) AS board
    FROM koe.projects p
    JOIN koe.catenda_project_configs c ON c.internal_project_id = p.id
   WHERE p.id = @prosjekt;
END
GO

-- Retter koblingen uten en ny registrering. `@lest_*` er koblingen slik `koe_drift.kontraktsoversikt`
-- ga den. Med `@bare_kontroll` prøves rettingen og rulles tilbake.
CREATE PROCEDURE koe_drift.rett_kobling
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @bibliotek uniqueidentifier,
  @mappe uniqueidentifier,
  @board uniqueidentifier,
  @team nvarchar(max),
  @lest_catenda_prosjekt uniqueidentifier,
  @lest_bibliotek uniqueidentifier,
  @lest_mappe uniqueidentifier,
  @lest_board uniqueidentifier,
  @bare_kontroll bit = 0
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC koe_drift.kontroller_catenda_prosjekt @prosjekt, @catenda_prosjekt;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK)
                  WHERE id = @prosjekt AND DATALENGTH(id) = DATALENGTH(@prosjekt))
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  DECLARE @naa_catenda_prosjekt uniqueidentifier, @naa_bibliotek uniqueidentifier,
          @naa_mappe uniqueidentifier, @naa_board uniqueidentifier;
  SELECT @naa_catenda_prosjekt = catenda_project_id, @naa_bibliotek = library_id,
         @naa_mappe = folder_id, @naa_board = topic_board_id
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK) WHERE internal_project_id = @prosjekt;
  IF @naa_catenda_prosjekt IS DISTINCT FROM @lest_catenda_prosjekt OR @naa_bibliotek IS DISTINCT FROM @lest_bibliotek
     OR @naa_mappe IS DISTINCT FROM @lest_mappe OR @naa_board IS DISTINCT FROM @lest_board
    THROW 52097, N'Koblingen til Catenda er registrert eller endret etter at den ble lest', 1;
  EXEC koe_drift.skriv_kobling @prosjekt, @catenda_prosjekt, @bibliotek, @mappe, @board, @team, 0;
  DECLARE @lagret_board uniqueidentifier =
    (SELECT topic_board_id FROM koe.catenda_project_configs WHERE internal_project_id = @prosjekt);
  IF @bare_kontroll = 1
    ROLLBACK;
  ELSE
    COMMIT;
  SELECT LOWER(CONVERT(nvarchar(36), @lagret_board)) AS board;
END
GO

CREATE OR ALTER PROCEDURE koe_drift.sett_kontraktssum
  @prosjekt nvarchar(4000),
  @kontraktssum decimal(15, 2),
  @lest decimal(15, 2) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @kontraktssum IS NULL OR @kontraktssum <= 0
    THROW 52075, N'Kontraktssummen må være større enn 0', 1;
  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  DECLARE @naa decimal(15, 2);
  SELECT @naa = kontraktssum FROM koe.kontraktssum WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt;
  IF @naa IS DISTINCT FROM @lest
    THROW 52097, N'Kontraktssummen er registrert eller endret etter at den ble lest', 1;
  IF @naa IS NOT NULL
    UPDATE koe.kontraktssum SET kontraktssum = @kontraktssum WHERE prosjekt_id = @prosjekt;
  ELSE
    INSERT koe.kontraktssum (prosjekt_id, kontraktssum) VALUES (@prosjekt, @kontraktssum);
  COMMIT;
END
GO

-- `@lest` er JSON med feltene til fristen som rettes, i formen `@frister` har i `registrer_kontrakt`.
CREATE OR ALTER PROCEDURE koe_drift.sett_kontraktsfrist
  @prosjekt nvarchar(4000),
  @frist_id int,
  @nummer nvarchar(4000),
  @navn nvarchar(4000),
  @dato date,
  @dagmulktbelagt bit,
  @satsgrunnlag nvarchar(4000),
  @promille decimal(9, 4),
  @minstebeloep decimal(15, 2),
  @delens_verdi decimal(15, 2),
  @beloep_per_dag decimal(15, 2),
  @lest nvarchar(max) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF DATALENGTH(@navn) > 400 OR koe.navn_paa_en_linje(@navn) = 0
    THROW 52076, N'Fristens navn er tomt, over 200 tegn, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF @nummer IS NOT NULL AND (DATALENGTH(@nummer) > 40 OR koe.navn_paa_en_linje(@nummer) = 0)
    THROW 52082, N'Fristens nummer i kontrakten er tomt, over 20 tegn, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF @dato IS NULL OR @dagmulktbelagt IS NULL
    THROW 52077, N'Fristen mangler datoen eller om den er dagmulktbelagt', 1;
  IF koe.satsen_passer(@dagmulktbelagt, @satsgrunnlag, @promille, @minstebeloep, @delens_verdi,
                       @beloep_per_dag) = 0
    THROW 52078, N'Satsen passer ikke med grunnlaget, eller fristen er ikke dagmulktbelagt', 1;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  IF @frist_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM koe.kontraktsfrist WITH (UPDLOCK, HOLDLOCK)
                                          WHERE prosjekt_id = @prosjekt AND frist_id = @frist_id)
    THROW 52080, N'Prosjektet har ingen frist med den ID-en', 1;
  IF @frist_id IS NOT NULL AND NOT EXISTS (
    SELECT nummer, navn, CONVERT(date, dato, 23), dagmulktbelagt, satsgrunnlag, promille, minstebeloep, delens_verdi,
           beloep_per_dag
      FROM koe.kontraktsfristene(@prosjekt) WHERE frist_id = @frist_id
    INTERSECT
    SELECT nummer COLLATE Latin1_General_100_BIN2_UTF8, navn COLLATE Latin1_General_100_BIN2_UTF8, dato, dagmulktbelagt,
           satsgrunnlag COLLATE Latin1_General_100_BIN2_UTF8, promille, minstebeloep, delens_verdi, beloep_per_dag
      FROM OPENJSON(@lest) WITH (
             nummer nvarchar(max), navn nvarchar(max), dato date, dagmulktbelagt bit, satsgrunnlag nvarchar(max),
             promille decimal(9, 4), minstebeloep decimal(15, 2), delens_verdi decimal(15, 2),
             beloep_per_dag decimal(15, 2)))
    THROW 52097, N'Fristen er endret etter at den ble lest', 1;
  DECLARE @navnet_finnes bit = 0, @nummeret_finnes bit = 0;
  SELECT @navnet_finnes = MAX(IIF(navn = @navn, 1, 0)),
         @nummeret_finnes = MAX(IIF(nummer = @nummer, 1, 0))
    FROM koe.kontraktsfrist WITH (UPDLOCK, HOLDLOCK)
   WHERE prosjekt_id = @prosjekt AND (navn = @navn OR nummer = @nummer)
     AND frist_id IS DISTINCT FROM @frist_id;
  IF @navnet_finnes = 1
    THROW 52079, N'Prosjektet har alt en frist med det navnet', 1;
  IF @nummeret_finnes = 1
    THROW 52083, N'Prosjektet har alt en frist med det nummeret i kontrakten', 1;
  IF @frist_id IS NULL
  BEGIN
    SELECT @frist_id = ISNULL(MAX(frist_id), 0) + 1
      FROM koe.kontraktsfrist WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt;
    INSERT koe.kontraktsfrist (prosjekt_id, frist_id, nummer, navn, dato, dagmulktbelagt, satsgrunnlag,
                               promille, minstebeloep, delens_verdi, beloep_per_dag)
    VALUES (@prosjekt, @frist_id, @nummer, @navn, @dato, @dagmulktbelagt, @satsgrunnlag,
            @promille, @minstebeloep, @delens_verdi, @beloep_per_dag);
  END
  ELSE
  BEGIN
    UPDATE koe.kontraktsfrist
       SET nummer = @nummer, navn = @navn, dato = @dato, dagmulktbelagt = @dagmulktbelagt, satsgrunnlag = @satsgrunnlag,
           promille = @promille, minstebeloep = @minstebeloep, delens_verdi = @delens_verdi,
           beloep_per_dag = @beloep_per_dag
     WHERE prosjekt_id = @prosjekt AND frist_id = @frist_id;
  END
  COMMIT;
  SELECT @frist_id AS frist_id;
END
GO

-- Som i `20261222140000_webhookstatus.sql`, med om kontraktsforkortelsen er låst (LV-U113).
CREATE OR ALTER PROCEDURE koe_drift.kontraktsoversikt
AS
BEGIN
  SET NOCOUNT ON;
  SELECT p.id AS prosjekt, p.name AS navn,
         CAST(CASE WHEN EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(p.id)) THEN 1 ELSE 0 END AS bit) AS aktiv,
         LOWER(CONVERT(nvarchar(36), s.id)) AS samleprosjekt, s.nummer AS samleprosjekt_nummer,
         s.navn AS samleprosjekt_navn, s.prosjekttype AS samleprosjekt_prosjekttype,
         s.adresse AS samleprosjekt_adresse, s.websak_saksnummer AS samleprosjekt_websak_saksnummer,
         s.oekonomi_status AS samleprosjekt_oekonomi_status, p.oekonomi_status_ved_registrering,
         k.byggherre_navn, k.totalentreprenor_navn, k.kontraktsforkortelse, k.kontraktsnavn, k.websak_saksnummer,
         k.byggherre_representant_navn, k.totalentreprenor_representant_navn,
         LOWER(CONVERT(nvarchar(36), c.catenda_project_id)) AS catenda_prosjekt,
         LOWER(CONVERT(nvarchar(36), c.library_id)) AS bibliotek,
         LOWER(CONVERT(nvarchar(36), c.folder_id)) AS mappe,
         LOWER(CONVERT(nvarchar(36), c.topic_board_id)) AS board,
         w.i_orden AS webhooker_i_orden, w.kontrollert AS webhooker_kontrollert,
         m.kontraktssum, ISNULL(a.antall, 0) AS antall_saker,
         CAST(IIF(b.prosjekt_id IS NULL, 0, 1) AS bit) AS har_brev
    FROM koe.projects p
    LEFT JOIN koe.samleprosjekt s ON s.id = p.samleprosjekt_id
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
    LEFT JOIN koe.catenda_project_configs c ON c.internal_project_id = p.id
    LEFT JOIN koe.webhookstatus w ON w.prosjekt_id = p.id AND w.catenda_project_id = c.catenda_project_id
    LEFT JOIN koe.kontraktssum m ON m.prosjekt_id = p.id
    LEFT JOIN koe.saksantall a ON a.prosjekt_id = p.id
    LEFT JOIN koe.prosjekt_med_brev b ON b.prosjekt_id = p.id
   ORDER BY p.name, p.id;
  SELECT internal_project_id AS prosjekt, team_id, contract_role
    FROM koe.catenda_contract_teams
   ORDER BY internal_project_id, contract_role, team_id;
  SELECT p.id AS prosjekt, f.*
    FROM koe.projects p
   CROSS APPLY koe.kontraktsfristene(p.id) f
   ORDER BY p.id, f.frist_id;
END
GO

GRANT EXECUTE ON koe_drift.rett_prosjektnavn TO koe_driftsrolle;
GRANT EXECUTE ON koe_drift.rett_kobling TO koe_driftsrolle;
GO
