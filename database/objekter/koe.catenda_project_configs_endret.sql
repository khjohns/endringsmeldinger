-- Driften setter koblingen med UPDATE; tidspunktet følger endringen (#618).
CREATE OR ALTER TRIGGER koe.catenda_project_configs_endret
ON koe.catenda_project_configs
AFTER UPDATE
AS
BEGIN
  SET NOCOUNT ON;
  IF UPDATE(updated_at) RETURN;
  UPDATE c SET updated_at = SYSUTCDATETIME()
    FROM koe.catenda_project_configs c
    JOIN inserted i ON i.internal_project_id = c.internal_project_id;
END
