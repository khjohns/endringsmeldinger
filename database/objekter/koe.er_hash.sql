-- 1 når `@hash` er 64 små heksadesimale tegn. `DATALENGTH` fordi `=` og `LEN`
-- ser bort fra mellomrom til slutt.
CREATE OR ALTER FUNCTION koe.er_hash (@hash nvarchar(4000))
RETURNS bit
AS
BEGIN
  RETURN CASE
    WHEN @hash IS NOT NULL AND DATALENGTH(@hash) = 128
      AND @hash COLLATE Latin1_General_100_BIN2_UTF8 NOT LIKE N'%[^0-9a-f]%' THEN 1
    ELSE 0
  END;
END
