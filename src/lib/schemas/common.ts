import { z } from '@hono/zod-openapi';

export const SqlErrorDetailSchema = z
	.object({
		source: z.enum(['SQL_SERVER', 'VALIDATION', 'APPLICATION']),
		code: z.number().int().openapi({ example: 50002 }),
		severity: z.number().int().optional().openapi({ example: 16 }),
		state: z.number().int().optional().openapi({ example: 1 }),
		procedure: z.string().nullable().optional().openapi({ example: 'usp_AddConnection' }),
		line: z.number().int().nullable().optional().openapi({ example: 14 }),
		message: z
			.string()
			.openapi({ example: 'Некоректний номер порту: допустимий діапазон значень від 1 до 65535.' })
	})
	.openapi('SqlErrorDetail');

export const ErrorResponseSchema = z
	.object({
		error: SqlErrorDetailSchema
	})
	.openapi('ErrorResponse');

export const HealthResponseSchema = z
	.object({
		status: z.literal('ok'),
		database: z.string().openapi({ example: 'Lab3DB' }),
		serverTime: z.string()
	})
	.openapi('HealthResponse');

export const IdParamSchema = z.object({
	id: z
		.string()
		.regex(/^\d+$/, 'ID має бути цілим числом')
		.openapi({
			param: { name: 'id', in: 'path' },
			example: '1'
		})
});

export type SqlErrorDetail = z.infer<typeof SqlErrorDetailSchema>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
