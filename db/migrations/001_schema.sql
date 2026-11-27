CREATE TABLE dbo.app_users (
    user_id       INT            IDENTITY (1, 1) PRIMARY KEY,
    username      NVARCHAR (50)  NOT NULL UNIQUE,
    password_hash NVARCHAR (255) NOT NULL,
    [role]        NVARCHAR (20)  NOT NULL,
    created_at    DATETIME       DEFAULT GETDATE() NOT NULL
);


GO
CREATE TABLE dbo.connection_folders (
    connection_folder_id INT            IDENTITY (1, 1) PRIMARY KEY,
    user_id              INT            NOT NULL,
    folder_name          NVARCHAR (100) NOT NULL,
    CONSTRAINT FK_connection_folders_user FOREIGN KEY (user_id) REFERENCES dbo.app_users (user_id) ON DELETE NO ACTION ON UPDATE NO ACTION
);


GO
CREATE TABLE dbo.connections (
    connection_id         INT            IDENTITY (1, 1) PRIMARY KEY,
    connection_folder_id  INT            NULL,
    user_id               INT            NOT NULL,
    connection_name       NVARCHAR (100) NOT NULL,
    host                  NVARCHAR (255) NOT NULL,
    port                  INT            NOT NULL,
    db_name               NVARCHAR (128) NOT NULL,
    db_user               NVARCHAR (128) NOT NULL,
    db_password_encrypted NVARCHAR (255) NOT NULL,
    ssl_mode              NVARCHAR (50)  NULL,
    CONSTRAINT FK_connections_folder FOREIGN KEY (connection_folder_id) REFERENCES dbo.connection_folders (connection_folder_id) ON DELETE SET NULL ON UPDATE NO ACTION,
    CONSTRAINT FK_connections_user FOREIGN KEY (user_id) REFERENCES dbo.app_users (user_id) ON DELETE NO ACTION ON UPDATE NO ACTION
);


GO
CREATE TABLE dbo.ConnectionLogs (
    log_id          INT            IDENTITY (1, 1) PRIMARY KEY,
    connection_id   INT            NOT NULL,
    connection_name NVARCHAR (100) NOT NULL,
    old_host        NVARCHAR (255) NULL,
    new_host        NVARCHAR (255) NULL,
    old_port        INT            NULL,
    new_port        INT            NULL,
    modified_by     NVARCHAR (128) DEFAULT SUSER_SNAME() NOT NULL,
    modified_date   DATETIME       DEFAULT GETDATE() NOT NULL
);


GO
CREATE TABLE dbo.ConnectionSecurityAudit (
    audit_id        INT            IDENTITY (1, 1) PRIMARY KEY,
    attempted_name  NVARCHAR (100) NOT NULL,
    attempted_host  NVARCHAR (255) NOT NULL,
    attempted_by    NVARCHAR (128) DEFAULT SUSER_SNAME() NOT NULL,
    attempt_date    DATETIME       DEFAULT GETDATE() NOT NULL,
    day_of_week_num INT            NOT NULL,
    reason          NVARCHAR (255) NOT NULL
);


GO
CREATE TABLE dbo.Connections_Copy (
    copy_id         INT            IDENTITY (1, 1) PRIMARY KEY,
    connection_id   INT            NOT NULL,
    connection_name NVARCHAR (100) NOT NULL,
    old_port        INT            NOT NULL,
    new_port        INT            NOT NULL,
    host            NVARCHAR (255) NOT NULL,
    db_name         NVARCHAR (128) NOT NULL,
    updated_at      DATETIME       DEFAULT GETDATE() NOT NULL
);