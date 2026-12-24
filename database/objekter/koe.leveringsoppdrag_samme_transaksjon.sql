-- Oppdraget godtas bare i transaksjonen og skrivingen som lagret brevet, så det
-- ikke kan legges til et lagret brev. Radsikkerheten filtrerer også `inserted`;
-- uten kontekst ville en `IF EXISTS` over `inserted` sett null rader og sluppet
-- alt gjennom. Triggeren teller derfor de godkjente radene og sammenlikner med
-- ROWCOUNT_BIG() for setningen, som radsikkerheten ikke påvirker (prøven).
CREATE OR ALTER TRIGGER koe.leveringsoppdrag_samme_transaksjon ON koe.leveringsoppdrag AFTER INSERT AS
BEGIN
  DECLARE @rader bigint = ROWCOUNT_BIG();
  SET NOCOUNT ON;
  IF @rader <> (SELECT COUNT_BIG(*) FROM inserted i
                 WHERE EXISTS (SELECT 1 FROM koe.hendelse h
                                WHERE h.event_id = i.event_id AND h.sak_id = i.sak_id AND h.prosjekt_id = i.prosjekt_id
                                  AND h.transaksjon = CURRENT_TRANSACTION_ID()
                                  AND h.skriving = TRY_CAST(SESSION_CONTEXT(N'koe_skriving') AS uniqueidentifier)))
    THROW 51002, N'Et leveringsoppdrag kan ikke legges til et lagret brev', 1;
END
