-- `@satser` er JSON-listen med satsene i kontrakten, og en type som mangler i den, har ingen sats.
-- `@lest` er listen slik den var da den ble lest, eller NULL når ingenting var registrert.
-- T-2 i BF-54: virkningen for svar til godkjenning er ikke avklart, så en registrert sats står når
-- kontrakten har saker. En sats som mangler, kan registreres.
CREATE OR ALTER PROCEDURE koe_drift.sett_dagmulktsatser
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
