-- Sletter et vedlegg uten sak som teamet i konteksten har lastet opp. Gir `slettet` 0 når
-- det ikke finnes, er flyttet til en sak eller ikke er synlig for teamet.
CREATE OR ALTER PROCEDURE koe_api.slett_vedlegg_uten_sak @vedlegg_id uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Vedlegget slettes bare i en transaksjon med konteksten satt', 1;
  DELETE koe.vedlegg_uten_sak WHERE vedlegg_id = @vedlegg_id;
  SELECT @@ROWCOUNT AS slettet;
END
GO

GRANT EXECUTE ON koe_api.slett_vedlegg_uten_sak TO koe_runtime;
