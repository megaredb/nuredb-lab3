import { z } from "@hono/zod-openapi";

export const ConnectionSchema = z
  .object({
    connection_id: z.number().int(),
    connection_folder_id: z.number().int().nullable(),
    user_id: z.number().int(),
    connection_name: z.string(),
    host: z.string(),
    port: z.number().int(),
    db_name: z.string(),
    db_user: z.string(),
    ssl_mode: z.string().nullable(),
    owner_username: z.string().optional(),
    owner_role: z.string().optional(),
    folder_name: z.string().nullable().optional(),
  })
  .openapi("Connection");

export const ConnectionLogSchema = z
  .object({
    log_id: z.number().int(),
    connection_id: z.number().int(),
    connection_name: z.string(),
    old_host: z.string().nullable(),
    new_host: z.string().nullable(),
    old_port: z.number().int().nullable(),
    new_port: z.number().int().nullable(),
    modified_by: z.string(),
    modified_date: z.string(),
  })
  .openapi("ConnectionLog");

export const ConnectionCopySchema = z
  .object({
    copy_id: z.number().int(),
    connection_id: z.number().int(),
    connection_name: z.string(),
    old_port: z.number().int(),
    new_port: z.number().int(),
    host: z.string(),
    db_name: z.string(),
    updated_at: z.string(),
  })
  .openapi("ConnectionCopy");

export const ConnectionSecurityAuditSchema = z
  .object({
    audit_id: z.number().int(),
    attempted_name: z.string(),
    attempted_host: z.string(),
    attempted_by: z.string(),
    attempt_date: z.string(),
    day_of_week_num: z.number().int(),
    reason: z.string(),
  })
  .openapi("ConnectionSecurityAudit");

export const ConnectionDetailResponseSchema = z
  .object({
    connection: ConnectionSchema,
    logs: z.array(ConnectionLogSchema),
    copies: z.array(ConnectionCopySchema),
  })
  .openapi("ConnectionDetailResponse");

export const CreateConnectionBodySchema = z
  .object({
    user_id: z.number().int().openapi({ example: 1 }),
    connection_folder_id: z
      .number()
      .int()
      .nullable()
      .optional()
      .openapi({ example: 1 }),
    connection_name: z
      .string()
      .min(1)
      .max(100)
      .openapi({ example: "New Analytics DB" }),
    host: z.string().min(1).max(255).openapi({ example: "10.0.0.25" }),
    port: z.number().int().openapi({ example: 5432 }),
    db_name: z.string().min(1).max(128).openapi({ example: "analytics" }),
    db_user: z.string().min(1).max(128).openapi({ example: "postgres" }),
    db_password_encrypted: z
      .string()
      .min(1)
      .max(255)
      .openapi({ example: "enc_secret" }),
    ssl_mode: z
      .string()
      .max(50)
      .nullable()
      .optional()
      .openapi({ example: "require" }),
  })
  .openapi("CreateConnectionBody");

export const UpdateConnectionBodySchema = z
  .object({
    connection_name: z.string().min(1).max(100).optional(),
    host: z.string().min(1).max(255).optional(),
    port: z.number().int().min(1).max(65535).optional(),
    db_name: z.string().min(1).max(128).optional(),
    ssl_mode: z.string().max(50).nullable().optional(),
  })
  .openapi("UpdateConnectionBody");

export type ConnectionItem = z.infer<typeof ConnectionSchema>;
export type ConnectionLogItem = z.infer<typeof ConnectionLogSchema>;
export type ConnectionCopyItem = z.infer<typeof ConnectionCopySchema>;
export type ConnectionSecurityAuditItem = z.infer<
  typeof ConnectionSecurityAuditSchema
>;
export type ConnectionDetailResponse = z.infer<
  typeof ConnectionDetailResponseSchema
>;
