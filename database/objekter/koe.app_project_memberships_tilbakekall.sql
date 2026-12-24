-- Sesjonene til en bruker som har mistet det siste aktive medlemskapet. En bruker
-- som aldri har hatt et, som godkjenneren uten medlemskap (GFK-U9), berøres ikke.
CREATE OR ALTER TRIGGER koe.app_project_memberships_tilbakekall ON koe.app_project_memberships
AFTER UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  DELETE s FROM koe.app_sessions s
   WHERE s.user_id IN (SELECT user_id FROM deleted WHERE active = 1)
     AND NOT EXISTS (SELECT 1 FROM koe.app_project_memberships m
                      WHERE m.user_id = s.user_id AND m.active = 1);
END
