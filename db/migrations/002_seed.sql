INSERT  INTO dbo.app_users (
    username,
    password_hash,
    [role]
)
VALUES                     (N'admin_root', N'hashed_pwd_1', N'Administrator'),
                           (N'dev_backend', N'hashed_pwd_2', N'Developer'),
                           (N'qa_lead', N'hashed_pwd_3', N'Tester'),
                           (N'analyst_bi', N'hashed_pwd_4', N'Analyst'),
                           (N'dev_frontend', N'hashed_pwd_5', N'Developer'),
                           (N'guest_empty', N'hashed_pwd_6', N'Viewer');


GO
INSERT  INTO dbo.connection_folders (
    user_id,
    folder_name
)
VALUES                              (1, N'Production Databases'),
                                    (2, N'Backend Dev Servers'),
                                    (3, N'QA Environments'),
                                    (4, N'Analytics Warehouses'),
                                    (2, N'Staging DBs');


GO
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
VALUES                       (1, 1, N'Prod Main', N'10.0.0.5', 5432, N'prod_main', N'postgres', N'enc_1', N'require'),
                             (1, 1, N'Prod Replica', N'10.0.0.6', 5433, N'prod_repl', N'postgres', N'enc_2', N'require'),
                             (1, 1, N'Prod Analytics', N'10.0.0.10', 5434, N'prod_anl', N'postgres', N'enc_3', N'require'),
                             (1, 1, N'Prod Archive', N'10.0.0.11', 6432, N'prod_arch', N'postgres', N'enc_4', N'require'),
                             (1, 1, N'Prod Cache Proxy', N'10.0.0.12', 9998, N'prod_cch', N'postgres', N'enc_5', N'require'),
                             (1, 1, N'Prod Metrics', N'10.0.0.13', 9999, N'prod_mtr', N'postgres', N'enc_6', N'require'),
                             (2, 2, N'Dev Auth Service', N'localhost', 5433, N'auth_db', N'dev', N'enc_7', N'disable'),
                             (3, 3, N'QA Testing DB', N'192.168.1.50', 3306, N'qa_test', N'qa_user', N'enc_8', N'prefer'),
                             (4, 4, N'ClickHouse Analytics', N'10.5.5.10', 8123, N'default', N'analyst', N'enc_9', N'allow'),
                             (5, 2, N'Stage Backend', N'172.16.0.100', 1433, N'stage_db', N'sa', N'enc_10', N'require');


GO
INSERT  INTO dbo.ConnectionLogs (
    connection_id,
    connection_name,
    old_host,
    new_host,
    old_port,
    new_port,
    modified_by
)
VALUES                          (1, N'Prod Main', N'10.0.0.4', N'10.0.0.5', 5431, 5432, N'admin_root');