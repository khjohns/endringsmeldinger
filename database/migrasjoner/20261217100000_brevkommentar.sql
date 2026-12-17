-- Kommentaren på sakens topic når et brev er levert eller lagt til (#1444, #1175).
--
-- Kommentaren er en beskjed på topicen og ikke kanalen brevet sendes på (OV-U123 punkt 1). Den
-- skrives etter at leveringen er utført, eller med en gang når brevet ikke har noe å levere, og
-- først når saken har en topic. En levering som er parkert eller stanset, gir ingen kommentar.
-- Brev skrevet før denne fila ble anvendt, får ingen kommentar, så topicene i et prosjekt
-- som er i bruk, ikke får én kommentar for hvert brev på en gang.
--
-- Som kommentarene i innboksen (`20261020140000_innkommende_forsoek_og_kommentar.sql`): et forsøk
-- uten utfall lagres i `koe.brevkommentar_forsoek`, og brevet venter før neste forsøk, lenger for
-- hvert forsøk (30 s, dobbelt for hvert, høyst en time). Kvitteringen står i `koe.brevkommentar`.
CREATE TABLE koe.brevkommentar_forsoek (
  id bigint IDENTITY(1, 1) NOT NULL CONSTRAINT brevkommentar_forsoek_pk PRIMARY KEY,
  leveringsoppdrag_id uniqueidentifier NOT NULL
    CONSTRAINT brevkommentar_forsoek_oppdrag REFERENCES koe.leveringsoppdrag (id),
  melding nvarchar(400) NULL,
  forsoekt datetime2(3) NOT NULL
    CONSTRAINT brevkommentar_forsoek_forsoekt DEFAULT DATETRUNC(millisecond, SYSUTCDATETIME())
);
CREATE INDEX brevkommentar_forsoek_oppdrag
  ON koe.brevkommentar_forsoek (leveringsoppdrag_id, forsoekt);
GO

CREATE TRIGGER koe.brevkommentar_forsoek_uforanderlig ON koe.brevkommentar_forsoek INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Et forsøk på kommentaren endres ikke', 1;
END
GO

CREATE TABLE koe.brevkommentar (
  leveringsoppdrag_id uniqueidentifier NOT NULL CONSTRAINT brevkommentar_pk PRIMARY KEY
    CONSTRAINT brevkommentar_oppdrag REFERENCES koe.leveringsoppdrag (id),
  -- Én kommentar hører til ett brev, også når to kjørere finner samme kommentar samtidig.
  kommentar_id nvarchar(100) NOT NULL CONSTRAINT brevkommentar_en_per_kommentar UNIQUE,
  skrevet datetime2(3) NOT NULL
    CONSTRAINT brevkommentar_skrevet DEFAULT DATETRUNC(millisecond, SYSUTCDATETIME()),
  CONSTRAINT brevkommentar_id_tom CHECK (kommentar_id <> N''),
  CONSTRAINT brevkommentar_id_tegnklasse
    CHECK (NOT kommentar_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%')
);
GO

CREATE TRIGGER koe.brevkommentar_uforanderlig ON koe.brevkommentar INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'En kommentarkvittering endres ikke', 1;
END
GO

-- Ingen fremmednøkkel viser til tabellene, så vernet stopper TRUNCATE (#582).
ALTER TABLE koe.toemmingsvern ADD brevkommentar_forsoek_id bigint NULL,
  brevkommentar_id uniqueidentifier NULL;
GO

ALTER TABLE koe.toemmingsvern ADD
  CONSTRAINT toemmingsvern_brevkommentar_forsoek
    FOREIGN KEY (brevkommentar_forsoek_id) REFERENCES koe.brevkommentar_forsoek (id),
  CONSTRAINT toemmingsvern_brevkommentar
    FOREIGN KEY (brevkommentar_id) REFERENCES koe.brevkommentar (leveringsoppdrag_id);
GO

-- To brev kan få samme tekst, som to registreringer samme dag. Kommentarene som er kvittert for
-- andre brev i saken, følger med, så gjenfinningen ikke kvitterer en av dem for dette brevet.
-- Det eldste brevet som skal ha en kommentar og ikke har en kvittering, og som ikke venter etter
-- et forsøk, med topicen, innholdet i oppdraget og dokumentet brevet er lastet opp som. `@naa` er basens klokke når den mangler;
-- testene flytter den fram.
CREATE PROCEDURE koe_api.neste_brevkommentar
  @naa datetime2(3) = NULL
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET @naa = ISNULL(@naa, SYSUTCDATETIME());
  DECLARE @fra datetime2(3) = ISNULL(
    (SELECT anvendt FROM koe_migrering.historikk WHERE versjon = '20261217100000'),
    CAST('0001-01-01' AS datetime2(3)));
  SELECT TOP (1) LOWER(CONVERT(nvarchar(36), o.id)) AS id, o.prosjekt_id, o.sak_id, o.innhold,
         t.catenda_board_id, t.catenda_topic_id, d.catenda_id AS dokument_id,
         JSON_VALUE(o.innhold, '$.maal.catenda_project_id') AS catenda_project_id,
         JSON_VALUE(o.innhold, '$.maal.library_id') AS library_id,
         (SELECT k.kommentar_id FROM koe.brevkommentar k
            JOIN koe.leveringsoppdrag l ON l.id = k.leveringsoppdrag_id
           WHERE l.sak_id = o.sak_id AND l.prosjekt_id = o.prosjekt_id
             FOR JSON PATH) AS kvitterte_kommentarer
    FROM koe.leveringsoppdrag o
    JOIN koe.sak_catenda_topic t ON t.sak_id = o.sak_id AND t.prosjekt_id = o.prosjekt_id
    LEFT JOIN koe.leveringskvittering d ON d.leveringsoppdrag_id = o.id AND d.operasjon = N'dokument'
   CROSS APPLY (SELECT COUNT(*) AS antall, MAX(forsoekt) AS siste
                  FROM koe.brevkommentar_forsoek
                 WHERE leveringsoppdrag_id = o.id) f
   WHERE o.opprettet >= @fra
     AND NOT EXISTS (SELECT 1 FROM koe.brevkommentar k WHERE k.leveringsoppdrag_id = o.id)
     AND NOT EXISTS (SELECT 1 FROM koe.jobb j
                      WHERE j.leveringsoppdrag_id = o.id AND j.tilstand <> N'utfoert')
     AND (f.antall = 0
          OR f.siste <= DATEADD(second, -IIF(f.antall >= 8, 3600, 30 * POWER(2, f.antall - 1)), @naa))
   ORDER BY o.opprettet, o.id;
END
GO

CREATE PROCEDURE koe_api.registrer_brevkommentar_forsoek
  @leveringsoppdrag_id uniqueidentifier,
  @melding nvarchar(400)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.brevkommentar_forsoek (leveringsoppdrag_id, melding)
  VALUES (@leveringsoppdrag_id, @melding);
END
GO

CREATE PROCEDURE koe_api.kvitter_brevkommentar
  @leveringsoppdrag_id uniqueidentifier,
  @kommentar_id nvarchar(100)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.brevkommentar (leveringsoppdrag_id, kommentar_id)
  SELECT @leveringsoppdrag_id, @kommentar_id
   WHERE NOT EXISTS (
     SELECT 1 FROM koe.brevkommentar WITH (UPDLOCK, HOLDLOCK)
      WHERE leveringsoppdrag_id = @leveringsoppdrag_id);
END
GO

GRANT EXECUTE ON koe_api.neste_brevkommentar TO koe_runtime;
GRANT EXECUTE ON koe_api.registrer_brevkommentar_forsoek TO koe_runtime;
GRANT EXECUTE ON koe_api.kvitter_brevkommentar TO koe_runtime;
GO
