-- Tallene drift ser før kontrakten gjøres inaktiv (DL-U20). Hver prosedyre gir bare et antall, og
-- kjører som brukeren predikatene alt slipper til radene, så ingen predikater åpnes for drift.
CREATE OR ALTER PROCEDURE koe_drift.antall_svar_til_godkjenning
  @prosjekt nvarchar(4000),
  @antall int OUTPUT
WITH EXECUTE AS N'koe_godkjenneroppslag'
AS
BEGIN
  SET NOCOUNT ON;
  SELECT @antall = COUNT(*)
    FROM koe.godkjenningspakke p
   WHERE p.prosjekt_id = @prosjekt
     AND EXISTS (SELECT 1 FROM koe_sikkerhet.aapen_pakke(p.pakke_id));
END
