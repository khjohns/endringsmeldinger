CREATE OR ALTER PROCEDURE koe_drift.kontroller_prosjektnummer
  @samleprosjekt uniqueidentifier,
  @nummer nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @melding nvarchar(2048);
  SELECT @melding = CONCAT(N'Prosjektnummeret er alt registrert på prosjektet «', COALESCE(navn, nummer), N'»')
    FROM koe.samleprosjekt WITH (UPDLOCK, HOLDLOCK)
   WHERE nummernoekkel = N'nr:' + UPPER(@nummer) AND id <> @samleprosjekt;
  IF @melding IS NULL
    RETURN;
  -- `THROW` leser et prosenttegn i navnet som en formatkode.
  SET @melding = REPLACE(@melding, N'%', N'%%');
  THROW 52087, @melding, 1;
END
