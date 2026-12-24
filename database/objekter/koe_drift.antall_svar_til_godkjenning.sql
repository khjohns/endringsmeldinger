-- Tallene drift ser før kontrakten gjøres inaktiv (DL-U20). Hver prosedyre gir bare et antall, og
-- kjører som brukeren predikatene alt slipper til radene, så ingen predikater åpnes for drift.
-- En pakke er åpen som i `koe_api.ventende_pakker`.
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
     AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                      WHERE h.pakke_id = p.pakke_id AND h.handling <> N'godkjent')
     AND EXISTS (SELECT 1 FROM koe.godkjenningssteg s
                  WHERE s.pakke_id = p.pakke_id
                    AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                                     WHERE h.pakke_id = s.pakke_id AND h.steg = s.steg
                                       AND h.handling = N'godkjent'));
END
