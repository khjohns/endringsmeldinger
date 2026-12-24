-- Partene slik drift og brevet leser dem. `koe_drift.sett_kontraktsparter` sammenligner med det samme.
CREATE OR ALTER FUNCTION koe.partene(@prosjekt nvarchar(4000))
RETURNS TABLE AS
RETURN
  SELECT k.byggherre_navn, k.totalentreprenor_navn, k.kontraktsforkortelse,
         k.kontraktsnavn, k.websak_saksnummer,
         k.byggherre_representant_navn, k.byggherre_representant_stilling,
         k.totalentreprenor_representant_navn, k.totalentreprenor_representant_stilling,
         (SELECT navn, organisasjon FROM koe.kopimottaker
           WHERE prosjekt_id = k.prosjekt_id AND side = N'BH' ORDER BY plass FOR JSON PATH) AS bh_kopiliste,
         (SELECT navn, organisasjon FROM koe.kopimottaker
           WHERE prosjekt_id = k.prosjekt_id AND side = N'TE' ORDER BY plass FOR JSON PATH) AS te_kopiliste,
         koe.partsopplysninger_json(k.prosjekt_id, N'BH') AS bh_opplysninger,
         koe.partsopplysninger_json(k.prosjekt_id, N'TE') AS te_opplysninger
    FROM koe.kontraktsparter k
   WHERE k.prosjekt_id = @prosjekt;
