-- Som i `20261218100000_hentemerke.sql`, og lista over teamene hentes på nytt (DL-U17 punkt 9).
CREATE OR ALTER TRIGGER koe.catenda_project_configs_kobling_endret
ON koe.catenda_project_configs
AFTER UPDATE, DELETE
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @naa datetime2(3) = CAST(DATETRUNC(millisecond, SYSUTCDATETIME()) AS datetime2(3));
  DECLARE @merke bigint;
  DECLARE @endret TABLE (prosjekt nvarchar(100) NOT NULL PRIMARY KEY);
  INSERT @endret (prosjekt)
  SELECT d.internal_project_id
    FROM deleted d
    LEFT JOIN inserted i ON i.internal_project_id = d.internal_project_id
   WHERE i.internal_project_id IS NULL
      OR i.catenda_project_id <> d.catenda_project_id
      OR i.is_active <> d.is_active
  UNION
  SELECT i.internal_project_id
    FROM inserted i
    LEFT JOIN deleted d ON d.internal_project_id = i.internal_project_id
   WHERE d.internal_project_id IS NULL;
  IF NOT EXISTS (SELECT 1 FROM @endret) RETURN;
  SET @merke = NEXT VALUE FOR koe.hentemerke;

  UPDATE m
     SET active = 0, deactivated_at = @naa, deaktivert_hentemerke = @merke, updated_at = SYSUTCDATETIME()
    FROM koe.app_project_memberships m
    JOIN @endret e ON e.prosjekt = m.project_id;

  UPDATE s
     SET catenda_project_id = NULL, synced_at = @naa, hentemerke_foer = @merke,
         hentemerke_etter = @merke, updated_at = SYSUTCDATETIME()
    FROM koe.app_membership_sync s
    JOIN @endret e ON e.prosjekt = s.project_id;
  INSERT koe.app_membership_sync (project_id, catenda_project_id, synced_at, hentemerke_foer, hentemerke_etter)
  SELECT e.prosjekt, NULL, @naa, @merke, @merke
    FROM @endret e
   WHERE EXISTS (SELECT 1 FROM koe.projects p WHERE p.id = e.prosjekt)
     AND NOT EXISTS (SELECT 1 FROM koe.app_membership_sync s WHERE s.project_id = e.prosjekt);

  DELETE m FROM koe.teammedlem m JOIN @endret e ON e.prosjekt = m.prosjekt_id;
  DELETE l FROM koe.teamliste l JOIN @endret e ON e.prosjekt = l.prosjekt_id;
  UPDATE h
     SET forsoekt = NULL, feilet = 0, fullstendig = 0, koblingsmerke = @merke
    FROM koe.teamhenting h
    JOIN @endret e ON e.prosjekt = h.prosjekt_id;
  INSERT koe.teamhenting (prosjekt_id, forsoekt, feilet, fullstendig, koblingsmerke)
  SELECT e.prosjekt, NULL, 0, 0, @merke
    FROM @endret e
   WHERE EXISTS (SELECT 1 FROM koe.projects p WHERE p.id = e.prosjekt)
     AND NOT EXISTS (SELECT 1 FROM koe.teamhenting h WHERE h.prosjekt_id = e.prosjekt);
END
