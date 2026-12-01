-- #2561: lesestatus per person, utenfor journalen.
-- Lesestatusen skal ikke sperre kobling av en Catenda-identitet til en annen
-- brukerrad. Radsikkerheten krever et aktivt medlemskap for aktøren.
CREATE TABLE koe.brevlesing (
  prosjekt_id nvarchar(100) NOT NULL,
  sak_id nvarchar(36) NOT NULL,
  event_id nvarchar(36) NOT NULL,
  aktor_id uniqueidentifier NOT NULL,
  CONSTRAINT brevlesing_prosjekt_id_tegnklasse
    CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT brevlesing_sak_id_tegnklasse
    CHECK (NOT sak_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT brevlesing_event_id_tegnklasse
    CHECK (NOT event_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT brevlesing_pk PRIMARY KEY (prosjekt_id, sak_id, aktor_id, event_id),
  CONSTRAINT brevlesing_hendelse FOREIGN KEY (event_id, sak_id, prosjekt_id)
    REFERENCES koe.hendelse (event_id, sak_id, prosjekt_id)
);
GO

CREATE FUNCTION koe_sikkerhet.egen_brevlesing(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier
)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.medlem(@prosjekt_id)
 WHERE @aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.egen_brevlesing(prosjekt_id, aktor_id) ON koe.brevlesing,
  ADD BLOCK PREDICATE koe_sikkerhet.egen_brevlesing(prosjekt_id, aktor_id) ON koe.brevlesing AFTER INSERT;
GO

CREATE PROCEDURE koe_api.les_brev
  @sak_id nvarchar(36), @event_id nvarchar(36)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @aktor_id uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  DECLARE @prosjekt_id nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  INSERT koe.brevlesing (prosjekt_id, sak_id, aktor_id, event_id)
    SELECT @prosjekt_id, @sak_id, @aktor_id, @event_id
     WHERE NOT EXISTS (
       SELECT 1 FROM koe.brevlesing WITH (UPDLOCK, HOLDLOCK)
        WHERE prosjekt_id = @prosjekt_id AND sak_id = @sak_id
          AND aktor_id = @aktor_id AND event_id = @event_id
     );
END;
GO

GRANT SELECT ON koe.brevlesing TO koe_runtime;
GRANT EXECUTE ON koe_api.les_brev TO koe_runtime;
