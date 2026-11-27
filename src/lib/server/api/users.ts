import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { getPool, sql, toIsoString } from '$lib/server/db';
import { ErrorResponseSchema, IdParamSchema } from '$lib/schemas/common';
import {
	CategorizePortsResponseSchema,
	CreateUserBodySchema,
	UserDetailResponseSchema,
	UserSummarySchema
} from '$lib/schemas/users';

export const usersApi = new OpenAPIHono();

const listUsersRoute = createRoute({
	method: 'get',
	path: '/',
	tags: ['Users'],
	summary: 'Отримати список користувачів із підрахунком підключень та папок',
	responses: {
		200: {
			description: 'Список користувачів',
			content: {
				'application/json': {
					schema: z.array(UserSummarySchema)
				}
			}
		}
	}
});

usersApi.openapi(listUsersRoute, async (c) => {
	const pool = await getPool();
	const result = await pool.request().query(`
		SELECT
			u.user_id,
			u.username,
			u.[role],
			u.created_at,
			(SELECT COUNT(*) FROM dbo.connections c WHERE c.user_id = u.user_id) AS connections_count,
			(SELECT COUNT(*) FROM dbo.connection_folders f WHERE f.user_id = u.user_id) AS folders_count
		FROM dbo.app_users AS u
		ORDER BY u.user_id ASC;
	`);

	return c.json(
		result.recordset.map((r: any) => ({ ...r, created_at: toIsoString(r.created_at) })),
		200
	);
});

const getUserDetailRoute = createRoute({
	method: 'get',
	path: '/{id}',
	tags: ['Users'],
	summary: 'Master-detail: дані користувача, його папки та підключення через табличну функцію udf_GetConnectionsByUser',
	request: {
		params: IdParamSchema
	},
	responses: {
		200: {
			description: 'Деталі користувача та пов’язані дані',
			content: {
				'application/json': {
					schema: UserDetailResponseSchema
				}
			}
		},
		404: {
			description: 'Користувача не знайдено',
			content: {
				'application/json': {
					schema: ErrorResponseSchema
				}
			}
		}
	}
});

usersApi.openapi(getUserDetailRoute, async (c) => {
	const { id } = c.req.valid('param');
	const userId = Number(id);
	const pool = await getPool();

	const userRes = await pool
		.request()
		.input('id', sql.Int, userId)
		.query(`
			SELECT
				u.user_id,
				u.username,
				u.[role],
				u.created_at,
				(SELECT COUNT(*) FROM dbo.connections c WHERE c.user_id = u.user_id) AS connections_count,
				(SELECT COUNT(*) FROM dbo.connection_folders f WHERE f.user_id = u.user_id) AS folders_count
			FROM dbo.app_users AS u
			WHERE u.user_id = @id;
		`);

	const user = userRes.recordset[0];
	if (!user) {
		return c.json(
			{
				error: {
					source: 'APPLICATION' as const,
					code: 404,
					message: `Користувача з ID=${userId} не знайдено.`
				}
			},
			404
		);
	}

	const [foldersRes, connectionsRes] = await Promise.all([
		pool
			.request()
			.input('id', sql.Int, userId)
			.query(`
				SELECT connection_folder_id, user_id, folder_name
				FROM dbo.connection_folders
				WHERE user_id = @id
				ORDER BY connection_folder_id ASC;
			`),
		pool
			.request()
			.input('id', sql.Int, userId)
			.query('SELECT * FROM dbo.udf_GetConnectionsByUser(@id) ORDER BY connection_id ASC;')
	]);

	return c.json(
		{
			user: { ...user, created_at: toIsoString(user.created_at) },
			folders: foldersRes.recordset,
			connections: connectionsRes.recordset
		},
		200
	);
});

const categorizePortsRoute = createRoute({
	method: 'post',
	path: '/{id}/categorize-ports',
	tags: ['Users', 'Stored Procedures'],
	summary: 'Виконати процедуру dbo.usp_CategorizePorts(@TargetUserId) з ЛБ1',
	description:
		'Викликає EXEC dbo.usp_CategorizePorts. Якщо користувача не існує або в нього немає підключень — сервер БД кидає THROW 50001 (повертається HTTP 422).',
	request: {
		params: IdParamSchema
	},
	responses: {
		200: {
			description: 'Порти успішно категоризовано (додано мітки LOW_PORT / HIGH_PORT)',
			content: {
				'application/json': {
					schema: CategorizePortsResponseSchema
				}
			}
		},
		422: {
			description: 'Користувацьке виключення SQL Server (THROW 50001)',
			content: {
				'application/json': {
					schema: ErrorResponseSchema
				}
			}
		}
	}
});

usersApi.openapi(categorizePortsRoute, async (c) => {
	const { id } = c.req.valid('param');
	const userId = Number(id);
	const pool = await getPool();

	const result = await pool
		.request()
		.input('TargetUserId', sql.Int, userId)
		.execute('dbo.usp_CategorizePorts');

	return c.json(
		{
			message: 'Процедуру dbo.usp_CategorizePorts успішно виконано.',
			userId,
			connections: result.recordset ?? []
		},
		200
	);
});

const createUserRoute = createRoute({
	method: 'post',
	path: '/',
	tags: ['Users'],
	summary: 'Створити нового користувача в dbo.app_users',
	description: 'Додає нового користувача. При дублікаті username SQL Server повертає помилку UNIQUE (2627 → HTTP 422).',
	request: {
		body: {
			content: {
				'application/json': {
					schema: CreateUserBodySchema
				}
			}
		}
	},
	responses: {
		201: {
			description: 'Користувача створено',
			content: {
				'application/json': {
					schema: UserSummarySchema
				}
			}
		},
		422: {
			description: 'Помилка обмеження SQL Server (напр., дублікат username)',
			content: {
				'application/json': {
					schema: ErrorResponseSchema
				}
			}
		}
	}
});

usersApi.openapi(createUserRoute, async (c) => {
	const body = c.req.valid('json');
	const pool = await getPool();

	const res = await pool
		.request()
		.input('username', sql.NVarChar(50), body.username)
		.input('password_hash', sql.NVarChar(255), body.password_hash)
		.input('role', sql.NVarChar(20), body.role)
		.query(`
			INSERT INTO dbo.app_users (username, password_hash, [role])
			OUTPUT INSERTED.user_id, INSERTED.username, INSERTED.[role], INSERTED.created_at
			VALUES (@username, @password_hash, @role);
		`);

	const created = res.recordset[0];
	return c.json(
		{
			user_id: created.user_id,
			username: created.username,
			role: created.role,
			created_at: toIsoString(created.created_at),
			connections_count: 0,
			folders_count: 0
		},
		201
	);
});

const deleteUserRoute = createRoute({
	method: 'delete',
	path: '/{id}',
	tags: ['Users'],
	summary: 'Видалити користувача (активує тригер TR_app_users_delete з ЛБ1)',
	request: {
		params: IdParamSchema
	},
	responses: {
		200: {
			description: 'Користувача та його пов’язані папки/підключення видалено тригером TR_app_users_delete',
			content: {
				'application/json': {
					schema: z.object({ deleted: z.literal(true), user_id: z.number().int() })
				}
			}
		},
		404: {
			description: 'Користувача не знайдено',
			content: {
				'application/json': {
					schema: ErrorResponseSchema
				}
			}
		}
	}
});

usersApi.openapi(deleteUserRoute, async (c) => {
	const { id } = c.req.valid('param');
	const userId = Number(id);
	const pool = await getPool();

	const exists = await pool
		.request()
		.input('id', sql.Int, userId)
		.query('SELECT user_id FROM dbo.app_users WHERE user_id = @id;');

	if (!exists.recordset[0]) {
		return c.json(
			{
				error: {
					source: 'APPLICATION' as const,
					code: 404,
					message: `Користувача з ID=${userId} не знайдено.`
				}
			},
			404
		);
	}

	await pool
		.request()
		.input('id', sql.Int, userId)
		.query('DELETE FROM dbo.app_users WHERE user_id = @id;');

	return c.json({ deleted: true as const, user_id: userId }, 200);
});
