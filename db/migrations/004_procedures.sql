CREATE OR ALTER PROCEDURE dbo.usp_CategorizePorts
@TargetUserId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1
                   FROM   dbo.app_users
                   WHERE  user_id = @TargetUserId)
        BEGIN
            THROW 50001, N'Користувача з вказаним ID не знайдено в базі даних.', 1;
        END
    DECLARE @MinPort AS FLOAT, @MaxPort AS FLOAT, @Range AS FLOAT;
    DECLARE @LowThreshold AS FLOAT, @HighThreshold AS FLOAT;
    SELECT @MinPort = MIN(port),
           @MaxPort = MAX(port)
    FROM   dbo.connections
    WHERE  user_id = @TargetUserId;
    IF @MinPort IS NULL
       OR @MaxPort IS NULL
        BEGIN
            THROW 50001, N'У цього користувача відсутні підключення для категоризації портів.', 1;
        END
    SET @Range = @MaxPort - @MinPort;
    IF @Range > 0
        BEGIN
            SET @LowThreshold = @MinPort + (@Range * 0.25);
            SET @HighThreshold = @MaxPort - (@Range * 0.25);
            UPDATE dbo.connections
            SET    connection_name = RTRIM(REPLACE(REPLACE(connection_name, N' HIGH_PORT', N''), N' LOW_PORT', N''))
            WHERE  user_id = @TargetUserId;
            UPDATE dbo.connections
            SET    connection_name = connection_name + N' LOW_PORT'
            WHERE  user_id = @TargetUserId
                   AND port <= @LowThreshold;
            UPDATE dbo.connections
            SET    connection_name = connection_name + N' HIGH_PORT'
            WHERE  user_id = @TargetUserId
                   AND port >= @HighThreshold
                   AND port > @LowThreshold;
        END
    SELECT   connection_id,
             connection_name,
             host,
             port,
             db_name,
             ssl_mode
    FROM     dbo.connections
    WHERE    user_id = @TargetUserId
    ORDER BY connection_id;
END


GO
CREATE OR ALTER PROCEDURE dbo.usp_AddConnection
@UserId INT, @ConnectionFolderId INT=NULL, @ConnectionName NVARCHAR (100), @Host NVARCHAR (255), @Port INT, @DbName NVARCHAR (128), @DbUser NVARCHAR (128), @DbPasswordEncrypted NVARCHAR (255), @SslMode NVARCHAR (50)=N'require'
AS
BEGIN
    SET NOCOUNT ON;
    IF @Port < 1
       OR @Port > 65535
        BEGIN
            THROW 50002, N'Некоректний номер порту: допустимий діапазон значень від 1 до 65535.', 1;
        END
    IF NOT EXISTS (SELECT 1
                   FROM   dbo.app_users
                   WHERE  user_id = @UserId)
        BEGIN
            THROW 50003, N'Вказаного користувача (user_id) не існує в системі.', 1;
        END
    IF @ConnectionFolderId IS NOT NULL
       AND NOT EXISTS (SELECT 1
                       FROM   dbo.connection_folders
                       WHERE  connection_folder_id = @ConnectionFolderId)
        BEGIN
            THROW 50003, N'Вказаної папки підключень (connection_folder_id) не існує.', 1;
        END
    IF EXISTS (SELECT 1
               FROM   dbo.connections
               WHERE  user_id = @UserId
                      AND connection_name = @ConnectionName)
        BEGIN
            THROW 50004, N'Підключення з такою назвою вже існує у цього користувача.', 1;
        END
    INSERT  INTO dbo.connections (
        connection_folder_id,
        user_id,
        connection_name,
        host,
        port,
        db_name,
        db_user,
        db_password_encrypted,
        ssl_mode
    )
    VALUES                       (@ConnectionFolderId, @UserId, @ConnectionName, @Host, @Port, @DbName, @DbUser, @DbPasswordEncrypted, @SslMode);
    SELECT   TOP 1 connection_id,
                   connection_folder_id,
                   user_id,
                   connection_name,
                   host,
                   port,
                   db_name,
                   db_user,
                   ssl_mode
    FROM     dbo.connections
    WHERE    user_id = @UserId
             AND connection_name = @ConnectionName
    ORDER BY connection_id DESC;
END