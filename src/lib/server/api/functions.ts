import { OpenAPIHono, createRoute } from '@hono/zod-openapi';
import { getPool, sql } from '$lib/server/db';
import { IdParamSchema } from '$lib/schemas/common';
import {
	ConnectionsByUserResponseSchema,
	CountByHostQuerySchema,
	CountByHostResponseSchema
} from '$lib/schemas/functions';

export const functionsApi = new OpenAPIHono();

const countByHostRoute = createRoute({
	method: 'get',
	path: '/count-by-host',
	tags: ['Functions'],
	summary: 'Виконати скалярну функцію dbo.udf_CountConnectionsByHost(@HostSubstring)',
	request: {
		query: CountByHostQuerySchema
	},
	responses: {
		200: {
			description: 'Результат скалярної функції',
			content: {
				'application/json': {
					schema: CountByHostResponseSchema
				}
			}
		}
	}
});

functionsApi.openapi(countByHostRoute, async (c) => {
	const { substring } = c.req.valid('query');
	const pool = await getPool();

	const result = await pool
		.request()
		.input('substring', sql.NVarChar(255), substring)
		.query<{ total: number }>('SELECT dbo.udf_CountConnectionsByHost(@substring) AS total;');

	return c.json(
		{
			functionName: 'dbo.udf_CountConnectionsByHost' as const,
			substring,
			count: result.recordset[0]?.total ?? 0
		},
		200
	);
});

const connectionsByUserRoute = createRoute({
	method: 'get',
	path: '/connections-by-user/{id}',
	tags: ['Functions'],
	summary: 'Виконати табличну функцію dbo.udf_GetConnectionsByUser(@UserId)',
	request: {
		params: IdParamSchema
	},
	responses: {
		200: {
			description: 'Табличний результат функції',
			content: {
				'application/json': {
					schema: ConnectionsByUserResponseSchema
				}
			}
		}
	}
});

functionsApi.openapi(connectionsByUserRoute, async (c) => {
	const { id } = c.req.valid('param');
	const userId = Number(id);
	const pool = await getPool();

	const result = await pool
		.request()
		.input('userId', sql.Int, userId)
		.query('SELECT * FROM dbo.udf_GetConnectionsByUser(@userId) ORDER BY connection_id ASC;');

	return c.json(
		{
			functionName: 'dbo.udf_GetConnectionsByUser' as const,
			userId,
			rows: result.recordset
		},
		200
	);
});
