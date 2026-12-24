CREATE OR ALTER PROCEDURE koe_api.avslutt_forsoek
  @jobb uniqueidentifier, @lease uniqueidentifier, @startet datetime2(3), @naa datetime2(3),
  @utfall nvarchar(20), @melding nvarchar(400)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  INSERT koe.jobbforsoek (forsoek_id, jobb_id, startet, avsluttet, utfall, melding)
  VALUES (@lease, @jobb, @startet, @naa, @utfall, @melding);
  UPDATE koe.jobb
     SET tilstand = CASE
                      WHEN @utfall = N'utfoert' THEN N'utfoert'
                      WHEN @utfall = N'feilet' AND antall_forsoek < 24 THEN N'venter'
                      ELSE N'parkert'
                    END,
         neste_forsoek = IIF(@utfall = N'utfoert', neste_forsoek,
                             koe.neste_forsoek_etter(antall_forsoek, @naa)),
         lease = NULL, lease_startet = NULL, lease_utloeper = NULL, siste_forsoek = @lease
   WHERE jobb_id = @jobb;
END
