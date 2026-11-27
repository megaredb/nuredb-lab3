import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sql from 'mssql';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(__dirname, 'migrations');
const shouldReset = process.argv.includes('--reset');

const dbName = process.env.DB_NAME || 'Lab3DB';
if (!/^[A-Za-z0-9_]+$/.test(dbName)) {
	throw new Error(`Invalid DB_NAME: ${dbName}`);
}

function getConfig(database: string): sql.config {
	return {
		server: process.env.DB_HOST || 'localhost',
		port: Number(process.env.DB_PORT || 1433),
		user: process.env.DB_USER || 'sa',
		password: process.env.DB_PASSWORD || 'YourStrong!Passw0rd',
		database,
		options: {
			encrypt: process.env.DB_ENCRYPT === 'true',
			trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false'
		}
	};
}

function splitBatches(script: string): string[] {
	return script
		.split(/^\s*GO\s*$/gim)
		.map((chunk) => chunk.trim())
		.filter((chunk) => chunk.length > 0);
}

async function run() {
	console.log(`Connecting to MS SQL Server (${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 1433})...`);

	const masterPool = await new sql.ConnectionPool(getConfig('master')).connect();
	try {
		if (shouldReset) {
			console.log(`Resetting database [${dbName}]...`);
			await masterPool.request().batch(`
				IF DB_ID(N'${dbName}') IS NOT NULL
				BEGIN
					ALTER DATABASE [${dbName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
					DROP DATABASE [${dbName}];
				END;
			`);
		}

		await masterPool.request().batch(`
			IF DB_ID(N'${dbName}') IS NULL
			BEGIN
				CREATE DATABASE [${dbName}];
			END;
		`);
		console.log(`Database [${dbName}] is ready.`);
	} finally {
		await masterPool.close();
	}

	const dbPool = await new sql.ConnectionPool(getConfig(dbName)).connect();
	try {
		await dbPool.request().batch(`
			IF OBJECT_ID(N'dbo.__migrations', N'U') IS NULL
			BEGIN
				CREATE TABLE dbo.__migrations (
					id         INT            IDENTITY (1, 1) PRIMARY KEY,
					filename   NVARCHAR (255) NOT NULL UNIQUE,
					applied_at DATETIME       DEFAULT GETDATE() NOT NULL
				);
			END;
		`);

		const appliedResult = await dbPool.request().query<{ filename: string }>(
			'SELECT filename FROM dbo.__migrations ORDER BY filename;'
		);
		const applied = new Set(appliedResult.recordset.map((r) => r.filename));

		const files = (await fs.readdir(migrationsDir))
			.filter((f) => f.endsWith('.sql'))
			.sort();

		for (const file of files) {
			if (applied.has(file)) {
				console.log(`  [skip] ${file} (already applied)`);
				continue;
			}

			const content = await fs.readFile(path.join(migrationsDir, file), 'utf8');
			const batches = splitBatches(content);

			console.log(`  [apply] ${file} (${batches.length} batches)...`);
			for (const batch of batches) {
				await dbPool.request().batch(batch);
			}

			await dbPool
				.request()
				.input('filename', sql.NVarChar(255), file)
				.query('INSERT INTO dbo.__migrations (filename) VALUES (@filename);');
			console.log(`  [done]  ${file}`);
		}

		console.log('All migrations completed successfully.');
	} finally {
		await dbPool.close();
	}
}

run().catch((err) => {
	console.error('Migration failed:', err);
	process.exit(1);
});
