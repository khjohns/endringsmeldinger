-- Dagmulkten registreres én gang for kontrakten (#3248, U-12, D-8 og G-13 i BF-54).
--
-- `koe.dagmulktsats` har satsen for overtakelsesfristene og satsen for delfristene. Fristen har
-- typen, som avgjør satsen, og verdien av delen. En sats kan stå uten at verdien av delen er kjent,
-- og en ny frist har satsen for typen sin. Dagmulkten i kroner regnes av serveren
-- (`server/kontraktsfrister.ts`).

CREATE FUNCTION koe.er_fristtype(@fristtype nvarchar(4000))
RETURNS bit WITH SCHEMABINDING AS
BEGIN
  -- `IN` ser bort fra mellomrom til slutt.
  IF @fristtype COLLATE Latin1_General_100_BIN2_UTF8 IN (N'overtakelsesfrist', N'delfrist')
     AND NOT @fristtype COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^a-z]%'
    RETURN 1;
  RETURN 0;
END
GO

ALTER TABLE koe.kontraktsfrist ADD fristtype nvarchar(20) NULL;
GO

-- Typen til fristene som finnes, er den som gir samme dagmulkt som før. Et fast beløp og en
-- dagmulktbelagt frist uten sats sier ikke typen.
UPDATE f
   SET fristtype = CASE WHEN f.dagmulktbelagt = 0 OR f.satsgrunnlag = N'delens_verdi' THEN N'delfrist'
                        WHEN f.satsgrunnlag = N'kontraktssum' THEN N'overtakelsesfrist'
                        WHEN EXISTS (SELECT 1 FROM koe.kontraktsfrist a
                                      WHERE a.prosjekt_id = f.prosjekt_id
                                        AND (a.satsgrunnlag = N'kontraktssum'
                                             OR (f.satsgrunnlag IS NULL AND a.satsgrunnlag = N'fast_beloep')))
                          THEN N'delfrist'
                        ELSE N'overtakelsesfrist' END
  FROM koe.kontraktsfrist f;

-- To frister av samme type med ulik sats kan ikke få samme dagmulkt som før med én sats.
DECLARE @kontrakter nvarchar(max);
SELECT @kontrakter = STRING_AGG(CONVERT(nvarchar(max), k.prosjekt_id), N', ')
  FROM (SELECT f.prosjekt_id FROM koe.kontraktsfrist f
          JOIN koe.kontraktsfrist a ON a.prosjekt_id = f.prosjekt_id AND a.fristtype = f.fristtype
         WHERE f.satsgrunnlag IS NOT NULL AND a.dagmulktbelagt = 1
           AND ((a.satsgrunnlag IS NULL AND f.satsgrunnlag = N'fast_beloep')
                OR (a.satsgrunnlag IS NOT NULL
                    AND (a.promille IS DISTINCT FROM f.promille OR a.minstebeloep IS DISTINCT FROM f.minstebeloep
                         OR a.beloep_per_dag IS DISTINCT FROM f.beloep_per_dag)))
         GROUP BY f.prosjekt_id) k;
IF @kontrakter IS NOT NULL
BEGIN
  DECLARE @melding nvarchar(2048) =
    REPLACE(LEFT(CONCAT(N'Frister av samme type har ulik sats for dagmulkten. Rett fristene i ', @kontrakter), 1000), N'%', N'%%');
  THROW 52100, @melding, 1;
END
GO

ALTER TABLE koe.kontraktsfrist ALTER COLUMN fristtype nvarchar(20) NOT NULL;
ALTER TABLE koe.kontraktsfrist DROP CONSTRAINT kontraktsfrist_sats;
GO
-- 1 når satsen er en promille med et minstebeløp, eller et avtalt fast beløp per dag (GFK-U29 punkt 4).
ALTER FUNCTION koe.satsen_passer(
  @promille decimal(9, 4),
  @minstebeloep decimal(15, 2),
  @beloep_per_dag decimal(15, 2)
)
RETURNS bit WITH SCHEMABINDING AS
BEGIN
  IF (@promille > 0 AND @minstebeloep >= 0 AND @beloep_per_dag IS NULL)
     OR (@promille IS NULL AND @minstebeloep IS NULL AND @beloep_per_dag > 0)
    RETURN 1;
  RETURN 0;
END
GO

-- Uten rad er satsen for typen ikke registrert (GFK-U29 punkt 9).
CREATE TABLE koe.dagmulktsats (
  prosjekt_id nvarchar(100) NOT NULL
    CONSTRAINT dagmulktsats_prosjekt FOREIGN KEY REFERENCES koe.projects (id)
    CONSTRAINT dagmulktsats_prosjekt_id_tegnklasse
      CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  fristtype nvarchar(20) NOT NULL
    CONSTRAINT dagmulktsats_fristtype_tegnklasse
      CHECK (NOT fristtype COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  promille decimal(9, 4) NULL,
  minstebeloep decimal(15, 2) NULL,
  beloep_per_dag decimal(15, 2) NULL,
  CONSTRAINT dagmulktsats_pk PRIMARY KEY (prosjekt_id, fristtype),
  CONSTRAINT dagmulktsats_fristtype CHECK (koe.er_fristtype(fristtype) = 1),
  CONSTRAINT dagmulktsats_sats CHECK (koe.satsen_passer(promille, minstebeloep, beloep_per_dag) = 1)
);
GO

INSERT koe.dagmulktsats (prosjekt_id, fristtype, promille, minstebeloep, beloep_per_dag)
SELECT DISTINCT prosjekt_id, fristtype, promille, minstebeloep, beloep_per_dag
  FROM koe.kontraktsfrist WHERE satsgrunnlag IS NOT NULL;
GO

ALTER FUNCTION koe.kontraktsfristene(@prosjekt nvarchar(4000))
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
  SELECT frist_id, nummer, navn, CONVERT(nchar(10), dato, 23) AS dato, fristtype, dagmulktbelagt, delens_verdi
    FROM koe.kontraktsfrist WHERE prosjekt_id = @prosjekt;
GO

ALTER TABLE koe.kontraktsfrist DROP CONSTRAINT kontraktsfrist_promille, kontraktsfrist_minstebeloep,
  kontraktsfrist_beloep_per_dag, kontraktsfrist_delens_verdi;
ALTER TABLE koe.kontraktsfrist DROP COLUMN satsgrunnlag, promille, minstebeloep, beloep_per_dag;
GO
-- 1 når verdien av delen mangler, eller er over 0 og gjelder en dagmulktbelagt delfrist.
CREATE FUNCTION koe.delens_verdi_passer(
  @fristtype nvarchar(4000),
  @dagmulktbelagt bit,
  @delens_verdi decimal(15, 2)
)
RETURNS bit WITH SCHEMABINDING AS
BEGIN
  IF @delens_verdi IS NULL OR (@delens_verdi > 0 AND @dagmulktbelagt = 1 AND @fristtype = N'delfrist')
    RETURN 1;
  RETURN 0;
END
GO
ALTER TABLE koe.kontraktsfrist ADD
  CONSTRAINT kontraktsfrist_fristtype CHECK (koe.er_fristtype(fristtype) = 1),
  CONSTRAINT kontraktsfrist_delens_verdi
    CHECK (koe.delens_verdi_passer(fristtype, dagmulktbelagt, delens_verdi) = 1);
GO

CREATE FUNCTION koe.dagmulktsatser_fra(@satser nvarchar(max))
RETURNS TABLE AS
RETURN
  SELECT fristtype, promille, minstebeloep, beloep_per_dag
    FROM OPENJSON(@satser) WITH (fristtype nvarchar(4000), promille decimal(9, 4), minstebeloep decimal(15, 2),
                                 beloep_per_dag decimal(15, 2));
GO

-- `@satser` er JSON-listen med satsene i kontrakten, og en type som mangler i den, har ingen sats.
-- `@lest` er listen slik den var da den ble lest, eller NULL når ingenting var registrert.
-- T-2 i BF-54: virkningen for svar til godkjenning er ikke avklart, så en registrert sats står når
-- kontrakten har saker. En sats som mangler, kan registreres.
CREATE PROCEDURE koe_drift.sett_dagmulktsatser
  @prosjekt nvarchar(4000),
  @satser nvarchar(max),
  @lest nvarchar(max) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @satser IS NULL OR ISJSON(@satser, ARRAY) = 0 OR EXISTS (SELECT 1 FROM OPENJSON(@satser) WHERE type <> 5)
    THROW 52078, N'Satsene for dagmulkten er ikke en JSON-liste med objekter', 1;
  DECLARE @ny TABLE (fristtype nvarchar(4000), promille decimal(9, 4), minstebeloep decimal(15, 2),
                     beloep_per_dag decimal(15, 2));
  INSERT @ny SELECT * FROM koe.dagmulktsatser_fra(@satser);
  IF EXISTS (SELECT 1 FROM @ny WHERE koe.er_fristtype(fristtype) = 0)
     OR EXISTS (SELECT 1 FROM @ny GROUP BY fristtype HAVING COUNT(*) > 1)
    THROW 52078, N'Kontrakten har høyst én sats for overtakelsesfrister og én for delfrister', 1;
  IF EXISTS (SELECT 1 FROM @ny WHERE koe.satsen_passer(promille, minstebeloep, beloep_per_dag) = 0)
    THROW 52078, N'Satsen er enten en promille over 0 med et minstebeløp, eller et fast beløp over 0', 1;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  DECLARE @naa TABLE (fristtype nvarchar(4000), promille decimal(9, 4), minstebeloep decimal(15, 2),
                      beloep_per_dag decimal(15, 2));
  INSERT @naa SELECT fristtype, promille, minstebeloep, beloep_per_dag
    FROM koe.dagmulktsats WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt;
  IF EXISTS (SELECT * FROM @naa EXCEPT SELECT * FROM koe.dagmulktsatser_fra(@lest))
     OR EXISTS (SELECT * FROM koe.dagmulktsatser_fra(@lest) EXCEPT SELECT * FROM @naa)
    THROW 52097, N'Satsene for dagmulkten er registrert eller endret etter at de ble lest', 1;
  IF EXISTS (SELECT * FROM @naa EXCEPT SELECT * FROM @ny)
     AND EXISTS (SELECT 1 FROM koe.prosjekt_med_saker WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt)
    THROW 52099, N'Prosjektet har saker, så en registrert sats for dagmulkten kan ikke endres', 1;
  DELETE koe.dagmulktsats WHERE prosjekt_id = @prosjekt;
  INSERT koe.dagmulktsats (prosjekt_id, fristtype, promille, minstebeloep, beloep_per_dag)
  SELECT @prosjekt, fristtype, promille, minstebeloep, beloep_per_dag FROM @ny;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_drift.sett_dagmulktsatser TO koe_driftsrolle;
GO

-- `@lest` er JSON med feltene til fristen som rettes, i formen `@frister` har i `registrer_kontrakt`.
CREATE OR ALTER PROCEDURE koe_drift.sett_kontraktsfrist
  @prosjekt nvarchar(4000),
  @frist_id int,
  @nummer nvarchar(4000),
  @navn nvarchar(4000),
  @dato date,
  @fristtype nvarchar(4000),
  @dagmulktbelagt bit,
  @delens_verdi decimal(15, 2),
  @lest nvarchar(max) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF DATALENGTH(@navn) > 400 OR koe.navn_paa_en_linje(@navn) = 0
    THROW 52076, N'Fristens navn er tomt, over 200 tegn, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF @nummer IS NOT NULL AND (DATALENGTH(@nummer) > 40 OR koe.navn_paa_en_linje(@nummer) = 0)
    THROW 52082, N'Fristens nummer i kontrakten er tomt, over 20 tegn, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF @dato IS NULL OR @dagmulktbelagt IS NULL OR koe.er_fristtype(@fristtype) = 0
    THROW 52077, N'Fristen mangler datoen, om den er en overtakelsesfrist eller en delfrist, eller om den er dagmulktbelagt', 1;
  IF koe.delens_verdi_passer(@fristtype, @dagmulktbelagt, @delens_verdi) = 0
    THROW 52098, N'Verdien av delen må være over 0 og gjelder bare en dagmulktbelagt delfrist', 1;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  IF @frist_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM koe.kontraktsfrist WITH (UPDLOCK, HOLDLOCK)
                                          WHERE prosjekt_id = @prosjekt AND frist_id = @frist_id)
    THROW 52080, N'Prosjektet har ingen frist med den ID-en', 1;
  IF @frist_id IS NOT NULL AND NOT EXISTS (
    SELECT nummer, navn, CONVERT(date, dato, 23), fristtype, dagmulktbelagt, delens_verdi
      FROM koe.kontraktsfristene(@prosjekt) WHERE frist_id = @frist_id
    INTERSECT
    SELECT *
      FROM OPENJSON(@lest) WITH (
             nummer nvarchar(max), navn nvarchar(max), dato date, fristtype nvarchar(max), dagmulktbelagt bit,
             delens_verdi decimal(15, 2)))
    THROW 52097, N'Fristen er endret etter at den ble lest', 1;
  -- En annen type gir fristen en annen sats, så den samme sperren gjelder som i `sett_dagmulktsatser`.
  IF EXISTS (SELECT 1 FROM koe.kontraktsfrist f
               JOIN koe.dagmulktsats s WITH (UPDLOCK, HOLDLOCK) ON s.prosjekt_id = f.prosjekt_id AND s.fristtype = f.fristtype
              WHERE f.prosjekt_id = @prosjekt AND f.frist_id = @frist_id AND f.fristtype <> @fristtype)
     AND EXISTS (SELECT 1 FROM koe.prosjekt_med_saker WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt)
    THROW 52099, N'Prosjektet har saker, så typen til en frist med registrert sats kan ikke endres', 1;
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
    INSERT koe.kontraktsfrist (prosjekt_id, frist_id, nummer, navn, dato, fristtype, dagmulktbelagt, delens_verdi)
    VALUES (@prosjekt, @frist_id, @nummer, @navn, @dato, @fristtype, @dagmulktbelagt, @delens_verdi);
  END
  ELSE
  BEGIN
    UPDATE koe.kontraktsfrist
       SET nummer = @nummer, navn = @navn, dato = @dato, fristtype = @fristtype,
           dagmulktbelagt = @dagmulktbelagt, delens_verdi = @delens_verdi
     WHERE prosjekt_id = @prosjekt AND frist_id = @frist_id;
  END
  COMMIT;
  SELECT @frist_id AS frist_id;
END
GO

CREATE OR ALTER PROCEDURE koe_drift.kontraktsfrister
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WHERE id = @prosjekt)
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  SELECT kontraktssum FROM koe.kontraktssum WHERE prosjekt_id = @prosjekt;
  SELECT fristtype, promille, minstebeloep, beloep_per_dag FROM koe.dagmulktsats WHERE prosjekt_id = @prosjekt;
  SELECT * FROM koe.kontraktsfristene(@prosjekt) ORDER BY frist_id;
END
GO

CREATE OR ALTER PROCEDURE koe_api.kontraktsfrister
AS
BEGIN
  SET NOCOUNT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Fristene leses bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @leser bit = IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.medlem(@prosjekt)), 1, 0);
  SELECT kontraktssum FROM koe.kontraktssum WHERE prosjekt_id = @prosjekt AND @leser = 1;
  SELECT fristtype, promille, minstebeloep, beloep_per_dag FROM koe.dagmulktsats
   WHERE prosjekt_id = @prosjekt AND @leser = 1;
  SELECT * FROM koe.kontraktsfristene(@prosjekt) WHERE @leser = 1 ORDER BY frist_id;
END
GO

-- Som i `20261222170000_kontraktsforkortelse.sql`, med satsene for dagmulkten.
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
  SELECT prosjekt_id AS prosjekt, fristtype, promille, minstebeloep, beloep_per_dag FROM koe.dagmulktsats;
END
GO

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
