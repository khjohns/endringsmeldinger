CREATE OR ALTER FUNCTION koe.topicboard_godtatt(
  @prosjekt nvarchar(4000), @catenda_prosjekt uniqueidentifier, @board nvarchar(4000))
RETURNS bit
AS
BEGIN
  IF koe.er_uuid(@board) = 1 AND EXISTS (
      SELECT 1 FROM koe_sikkerhet.prosjekt_med_topicboard(@catenda_prosjekt, TRY_CONVERT(uniqueidentifier, @board))
       WHERE prosjekt_id = @prosjekt)
    RETURN 1;
  RETURN 0;
END
