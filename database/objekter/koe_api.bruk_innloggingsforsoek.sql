-- Bruker forsøket med staten, når nettleseren er den som startet det og
-- forsøket ikke er utløpt: raden slettes og returstien returneres i samme
-- setning, så to samtidige kall ikke begge får den. Ellers ingen rad, og et
-- forsøk med feil nettleser står, som `consume_attempt` i Python.
CREATE OR ALTER PROCEDURE koe_api.bruk_innloggingsforsoek
  @state_hash nvarchar(4000), @nettleser_hash nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF koe.er_hash(@state_hash) = 0 OR koe.er_hash(@nettleser_hash) = 0
    THROW 52050, N'Staten eller nettlesertokenet er ikke en SHA-256 i små heksadesimale tegn', 1;
  DECLARE @state varchar(64) = @state_hash, @nettleser varchar(64) = @nettleser_hash;
  DELETE koe.app_oauth_attempts
  OUTPUT deleted.return_path AS retursti
  WHERE state_hash = @state AND browser_hash = @nettleser
    AND expires_at > SYSUTCDATETIME();
END
GO

GRANT EXECUTE ON koe_api.bruk_innloggingsforsoek TO koe_runtime;
