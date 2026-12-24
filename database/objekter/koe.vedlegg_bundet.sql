CREATE OR ALTER TRIGGER koe.vedlegg_bundet ON koe.vedlegg AFTER DELETE AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1 FROM deleted WHERE bundet_av_event_id IS NOT NULL)
    THROW 51001, N'Et bundet vedlegg slettes ikke', 1;
END
