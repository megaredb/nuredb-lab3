CREATE OR ALTER FUNCTION dbo.udf_CountConnectionsByHost
(@HostSubstring NVARCHAR (255))
RETURNS INT
AS
BEGIN
    DECLARE @ResultCount AS INT = 0;
    SELECT @ResultCount = COUNT(*)
    FROM   dbo.connections
    WHERE  host LIKE N'%' + @HostSubstring + N'%';
    RETURN @ResultCount;
END


GO
CREATE OR ALTER FUNCTION dbo.udf_GetConnectionsByUser
(@UserId INT)
RETURNS TABLE 
AS
RETURN 
    (SELECT connection_id,
            connection_name,
            host,
            port,
            db_name,
            ssl_mode
     FROM   dbo.connections
     WHERE  user_id = @UserId)