CREATE OR ALTER FUNCTION koe.dagmulktsatser_fra(@satser nvarchar(max))
RETURNS TABLE AS
RETURN
  SELECT fristtype, promille, minstebeloep, beloep_per_dag
    FROM OPENJSON(@satser) WITH (fristtype nvarchar(4000), promille decimal(9, 4), minstebeloep decimal(15, 2),
                                 beloep_per_dag decimal(15, 2));
