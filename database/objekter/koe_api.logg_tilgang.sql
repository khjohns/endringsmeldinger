CREATE OR ALTER PROCEDURE koe_api.logg_tilgang
  @hendelse varchar(40),
  @korrelasjon uniqueidentifier,
  @grunn varchar(40) = NULL,
  @aktor uniqueidentifier = NULL,
  @prosjekt nvarchar(100) = NULL,
  @forsoekt_subjekt uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  IF @hendelse IS NULL OR @hendelse COLLATE Latin1_General_100_BIN2_UTF8 NOT IN
      ('innlogging_catenda', 'autorisasjon') OR @korrelasjon IS NULL
    THROW 52069, N'Ugyldig hendelse eller manglende korrelasjon for tilgangsloggen', 1;
  EXEC koe.skriv_tilgangslogg @hendelse, @korrelasjon, @aktor, @prosjekt,
    @utfall = 'avvist', @grunn = @grunn,
    @forsoekt_subjekt = @forsoekt_subjekt;
END
GO

GRANT EXECUTE ON koe_api.logg_tilgang TO koe_runtime;
