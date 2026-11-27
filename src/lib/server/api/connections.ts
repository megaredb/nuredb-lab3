import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { getPool, sql, toIsoString } from '$lib/server/db';
import { ErrorResponseSchema, IdParamSchema } from '$lib/schemas/common';
import {
	ConnectionDetailResponseSchema,
	ConnectionSchema,
	CreateConnectionBodySchema,
	UpdateConnectionBodySchema
} from '$lib/schemas/connections';

export const connectionsApi = new OpenAPIHono();

const listConnectionsRoute = createRoute({
	method: 'get',
	path: '/',
	tags: ['Connections'],
	summary: 'Отримати всі підключення з власниками та папками',
	responses: {
		200: {
			description: 'Список усіх підключень',
			content: {
				'application/json': {
					schema: z.array(ConnectionSchema)
				}
			}
		}
	}
});

connectionsApi.openapi(listConnectionsRoute, async (c) => {
	const pool = await getPool();
	const result = await pool.request().query(`
		SELECT
			c.connection_id,
			c.connection_folder_id,
			c.user_id,
			c.connection_name,
			c.host,
			c.port,
			c.db_name,
			c.db_user,
			c.ssl_mode,
			u.username AS owner_username,
			u.[role]   AS owner_role,
			f.folder_name
		FROM dbo.connections AS c
		INNER JOIN dbo.app_users AS u ON c.user_id = u.user_id
		LEFT JOIN dbo.connection_folders AS f ON c.connection_folder_id = f.connection_folder_id
		ORDER BY c.connection_id ASC;
	`);

	return c.json(result.recordset, 200);
});

const getConnectionDetailRoute = createRoute({
	method: 'get',
	path: '/{id}',
	tags: ['Connections'],
	summary: 'Master-detail: деталі одного підключення та вся історія змін (ConnectionLogs, Connections_Copy)',
	request: {
		params: IdParamSchema
	},
	responses: {
		200: {
			description: 'Детальна інформація про підключення та пов’язані журнали',
			content: {
				'application/json': {
					schema: ConnectionDetailResponseSchema
				}
			}
		},
		404: {
			description: 'Підключення не знайдено',
			content: {
				'application/json': {
					schema: ErrorResponseSchema
				}
			}
		}
	}
});

connectionsApi.openapi(getConnectionDetailRoute, async (c) => {
	const { id } = c.req.valid('param');
	const connectionId = Number(id);
	const pool = await getPool();

	const connRes = await pool
		.request()
		.input('id', sql.Int, connectionId)
		.query(`
			SELECT
				c.connection_id,
				c.connection_folder_id,
				c.user_id,
				c.connection_name,
				c.host,
				c.port,
				c.db_name,
				c.db_user,
				c.ssl_mode,
				u.username AS owner_username,
				u.[role]   AS owner_role,
				f.folder_name
			FROM dbo.connections AS c
			INNER JOIN dbo.app_users AS u ON c.user_id = u.user_id
			LEFT JOIN dbo.connection_folders AS f ON c.connection_folder_id = f.connection_folder_id
			WHERE c.connection_id = @id;
		`);

	const connection = connRes.recordset[0];
	if (!connection) {
		return c.json(
			{
				error: {
					source: 'APPLICATION' as const,
					code: 404,
					message: `Підключення з ID=${connectionId} не знайдено.`
				}
			},
			404
		);
	}

	const [logsRes, copiesRes] = await Promise.all([
		pool
			.request()
			.input('id', sql.Int, connectionId)
			.query(`
				SELECT log_id, connection_id, connection_name, old_host, new_host, old_port, new_port, modified_by, modified_date
				FROM dbo.ConnectionLogs
				WHERE connection_id = @id
				ORDER BY log_id DESC;
			`),
		pool
			.request()
			.input('id', sql.Int, connectionId)
			.query(`
				SELECT copy_id, connection_id, connection_name, old_port, new_port, host, db_name, updated_at
				FROM dbo.Connections_Copy
				WHERE connection_id = @id
				ORDER BY copy_id DESC;
			`)
	]);

	return c.json(
		{
			connection,
			logs: logsRes.recordset.map((r: any) => ({ ...r, modified_date: toIsoString(r.modified_date) })),
			copies: copiesRes.recordset.map((r: any) => ({ ...r, updated_at: toIsoString(r.updated_at) }))
		},
		200
	);
});

const createConnectionRoute = createRoute({
	method: 'post',
	path: '/',
	tags: ['Connections', 'Stored Procedures'],
	summary: 'Додати нове підключення через збережену процедуру dbo.usp_AddConnection',
	description:
		'Викликає EXEC dbo.usp_AddConnection. При некоректному порті (THROW 50002), неіснуючому користувачі/папці (THROW 50003), дублікаті назви (THROW 50004) або вставці у вихідний день (RAISERROR 50000) повертає HTTP 422 зі структурованою SQL-помилкою.',
	request: {
		body: {
			content: {
				'application/json': {
					schema: CreateConnectionBodySchema
				}
			}
		}
	},
	responses: {
		201: {
			description: 'Підключення успішно створено процедурою usp_AddConnection',
			content: {
				'application/json': {
					schema: ConnectionSchema
				}
			}
		},
		422: {
			description: 'Користувацьке виключення на боці MS SQL Server (THROW / RAISERROR)',
			content: {
				'application/json': {
					schema: ErrorResponseSchema
				}
			}
		}
	}
});

connectionsApi.openapi(createConnectionRoute, async (c) => {
	const body = c.req.valid('json');
	const pool = await getPool();

	const result = await pool
		.request()
		.input('UserId', sql.Int, body.user_id)
		.input('ConnectionFolderId', sql.Int, body.connection_folder_id ?? null)
		.input('ConnectionName', sql.NVarChar(100), body.connection_name)
		.input('Host', sql.NVarChar(255), body.host)
		.input('Port', sql.Int, body.port)
		.input('DbName', sql.NVarChar(128), body.db_name)
		.input('DbUser', sql.NVarChar(128), body.db_user)
		.input('DbPasswordEncrypted', sql.NVarChar(255), body.db_password_encrypted)
		.input('SslMode', sql.NVarChar(50), body.ssl_mode ?? 'require')
		.execute('dbo.usp_AddConnection');

	return c.json(result.recordset[0], 201);
});

const updateConnectionRoute = createRoute({
	method: 'patch',
	path: '/{id}',
	tags: ['Connections'],
	summary: 'Оновити параметри підключення (активує AFTER UPDATE тригери ЛБ2)',
	request: {
		params: IdParamSchema,
		body: {
			content: {
				'application/json': {
					schema: UpdateConnectionBodySchema
				}
			}
		}
	},
	responses: {
		200: {
			description: 'Підключення оновлено',
			content: {
				'application/json': {
					schema: ConnectionSchema
				}
			}
		},
		404: {
			description: 'Підключення не знайдено',
			content: {
				'application/json': {
					schema: ErrorResponseSchema
				}
			}
		}
	}
});

connectionsApi.openapi(updateConnectionRoute, async (c) => {
	const { id } = c.req.valid('param');
	const body = c.req.valid('json');
	const connectionId = Number(id);
	const pool = await getPool();

	const existing = await pool
		.request()
		.input('id', sql.Int, connectionId)
		.query('SELECT * FROM dbo.connections WHERE connection_id = @id;');

	if (!existing.recordset[0]) {
		return c.json(
			{
				error: {
					source: 'APPLICATION' as const,
					code: 404,
					message: `Підключення з ID=${connectionId} не знайдено.`
				}
			},
			404
		);
	}

	const cur = existing.recordset[0];
	await pool
		.request()
		.input('id', sql.Int, connectionId)
		.input('connection_name', sql.NVarChar(100), body.connection_name ?? cur.connection_name)
		.input('host', sql.NVarChar(255), body.host ?? cur.host)
		.input('port', sql.Int, body.port ?? cur.port)
		.input('db_name', sql.NVarChar(128), body.db_name ?? cur.db_name)
		.input('ssl_mode', sql.NVarChar(50), body.ssl_mode !== undefined ? body.ssl_mode : cur.ssl_mode)
		.query(`
			UPDATE dbo.connections
			SET connection_name = @connection_name,
			    host            = @host,
			    port            = @port,
			    db_name         = @db_name,
			    ssl_mode        = @ssl_mode
			WHERE connection_id = @id;
		`);

	const updated = await pool
		.request()
		.input('id', sql.Int, connectionId)
		.query(`
			SELECT
				c.connection_id, c.connection_folder_id, c.user_id, c.connection_name,
				c.host, c.port, c.db_name, c.db_user, c.ssl_mode,
				u.username AS owner_username, u.[role] AS owner_role, f.folder_name
			FROM dbo.connections AS c
			INNER JOIN dbo.app_users AS u ON c.user_id = u.user_id
			LEFT JOIN dbo.connection_folders AS f ON c.connection_folder_id = f.connection_folder_id
			WHERE c.connection_id = @id;
		`);

	return c.json(updated.recordset[0], 200);
});

const deleteConnectionRoute = createRoute({
	method: 'delete',
	path: '/{id}',
	tags: ['Connections'],
	summary: 'Видалити підключення',
	request: {
		params: IdParamSchema
	},
	responses: {
		200: {
			description: 'Підключення видалено',
			content: {
				'application/json': {
					schema: z.object({ deleted: z.literal(true), connection_id: z.number().int() })
				}
			}
		},
		404: {
			description: 'Підключення не знайдено',
			content: {
				'application/json': {
					schema: ErrorResponseSchema
				}
			}
		}
	}
});

connectionsApi.openapi(deleteConnectionRoute, async (c) => {
	const { id } = c.req.valid('param');
	const connectionId = Number(id);
	const pool = await getPool();

	const res = await pool
		.request()
		.input('id', sql.Int, connectionId)
		.query('DELETE FROM dbo.connections WHERE connection_id = @id;');

	if ((res.rowsAffected[0] ?? 0) === 0) {
		return c.json(
			{
				error: {
					source: 'APPLICATION' as const,
					code: 404,
					message: `Підключення з ID=${connectionId} не знайдено.`
				}
			},
			404
		);
	}

	return c.json({ deleted: true as const, connection_id: connectionId }, 200);
});

const bulkUpdatePortsRoute = createRoute({
	method: 'post',
	path: '/bulk-update-ports',
	tags: ['Connections', 'Audit & Triggers'],
	summary: 'Масове оновлення портів однією командою UPDATE (демо тригера tr_connections_copy_every_third)',
	request: {
		body: {
			content: {
				'application/json': {
					schema: z.object({
						delta: z.number().int().min(-100).max(100).default(1).openapi({ example: 1 })
					})
				}
			}
		}
	},
	responses: {
		200: {
			description: 'Порти оновлено однією пакетною інструкцією UPDATE',
			content: {
				'application/json': {
					schema: z.object({
						updatedRows: z.number().int(),
						delta: z.number().int()
					})
				}
			}
		}
	}
});

connectionsApi.openapi(bulkUpdatePortsRoute, async (c) => {
	const { delta } = c.req.valid('json');
	const pool = await getPool();

	const res = await pool
		.request()
		.input('delta', sql.Int, delta)
		.query(`
			UPDATE dbo.connections
			SET port = port + @delta
			WHERE port + @delta BETWEEN 1 AND 65535;
		`);

	return c.json({ updatedRows: res.rowsAffected[0] ?? 0, delta }, 200);
});
