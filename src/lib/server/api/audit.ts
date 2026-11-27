import { OpenAPIHono, createRoute } from '@hono/zod-openapi';
import { getPool, toIsoString } from '$lib/server/db';
import { AuditLogsResponseSchema } from '$lib/schemas/functions';

export const auditApi = new OpenAPIHono();

const getAuditLogsRoute = createRoute({
	method: 'get',
	path: '/',
	tags: ['Audit & Triggers'],
	summary: 'Отримати журнали роботи тригерів ЛБ2 (ConnectionLogs, ConnectionSecurityAudit, Connections_Copy)',
	responses: {
		200: {
			description: 'Дані всіх таблиць аудиту',
			content: {
				'application/json': {
					schema: AuditLogsResponseSchema
				}
			}
		}
	}
});

auditApi.openapi(getAuditLogsRoute, async (c) => {
	const pool = await getPool();

	const [logsRes, securityRes, copiesRes] = await Promise.all([
		pool.request().query(`
			SELECT TOP 30 log_id, connection_id, connection_name, old_host, new_host, old_port, new_port, modified_by, modified_date
			FROM dbo.ConnectionLogs
			ORDER BY log_id DESC;
		`),
		pool.request().query(`
			SELECT TOP 30 audit_id, attempted_name, attempted_host, attempted_by, attempt_date, day_of_week_num, reason
			FROM dbo.ConnectionSecurityAudit
			ORDER BY audit_id DESC;
		`),
		pool.request().query(`
			SELECT TOP 30 copy_id, connection_id, connection_name, old_port, new_port, host, db_name, updated_at
			FROM dbo.Connections_Copy
			ORDER BY copy_id DESC;
		`)
	]);

	return c.json(
		{
			connectionLogs: logsRes.recordset.map((r: any) => ({
				...r,
				modified_date: toIsoString(r.modified_date)
			})),
			securityAudit: securityRes.recordset.map((r: any) => ({
				...r,
				attempt_date: toIsoString(r.attempt_date)
			})),
			connectionsCopy: copiesRes.recordset.map((r: any) => ({
				...r,
				updated_at: toIsoString(r.updated_at)
			}))
		},
		200
	);
});
