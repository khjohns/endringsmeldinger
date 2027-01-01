-- Arten til henvisningsraden i saken totalentreprenøren opprettet en ny sak fra (#3671, GR-U40
-- punkt 9, VS-U146 punkt 20). Den nye saken har den andre i `opprettet_fra_sak` i `sak_opprettet`.
-- En sak kan ha flere slike rader.
INSERT koe.relasjonsart (art) VALUES (N'ny_sak_opprettet');
