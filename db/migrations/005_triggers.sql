CREATE OR ALTER TRIGGER dbo.TR_app_users_delete
    ON dbo.app_users
    INSTEAD OF DELETE
    AS BEGIN
           SET NOCOUNT ON;
           DELETE dbo.connections
           WHERE  user_id IN (SELECT user_id
                              FROM   deleted);
           DELETE dbo.connection_folders
           WHERE  user_id IN (SELECT user_id
                              FROM   deleted);
           DELETE dbo.app_users
           WHERE  user_id IN (SELECT user_id
                              FROM   deleted);
       END


GO
CREATE OR ALTER TRIGGER dbo.tr_connections_update_audit
    ON dbo.connections
    AFTER UPDATE
    AS BEGIN
           SET NOCOUNT ON;
           INSERT INTO dbo.ConnectionLogs (
               connection_id,
               connection_name,
               old_host,
               new_host,
               old_port,
               new_port,
               modified_by,
               modified_date
           )
           SELECT i.connection_id,
                  i.connection_name,
                  d.host AS old_host,
                  i.host AS new_host,
                  d.port AS old_port,
                  i.port AS new_port,
                  SUSER_SNAME(),
                  GETDATE()
           FROM   inserted AS i
                  INNER JOIN
                  deleted AS d
                  ON i.connection_id = d.connection_id;
       END


GO
CREATE OR ALTER TRIGGER dbo.tr_connections_prevent_weekend_insert
    ON dbo.connections
    INSTEAD OF INSERT
    AS BEGIN
           SET NOCOUNT ON;
           DECLARE @dw AS INT = DATEPART(dw, GETDATE());
           IF (@dw = 1
               OR @dw = 7)
               BEGIN
                   INSERT INTO dbo.ConnectionSecurityAudit (
                       attempted_name,
                       attempted_host,
                       attempted_by,
                       attempt_date,
                       day_of_week_num,
                       reason
                   )
                   SELECT connection_name,
                          host,
                          SUSER_SNAME(),
                          GETDATE(),
                          @dw,
                          N'Спроба створення підключення у вихідний день заблокована'
                   FROM   inserted;
                   RAISERROR (N'Помилка безпеки: створення нових підключень заборонено у суботу та неділю!', 16, 1);
                   RETURN;
               END
           INSERT INTO dbo.connections (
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
           SELECT connection_folder_id,
                  user_id,
                  connection_name,
                  host,
                  port,
                  db_name,
                  db_user,
                  db_password_encrypted,
                  ssl_mode
           FROM   inserted;
       END


GO
CREATE OR ALTER TRIGGER dbo.tr_connections_copy_every_third
    ON dbo.connections
    AFTER UPDATE
    AS BEGIN
           SET NOCOUNT ON;
           IF UPDATE (port)
               BEGIN
                   WITH NumberedUpdatedRows
                   AS   (SELECT i.connection_id,
                                i.connection_name,
                                d.port AS old_port,
                                i.port AS new_port,
                                i.host,
                                i.db_name,
                                GETDATE() AS updated_at,
                                ROW_NUMBER() OVER (ORDER BY i.connection_id ASC) AS RowNum
                         FROM   inserted AS i
                                INNER JOIN
                                deleted AS d
                                ON i.connection_id = d.connection_id
                         WHERE  i.port != d.port)
                   INSERT INTO dbo.Connections_Copy (
                       connection_id,
                       connection_name,
                       old_port,
                       new_port,
                       host,
                       db_name,
                       updated_at
                   )
                   SELECT connection_id,
                          connection_name,
                          old_port,
                          new_port,
                          host,
                          db_name,
                          updated_at
                   FROM   NumberedUpdatedRows
                   WHERE  RowNum % 3 = 0;
               END
       END