-- Leasen som gjelder, låst for kvitteringen. Kastes 54001 når den er utløpt, ukjent
-- eller gjelder en annen jobbtype. Kalles bare fra prosedyrene for løkka, i deres
-- transaksjon.
CREATE OR ALTER PROCEDURE koe_api.laas_lease
  @lease uniqueidentifier, @jobbtype nvarchar(40), @naa datetime2(3),
  @jobb uniqueidentifier OUTPUT, @startet datetime2(3) OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  SELECT @jobb = NULL, @startet = NULL;
  SELECT @jobb = jobb_id, @startet = lease_startet
    FROM koe.jobb WITH (UPDLOCK, ROWLOCK)
   WHERE lease = @lease AND lease_utloeper > @naa AND (@jobbtype IS NULL OR jobbtype = @jobbtype);
  IF @jobb IS NULL
    THROW 54001, N'Leasen gjelder ikke', 1;
END
