import "dotenv/config";
import sql from "mssql";
import type { SqlErrorDetail } from "$lib/schemas/common";

let poolPromise: Promise<sql.ConnectionPool> | null = null;

function buildConfig(): sql.config {
  return {
    server: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 1433),
    user: process.env.DB_USER || "sa",
    password: process.env.DB_PASSWORD || "YourStrong!Passw0rd",
    database: process.env.DB_NAME || "Lab3DB",
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
    },
    options: {
      encrypt: process.env.DB_ENCRYPT === "true",
      trustServerCertificate:
        process.env.DB_TRUST_SERVER_CERTIFICATE !== "false",
    },
  };
}

export async function getPool(): Promise<sql.ConnectionPool> {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(buildConfig())
      .connect()
      .catch((err) => {
        poolPromise = null;
        throw err;
      });
  }
  return poolPromise;
}

export function toIsoString(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

interface TediousErrorInfo {
  number?: number;
  class?: number;
  state?: number;
  procName?: string;
  lineNumber?: number;
  message?: string;
}

interface MssqlRequestError extends Error {
  number?: number;
  class?: number;
  state?: number;
  procName?: string;
  lineNumber?: number;
  originalError?: {
    info?: TediousErrorInfo;
    message?: string;
  };
}

export function extractSqlError(
  err: unknown,
): { status: 400 | 422 | 500; detail: SqlErrorDetail } | null {
  if (!err || typeof err !== "object") return null;

  const e = err as MssqlRequestError;
  const info = e.originalError?.info;
  const code = e.number ?? info?.number;

  if (typeof code !== "number") return null;

  const severity = e.class ?? info?.class ?? 16;
  const state = e.state ?? info?.state ?? 1;
  const procedure = (e.procName || info?.procName || null) as string | null;
  const line = e.lineNumber ?? info?.lineNumber ?? null;
  const message =
    info?.message || e.message || "Помилка виконання SQL-запиту на сервері БД.";

  // 50000+ — користувацькі виключення (RAISERROR / THROW)
  // 547 — порушення FK/CHECK, 2627/2601 — порушення UNIQUE
  const status: 400 | 422 | 500 =
    code >= 50000 || code === 547 || code === 2627 || code === 2601 ? 422 : 500;

  return {
    status,
    detail: {
      source: "SQL_SERVER",
      code,
      severity,
      state,
      procedure,
      line,
      message,
    },
  };
}

export { sql };
