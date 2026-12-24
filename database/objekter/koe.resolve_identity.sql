-- Brukeren kjennes igjen på Catenda-ID-en, og e-posten brukes ikke (#3372).

CREATE OR ALTER PROCEDURE koe.resolve_identity
  @provider nvarchar(16), @issuer nvarchar(400), @subject nvarchar(400), @name nvarchar(400),
  @user_id uniqueidentifier OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF DATALENGTH(@provider) <> DATALENGTH(RTRIM(@provider))
     OR DATALENGTH(@issuer) <> DATALENGTH(RTRIM(@issuer))
     OR DATALENGTH(@subject) <> DATALENGTH(RTRIM(@subject))
    THROW 52022, N'Identiteten har mellomrom til slutt', 1;
  BEGIN TRANSACTION;
  SET @user_id = (SELECT user_id FROM koe.app_identities WITH (UPDLOCK, HOLDLOCK)
                   WHERE provider = @provider AND issuer = @issuer AND subject = @subject);
  IF @user_id IS NULL
  BEGIN
    SET @user_id = NEWID();
    INSERT koe.app_users (id, name) VALUES (@user_id, ISNULL(@name, N''));
    INSERT koe.app_identities (id, user_id, provider, issuer, subject)
    VALUES (NEWID(), @user_id, @provider, @issuer, @subject);
  END
  ELSE
    UPDATE koe.app_users
       SET name = ISNULL(NULLIF(@name, N''), name)
     WHERE id = @user_id;
  COMMIT;
END
