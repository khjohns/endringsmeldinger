-- Lesingen: medlemmene leser også når kontrakten er inaktiv (DL-U17 punkt 10 og designdelen).
CREATE OR ALTER PROCEDURE koe_api.brukerens_prosjekter
  @aktor uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  SELECT p.id, p.organisasjon_id, p.name, p.description, p.created_at, p.is_active
    FROM koe.projects p
   WHERE EXISTS (SELECT 1 FROM koe_sikkerhet.medlemskap(p.id, @aktor))
   ORDER BY p.name, p.id;
END
GO

GRANT EXECUTE ON koe_api.brukerens_prosjekter TO koe_runtime;
