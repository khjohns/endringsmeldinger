-- #1210: et nytt forsøk på en hendelse i innboksen etter en lagret sak gir saken fra
-- kvitteringen, også når koblingen til Catenda er deaktivert, topicboardet byttet eller
-- hendelsen er en endring av topicen. `koe_api.kvittert_sak` krever at forfatteren er et
-- aktivt medlem, og triggeren på koblingen deaktiverer medlemskapene.
--
-- `koe_api.innboksens_sak` kjører som en egen bruker uten innlogging, `koe_innboksoppslag`,
-- som filterpredikatet på `koe.kvittering` slipper gjennom. Ingen annen vei kan bli den
-- brukeren uten IMPERSONATE, som for `koe_grenseoppslag` (`20261022190000_grenseoppslag.sql`),
-- og kjøretiden har bare EXECUTE på prosedyren. Prosedyren gir bare kvitteringen med
-- kommando-ID-en og summen serveren lager av hendelsen i innboksen, og bare i et prosjekt
-- med en kobling, aktiv eller ikke, til Catenda-prosjektet fra webhooken. Prosjektet tas
-- fra kvitteringen, aldri fra kalleren.

CREATE USER koe_innboksoppslag WITHOUT LOGIN;
GO

CREATE FUNCTION koe_sikkerhet.innboksoppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE USER_NAME() = N'koe_innboksoppslag';
GO

CREATE FUNCTION koe_sikkerhet.medlem_grenseoppslag_eller_innboksoppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.medlem_eller_grenseoppslag(@prosjekt_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.innboksoppslag(@prosjekt_id);
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  DROP FILTER PREDICATE ON koe.kvittering;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.medlem_grenseoppslag_eller_innboksoppslag(prosjekt_id) ON koe.kvittering;
GO

CREATE PROCEDURE koe_api.innboksens_sak
  @catenda_prosjekt uniqueidentifier,
  @kommando_id nvarchar(4000),
  @kommando_sha256 nvarchar(4000)
WITH EXECUTE AS N'koe_innboksoppslag'
AS
BEGIN
  SET NOCOUNT ON;
  IF koe.er_uuid(@kommando_id) = 0
    THROW 51422, N'Kommando-ID-en mangler eller er ikke en UUID med små bokstaver', 1;
  IF koe.er_hash(@kommando_sha256) = 0
    THROW 51422, N'Summen for kommandoen er ikke 64 små heksadesimale tegn', 1;
  SELECT TOP (1) k.prosjekt_id, k.sak_id
    FROM koe.kvittering k
   WHERE k.kommando_id = @kommando_id
     AND k.kommando_sha256 = @kommando_sha256
     AND EXISTS (SELECT 1 FROM koe.catenda_project_configs c
                  WHERE c.internal_project_id = k.prosjekt_id
                    AND c.catenda_project_id = @catenda_prosjekt);
END
GO

GRANT EXECUTE ON koe_api.innboksens_sak TO koe_runtime;
GO
