-- Oppfølgingen av vedleggsleveringen og tegnklassen (#877).
--
-- Punkt 18: vilkåret «vedlegget er bundet i jobbens sak og prosjekt» står i én funksjon,
-- `koe.bundet_vedlegg`, som `koe_api.vedlegg_i_levering`, `koe_api.vedleggsinnhold`,
-- `koe_api.kvitter_vedlegg` og `koe_api.kvitter_levering` leser. `vedleggsinnhold`
-- krevde ikke `bundet_av_event_id IS NOT NULL`; nå gir den ikke innholdet til et vedlegg
-- som ikke er bundet. Prosedyrene og funksjonen har samme eier, så `koe_jobbkjoerer`
-- trenger ingen rett på funksjonen, som for `koe.brevets_vedlegg`.
--
-- #889 punkt 3: prosedyrene som skriver en kvittering eller en topic, prøver «tom» med
-- `DATALENGTH`, som skrankene (`20261020070000_tom_og_tegnklasse.sql`). En ID av bare
-- mellomrom gir da 547 på tegnklassen, ikke 51422.
--
-- #889 punkt 1: `koe.vedleggskvittering.catenda_id` får tegnklassen i stedet for
-- RTRIM-kontrollen, som `koe.leveringskvittering.catenda_id`.
--
-- #889 punkt 7: `koe.sak_catenda_topic.catenda_board_id` får tegnklassen. Skriverne
-- skriver bare en UUID med små bokstaver.

CREATE OR ALTER FUNCTION koe.bundet_vedlegg (@vedlegg_id uniqueidentifier, @sak_id nvarchar(36), @prosjekt_id nvarchar(100))
RETURNS TABLE
AS
RETURN
  SELECT v.vedlegg_id, v.innhold
    FROM koe.vedlegg v
   WHERE v.vedlegg_id = @vedlegg_id AND v.sak_id = @sak_id AND v.prosjekt_id = @prosjekt_id
     AND v.bundet_av_event_id IS NOT NULL;
