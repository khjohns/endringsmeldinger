CREATE OR ALTER FUNCTION koe.kontraktsfristene(@prosjekt nvarchar(4000))
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
  SELECT frist_id, nummer, navn, CONVERT(nchar(10), dato, 23) AS dato, fristtype, dagmulktbelagt, delens_verdi
    FROM koe.kontraktsfrist WHERE prosjekt_id = @prosjekt;
