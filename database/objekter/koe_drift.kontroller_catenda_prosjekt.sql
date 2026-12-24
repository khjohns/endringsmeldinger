CREATE OR ALTER PROCEDURE koe_drift.kontroller_catenda_prosjekt
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @opptatt nvarchar(100);
  SELECT @opptatt = internal_project_id
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
   WHERE catenda_project_id = @catenda_prosjekt AND internal_project_id <> @prosjekt;
  IF @opptatt IS NULL
    RETURN;
  DECLARE @melding nvarchar(2048);
  SELECT @melding = CONCAT(N'Catenda-prosjektet er i bruk av kontrakten «', COALESCE(k.kontraktsnavn, p.name),
                           N'» med prosjekt-ID-en ', p.id)
    FROM koe.projects p
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
   WHERE p.id = @opptatt;
  -- `THROW` leser et prosenttegn i navnet som en formatkode.
  SET @melding = REPLACE(@melding, N'%', N'%%');
  THROW 52091, @melding, 1;
END
