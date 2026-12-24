-- Når det neste forsøket tidligst starter etter `@antall` forsøk, regnet fra `@fra`: etter 30 s,
-- dobbelt så lenge for hvert forsøk, og høyst en time.
CREATE OR ALTER FUNCTION koe.neste_forsoek_etter (@antall int, @fra datetime2(3))
RETURNS datetime2(3)
WITH SCHEMABINDING
AS
BEGIN
  RETURN DATEADD(second, IIF(@antall >= 8, 3600, 30 * POWER(2, @antall - 1)), @fra);
END
