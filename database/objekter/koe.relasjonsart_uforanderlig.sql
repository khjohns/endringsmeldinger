CREATE OR ALTER TRIGGER koe.relasjonsart_uforanderlig ON koe.relasjonsart INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Relasjonsarten endres og slettes ikke', 1;
END
