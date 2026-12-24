-- Projeksjonen slik journalen gir den. Skriveren setter inn fra visningen, og testene
-- sammenlikner tabellen med den.
CREATE OR ALTER VIEW koe.sakrelasjon_fra_journalen AS
SELECT h.event_id, h.sak_id, h.prosjekt_id,
       CAST(JSON_VALUE(h.data, N'$.art') AS nvarchar(40)) AS art,
       CAST(JSON_VALUE(h.data, N'$.fra_sak') AS nvarchar(36)) AS fra_sak_id
  FROM koe.hendelse h
 WHERE h.event_type = N'henvisning_fra_sak';
