import { OpenAPIHono, createRoute } from "@hono/zod-openapi";
import { swaggerUI } from "@hono/swagger-ui";
import { extractSqlError, getPool, toIsoString } from "$lib/server/db";
import { HealthResponseSchema } from "$lib/schemas/common";
import { connectionsApi } from "./connections";
import { usersApi } from "./users";
import { functionsApi } from "./functions";
import { auditApi } from "./audit";

export const apiApp = new OpenAPIHono({
  defaultHook: (result, c) => {
    if (!result.success) {
      return c.json(
        {
          error: {
            source: "VALIDATION" as const,
            code: 400,
            message: result.error.issues
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join("; "),
          },
        },
        400,
      );
    }
  },
}).basePath("/api");

apiApp.onError((err, c) => {
  const sqlErr = extractSqlError(err);
  if (sqlErr) {
    return c.json({ error: sqlErr.detail }, sqlErr.status);
  }

  console.error("[API Error]", err);
  return c.json(
    {
      error: {
        source: "APPLICATION" as const,
        code: 500,
        message:
          err instanceof Error ? err.message : "Внутрішня помилка сервера",
      },
    },
    500,
  );
});

const healthRoute = createRoute({
  method: "get",
  path: "/health",
  tags: ["System"],
  summary: "Перевірка підключення до MS SQL Server",
  responses: {
    200: {
      description: "БД доступна",
      content: {
        "application/json": {
          schema: HealthResponseSchema,
        },
      },
    },
  },
});

apiApp.openapi(healthRoute, async (c) => {
  const pool = await getPool();
  const res = await pool.request().query<{
    db: string;
    now: Date;
  }>("SELECT DB_NAME() AS db, GETDATE() AS now;");
  return c.json(
    {
      status: "ok" as const,
      database: res.recordset[0]?.db ?? "Lab3DB",
      serverTime: toIsoString(res.recordset[0]?.now),
    },
    200,
  );
});

apiApp.route("/connections", connectionsApi);
apiApp.route("/users", usersApi);
apiApp.route("/functions", functionsApi);
apiApp.route("/audit", auditApi);

apiApp.doc("/doc", {
  openapi: "3.1.0",
  info: {
    title: "Менеджер підключень до БД",
    version: "1.0.0",
    description: "REST API на базі SvelteKit + Hono.",
  },
});

apiApp.get("/docs", swaggerUI({ url: "/api/doc" }));

export type ApiAppType = typeof apiApp;
