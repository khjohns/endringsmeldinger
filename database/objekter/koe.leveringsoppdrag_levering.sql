-- Et oppdrag uten Catenda-prosjekt har ingen topic å skrive kommentaren på.
CREATE OR ALTER TRIGGER koe.leveringsoppdrag_levering ON koe.leveringsoppdrag AFTER INSERT AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.jobb (jobbtype, sak_id, prosjekt_id, catenda_project_id, leveringsoppdrag_id, neste_forsoek)
  SELECT t.jobbtype, i.sak_id, i.prosjekt_id,
         TRY_CAST(JSON_VALUE(i.innhold, '$.maal.catenda_project_id') AS uniqueidentifier), i.id,
         DATETRUNC(millisecond, SYSUTCDATETIME())
    FROM inserted i
   CROSS JOIN (VALUES (N'levering'), (N'brevkommentar')) t (jobbtype)
   WHERE (t.jobbtype = N'brevkommentar' AND JSON_VALUE(i.innhold, '$.maal.catenda_project_id') IS NOT NULL)
      OR (t.jobbtype = N'levering'
          AND (JSON_QUERY(i.innhold, '$.dokument') IS NOT NULL
               OR EXISTS (SELECT 1 FROM koe.brevets_vedlegg(i.innhold))));
END
