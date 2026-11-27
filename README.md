# Менеджер підключень до БД — Лабораторна робота №3 (СРБД)

Повноцінний REST веб-застосунок (back-end + front-end + Swagger/OpenAPI) на базі MS SQL Server (`Lab3DB`), побудований на основі БД, збережених процедур, функцій та тригерів із ЛБ1–ЛБ2.

## Стек технологій

- **Менеджер пакетів:** `pnpm`
- **Full-stack фреймворк:** SvelteKit 3 + Svelte 5 + TypeScript 6 (`@sveltejs/adapter-node`)
- **REST API та документація:** Hono 4 + `@hono/zod-openapi` (OpenAPI 3.1) + `@hono/swagger-ui`
- **Валідація:** Zod 4
- **Робота з БД:** `mssql` (нативний TDS-драйвер без системних ODBC-драйверів) + власний TS-мігратор (`db/migrate.ts`)
- **UI:** Tailwind CSS v4 + компоненти у стилі `shadcn-svelte` + `lucide-svelte`
- **СУБД:** Microsoft SQL Server 2022 (`docker-compose.yml`)

## Швидкий старт

1. Скопіюйте налаштування підключення до MS SQL Server:
   ```bash
   cp .env.example .env
   ```
   *(За потреби відредагуйте `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=Lab3DB`.)*

2. Запустіть MS SQL Server через Docker (або використайте свій вже запущений сервер):
   ```bash
   docker compose up -d
   ```

3. Встановіть залежності та виконайте ізольовані міграції БД (`Lab3DB`):
   ```bash
   pnpm install
   pnpm db:migrate
   ```
   *(Для повного перестворення БД з нуля: `pnpm db:reset`.)*

4. Запустіть застосунок:
   ```bash
   pnpm dev
   ```
   - Веб-інтерфейс: `http://localhost:5173`
   - Swagger UI: `http://localhost:5173/api/docs`
   - OpenAPI 3.1 JSON: `http://localhost:5173/api/doc`

## Реалізований функціонал

1. **Виведення даних із пов’язаних таблиць (Master-Detail без дублювання):**
   - `/` — список підключень (`connections`), користувачів (`app_users`) та журналів тригерів (`ConnectionLogs`, `ConnectionSecurityAudit`, `Connections_Copy`).
   - `/connections/[id]` — деталі одного підключення + історія його змін із `ConnectionLogs` і `Connections_Copy` + форма оновлення для демонстрації тригерів.
   - `/users/[id]` — профіль одного користувача + його папки (`connection_folders`) + підключення через табличну функцію `dbo.udf_GetConnectionsByUser`.
2. **Виконання збережених процедур із параметрами:**
   - `POST /api/connections` → `EXEC dbo.usp_AddConnection` (додавання підключення з валідацією в БД).
   - `POST /api/users/:id/categorize-ports` → `EXEC dbo.usp_CategorizePorts` (категоризація портів `LOW_PORT` / `HIGH_PORT`).
3. **Скалярна та таблична функції (ЛБ1):**
   - `GET /api/functions/count-by-host?substring=...` → `dbo.udf_CountConnectionsByHost`
   - `GET /api/functions/connections-by-user/:id` → `dbo.udf_GetConnectionsByUser`
   - Інтерактивна сторінка `/functions`.
4. **Обробка користувацьких виключень MS SQL Server:**
   - `50001` (`usp_CategorizePorts`) — користувача не знайдено або у нього немає підключень.
   - `50002` (`usp_AddConnection`) — некоректний номер порту (поза `1..65535`).
   - `50003` (`usp_AddConnection`) — неіснуючий `user_id` або `connection_folder_id`.
   - `50004` (`usp_AddConnection`) — дублікат назви підключення у користувача.
   - `50000` (`tr_connections_prevent_weekend_insert`) — заборона вставки у вихідний день (`RAISERROR`, severity `16`).
   - Усі SQL-виключення перехоплюються в Hono (`app.onError`), мапляться в `HTTP 422` зі структурованим JSON та відображаються в UI компонентом `SqlErrorAlert`.
