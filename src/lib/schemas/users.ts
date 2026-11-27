import { z } from '@hono/zod-openapi';

export const UserSummarySchema = z
	.object({
		user_id: z.number().int(),
		username: z.string(),
		role: z.string(),
		created_at: z.string(),
		connections_count: z.number().int(),
		folders_count: z.number().int()
	})
	.openapi('UserSummary');

export const FolderSchema = z
	.object({
		connection_folder_id: z.number().int(),
		user_id: z.number().int(),
		folder_name: z.string()
	})
	.openapi('Folder');

export const UserConnectionItemSchema = z
	.object({
		connection_id: z.number().int(),
		connection_name: z.string(),
		host: z.string(),
		port: z.number().int(),
		db_name: z.string(),
		ssl_mode: z.string().nullable()
	})
	.openapi('UserConnectionItem');

export const UserDetailResponseSchema = z
	.object({
		user: UserSummarySchema,
		folders: z.array(FolderSchema),
		connections: z.array(UserConnectionItemSchema)
	})
	.openapi('UserDetailResponse');

export const CategorizePortsResponseSchema = z
	.object({
		message: z.string(),
		userId: z.number().int(),
		connections: z.array(UserConnectionItemSchema)
	})
	.openapi('CategorizePortsResponse');

export const CreateUserBodySchema = z
	.object({
		username: z.string().min(1).max(50).openapi({ example: 'new_dev' }),
		password_hash: z.string().min(1).max(255).openapi({ example: 'hashed_pwd_new' }),
		role: z.string().min(1).max(20).openapi({ example: 'Developer' })
	})
	.openapi('CreateUserBody');

export type UserSummary = z.infer<typeof UserSummarySchema>;
export type FolderItem = z.infer<typeof FolderSchema>;
export type UserConnectionItem = z.infer<typeof UserConnectionItemSchema>;
export type UserDetailResponse = z.infer<typeof UserDetailResponseSchema>;
export type CategorizePortsResponse = z.infer<typeof CategorizePortsResponseSchema>;
