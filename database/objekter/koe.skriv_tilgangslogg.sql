CREATE OR ALTER PROCEDURE koe.skriv_tilgangslogg
  @hendelse varchar(40),
  @korrelasjon uniqueidentifier = NULL,
  @aktor uniqueidentifier = NULL,
  @prosjekt nvarchar(100) = NULL,
  @beroert_bruker uniqueidentifier = NULL,
  @driftsidentitet sysname = NULL,
  @utfall varchar(16) = 'gjennomfoert',
  @grunn varchar(40) = NULL,
  @forsoekt_subjekt uniqueidentifier = NULL,
  @forsoekt_tenant uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.tilgangslogg
    (hendelse, korrelasjons_id, aktor_id, prosjekt_id, beroert_bruker_id, driftsidentitet, utfall, grunn,
     forsoekt_subjekt, forsoekt_tenant)
  VALUES (@hendelse, @korrelasjon, @aktor, @prosjekt, @beroert_bruker, @driftsidentitet, @utfall, @grunn,
          @forsoekt_subjekt, @forsoekt_tenant);
END
