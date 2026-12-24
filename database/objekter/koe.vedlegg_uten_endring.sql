-- To endringer er lov: bindingen, `bundet_av_event_id` fra NULL til en hendelse, og
-- slettingen av innholdet i et bundet vedlegg når vedleggets dokument er kvittert (LV-U12). Alle
-- andre endringer kaster, også de to i samme setning.
CREATE OR ALTER TRIGGER koe.vedlegg_uten_endring ON koe.vedlegg INSTEAD OF UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF UPDATE(vedlegg_id) OR UPDATE(prosjekt_id) OR UPDATE(sak_id) OR UPDATE(filnavn)
     OR UPDATE(stoerrelse) OR UPDATE(innhold_sha256) OR UPDATE(lastet_opp_av)
     OR UPDATE(lastet_opp_side) OR UPDATE(lastet_opp_team) OR UPDATE(lastet_opp)
     OR (UPDATE(innhold) AND UPDATE(bundet_av_event_id))
     OR (UPDATE(bundet_av_event_id) AND EXISTS (
           SELECT 1 FROM inserted i JOIN deleted d ON d.vedlegg_id = i.vedlegg_id
            WHERE d.bundet_av_event_id IS NOT NULL OR i.bundet_av_event_id IS NULL))
     OR (UPDATE(innhold) AND EXISTS (
           SELECT 1 FROM inserted i
            WHERE i.innhold IS NOT NULL OR i.bundet_av_event_id IS NULL
               OR NOT EXISTS (SELECT 1 FROM koe.vedleggskvittering k
                               WHERE k.vedlegg_id = i.vedlegg_id AND k.operasjon = N'dokument')))
    THROW 51001, N'Et vedlegg endres ikke', 1;
  IF UPDATE(bundet_av_event_id)
    UPDATE v SET bundet_av_event_id = i.bundet_av_event_id
      FROM koe.vedlegg v JOIN inserted i ON i.vedlegg_id = v.vedlegg_id;
  ELSE IF UPDATE(innhold)
    UPDATE v SET innhold = NULL
      FROM koe.vedlegg v JOIN inserted i ON i.vedlegg_id = v.vedlegg_id;
END
