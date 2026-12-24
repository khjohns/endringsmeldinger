-- En relasjon godtas bare når den er det henvisningsraden i samme transaksjon og skriving gir.
-- Som `koe.leveringsoppdrag_samme_transaksjon` telles de godkjente radene mot ROWCOUNT_BIG(),
-- fordi radsikkerheten også filtrerer `inserted`.
CREATE OR ALTER TRIGGER koe.sakrelasjon_fra_henvisningen ON koe.sakrelasjon AFTER INSERT AS
BEGIN
  DECLARE @rader bigint = ROWCOUNT_BIG();
  SET NOCOUNT ON;
  IF @rader <> (SELECT COUNT_BIG(*) FROM inserted i
                 WHERE EXISTS (SELECT 1 FROM koe.sakrelasjon_fra_journalen j
                                JOIN koe.hendelse h ON h.event_id = j.event_id
                                WHERE j.event_id = i.event_id AND j.sak_id = i.sak_id
                                  AND j.prosjekt_id = i.prosjekt_id AND j.art = i.art
                                  AND j.fra_sak_id = i.fra_sak_id
                                  AND h.transaksjon = CURRENT_TRANSACTION_ID()
                                  AND h.skriving = TRY_CAST(SESSION_CONTEXT(N'koe_skriving') AS uniqueidentifier)))
    THROW 51002, N'En relasjon kan bare skrives sammen med henvisningsraden', 1;
END
