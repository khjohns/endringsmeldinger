-- Kvitteringen godtas bare i transaksjonen som lagret brevet, for brevets aktør, så
-- den ikke kan legges til et lagret brev. Tellingen mot ROWCOUNT_BIG() er som i
-- `koe.leveringsoppdrag_samme_transaksjon`.
CREATE OR ALTER TRIGGER koe.kvittering_samme_transaksjon ON koe.kvittering AFTER INSERT AS
BEGIN
  DECLARE @rader bigint = ROWCOUNT_BIG();
  SET NOCOUNT ON;
  IF @rader <> (SELECT COUNT_BIG(*) FROM inserted i
                 WHERE EXISTS (SELECT 1 FROM koe.hendelse h
                                WHERE h.event_id = i.event_id AND h.sak_id = i.sak_id AND h.prosjekt_id = i.prosjekt_id
                                  AND h.aktor_id = i.aktor_id AND h.transaksjon = CURRENT_TRANSACTION_ID()))
    THROW 51002, N'En kvittering kan ikke legges til et lagret brev', 1;
END
