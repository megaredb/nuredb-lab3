import { z } from '@hono/zod-openapi';
import { UserConnectionItemSchema } from './users';
import {
	ConnectionCopySchema,
	ConnectionLogSchema,
	ConnectionSecurityAuditSchema
} from './connections';

export const CountByHostQuerySchema = z.object({
	substring: z
		.string()
		.default('')
		.openapi({
			param: { name: 'substring', in: 'query' },
			example: '10.0.'
		})
});

export const CountByHostResponseSchema = z
	.object({
		functionName: z.literal('dbo.udf_CountConnectionsByHost'),
		substring: z.string(),
		count: z.number().int()
	})
	.openapi('CountByHostResponse');

export const ConnectionsByUserResponseSchema = z
	.object({
		functionName: z.literal('dbo.udf_GetConnectionsByUser'),
		userId: z.number().int(),
		rows: z.array(UserConnectionItemSchema)
	})
	.openapi('ConnectionsByUserResponse');

export const AuditLogsResponseSchema = z
	.object({
		connectionLogs: z.array(ConnectionLogSchema),
		securityAudit: z.array(ConnectionSecurityAuditSchema),
		connectionsCopy: z.array(ConnectionCopySchema)
	})
	.openapi('AuditLogsResponse');

export type CountByHostResponse = z.infer<typeof CountByHostResponseSchema>;
export type ConnectionsByUserResponse = z.infer<typeof ConnectionsByUserResponseSchema>;
export type AuditLogsResponse = z.infer<typeof AuditLogsResponseSchema>;
