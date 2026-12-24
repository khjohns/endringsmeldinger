-- `@lest` er JSON med feltene til fristen som rettes, i formen `@frister` har i `registrer_kontrakt`.
CREATE OR ALTER PROCEDURE koe_drift.sett_kontraktsfrist
  @prosjekt nvarchar(4000),
  @frist_id int,
  @nummer nvarchar(4000),
  @navn nvarchar(4000),
  @dato date,
  @fristtype nvarchar(4000),
  @dagmulktbelagt bit,
  @delens_verdi decimal(15, 2),
  @lest nvarchar(max) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF DATALENGTH(@navn) > 400 OR koe.navn_paa_en_linje(@navn) = 0
    THROW 52076, N'Fristens navn er tomt, over 200 tegn, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF @nummer IS NOT NULL AND (DATALENGTH(@nummer) > 40 OR koe.navn_paa_en_linje(@nummer) = 0)
    THROW 52082, N'Fristens nummer i kontrakten er tomt, over 20 tegn, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF @dato IS NULL OR @dagmulktbelagt IS NULL OR koe.er_fristtype(@fristtype) = 0
    THROW 52077, N'Fristen mangler datoen, om den er en overtakelsesfrist eller en delfrist, eller om den er dagmulktbelagt', 1;
  IF koe.delens_verdi_passer(@fristtype, @dagmulktbelagt, @delens_verdi) = 0
    THROW 52098, N'Verdien av delen må være over 0 og gjelder bare en dagmulktbelagt delfrist', 1;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  IF @frist_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM koe.kontraktsfrist WITH (UPDLOCK, HOLDLOCK)
                                          WHERE prosjekt_id = @prosjekt AND frist_id = @frist_id)
    THROW 52080, N'Prosjektet har ingen frist med den ID-en', 1;
  IF @frist_id IS NOT NULL AND NOT EXISTS (
    SELECT nummer, navn, CONVERT(date, dato, 23), fristtype, dagmulktbelagt, delens_verdi
      FROM koe.kontraktsfristene(@prosjekt) WHERE frist_id = @frist_id
    INTERSECT
    SELECT *
      FROM OPENJSON(@lest) WITH (
             nummer nvarchar(max), navn nvarchar(max), dato date, fristtype nvarchar(max), dagmulktbelagt bit,
             delens_verdi decimal(15, 2)))
    THROW 52097, N'Fristen er endret etter at den ble lest', 1;
  -- En annen type gir fristen en annen sats, så den samme sperren gjelder som i `sett_dagmulktsatser`.
  IF EXISTS (SELECT 1 FROM koe.kontraktsfrist f
               JOIN koe.dagmulktsats s WITH (UPDLOCK, HOLDLOCK) ON s.prosjekt_id = f.prosjekt_id AND s.fristtype = f.fristtype
              WHERE f.prosjekt_id = @prosjekt AND f.frist_id = @frist_id AND f.fristtype <> @fristtype)
     AND EXISTS (SELECT 1 FROM koe.prosjekt_med_saker WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt)
    THROW 52099, N'Prosjektet har saker, så typen til en frist med registrert sats kan ikke endres', 1;
  DECLARE @navnet_finnes bit = 0, @nummeret_finnes bit = 0;
  SELECT @navnet_finnes = MAX(IIF(navn = @navn, 1, 0)),
         @nummeret_finnes = MAX(IIF(nummer = @nummer, 1, 0))
    FROM koe.kontraktsfrist WITH (UPDLOCK, HOLDLOCK)
   WHERE prosjekt_id = @prosjekt AND (navn = @navn OR nummer = @nummer)
     AND frist_id IS DISTINCT FROM @frist_id;
  IF @navnet_finnes = 1
    THROW 52079, N'Prosjektet har alt en frist med det navnet', 1;
  IF @nummeret_finnes = 1
    THROW 52083, N'Prosjektet har alt en frist med det nummeret i kontrakten', 1;
  IF @frist_id IS NULL
  BEGIN
    SELECT @frist_id = ISNULL(MAX(frist_id), 0) + 1
      FROM koe.kontraktsfrist WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt;
    INSERT koe.kontraktsfrist (prosjekt_id, frist_id, nummer, navn, dato, fristtype, dagmulktbelagt, delens_verdi)
    VALUES (@prosjekt, @frist_id, @nummer, @navn, @dato, @fristtype, @dagmulktbelagt, @delens_verdi);
  END
  ELSE
  BEGIN
    UPDATE koe.kontraktsfrist
       SET nummer = @nummer, navn = @navn, dato = @dato, fristtype = @fristtype,
           dagmulktbelagt = @dagmulktbelagt, delens_verdi = @delens_verdi
     WHERE prosjekt_id = @prosjekt AND frist_id = @frist_id;
  END
  COMMIT;
  SELECT @frist_id AS frist_id;
END
GO

GRANT EXECUTE ON koe_drift.sett_kontraktsfrist TO koe_driftsrolle;
