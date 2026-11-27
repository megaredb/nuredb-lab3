<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Database,
		Plus,
		Trash2,
		ExternalLink,
		Users,
		ShieldAlert,
		History,
		Copy,
		CheckCircle2,
		RefreshCw,
		AlertTriangle
	} from 'lucide-svelte';
	import Button from '$lib/components/ui/button.svelte';
	import Badge from '$lib/components/ui/badge.svelte';
	import Card from '$lib/components/ui/card.svelte';
	import SqlErrorAlert from '$lib/components/SqlErrorAlert.svelte';
	import { formatDateTime } from '$lib/utils';
	import type { SqlErrorDetail } from '$lib/schemas/common';
	import type { ConnectionItem } from '$lib/schemas/connections';
	import type { UserSummary } from '$lib/schemas/users';
	import type { AuditLogsResponse } from '$lib/schemas/functions';

	let connections = $state<ConnectionItem[]>([]);
	let users = $state<UserSummary[]>([]);
	let audit = $state<AuditLogsResponse>({
		connectionLogs: [],
		securityAudit: [],
		connectionsCopy: []
	});
	let dbName = $state<string>('');
	let loading = $state(true);
	let loadError = $state<SqlErrorDetail | null>(null);

	let showAddForm = $state(false);
	let submitting = $state(false);
	let formError = $state<SqlErrorDetail | null>(null);
	let formSuccess = $state<string | null>(null);

	let userId = $state(1);
	let folderId = $state<string>('1');
	let connectionName = $state('');
	let host = $state('10.0.0.25');
	let port = $state(5432);
	let targetDbName = $state('analytics_db');
	let dbUser = $state('postgres');
	let dbPassword = $state('enc_new_pwd');
	let sslMode = $state('require');

	let activeAuditTab = $state<'logs' | 'security' | 'copies'>('logs');
	let bulkUpdating = $state(false);

	async function handleBulkShiftPorts() {
		bulkUpdating = true;
		loadError = null;
		try {
			const res = await fetch('/api/connections/bulk-update-ports', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ delta: 1 })
			});
			if (!res.ok) {
				const data = await res.json().catch(() => null);
				loadError = data?.error ?? {
					source: 'APPLICATION',
					code: res.status,
					message: 'Не вдалося виконати масове оновлення портів'
				};
				return;
			}
			activeAuditTab = 'copies';
			await loadAll();
		} finally {
			bulkUpdating = false;
		}
	}

	let showAddUserForm = $state(false);
	let addingUser = $state(false);
	let userFormError = $state<SqlErrorDetail | null>(null);
	let userFormSuccess = $state<string | null>(null);
	let newUsername = $state('');
	let newUserRole = $state('Developer');
	let newUserPassword = $state('hashed_pwd_new');

	async function handleAddUser(e: SubmitEvent) {
		e.preventDefault();
		addingUser = true;
		userFormError = null;
		userFormSuccess = null;
		try {
			const res = await fetch('/api/users', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					username: newUsername,
					role: newUserRole,
					password_hash: newUserPassword
				})
			});
			const data = await res.json();
			if (!res.ok) {
				userFormError = data.error ?? {
					source: 'APPLICATION',
					code: res.status,
					message: 'Помилка створення користувача'
				};
				return;
			}
			userFormSuccess = `Користувача «${data.username}» (ID=${data.user_id}) створено.`;
			newUsername = '';
			await loadAll();
		} finally {
			addingUser = false;
		}
	}

	async function loadAll() {
		loading = true;
		loadError = null;
		try {
			const [healthRes, connRes, usersRes, auditRes] = await Promise.all([
				fetch('/api/health'),
				fetch('/api/connections'),
				fetch('/api/users'),
				fetch('/api/audit')
			]);

			if (!connRes.ok) {
				const errData = await connRes.json().catch(() => null);
				loadError = errData?.error ?? {
					source: 'APPLICATION',
					code: connRes.status,
					message: 'Не вдалося завантажити дані з БД. Перевірте підключення до MS SQL Server та виконайте pnpm db:migrate.'
				};
				return;
			}

			if (healthRes.ok) {
				const h = await healthRes.json();
				dbName = h.database;
			}
			connections = await connRes.json();
			if (usersRes.ok) users = await usersRes.json();
			if (auditRes.ok) audit = await auditRes.json();
		} catch (e) {
			loadError = {
				source: 'APPLICATION',
				code: 500,
				message: e instanceof Error ? e.message : 'Мережева помилка при завантаженні даних'
			};
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		loadAll();
	});

	async function handleAddConnection(e: SubmitEvent) {
		e.preventDefault();
		submitting = true;
		formError = null;
		formSuccess = null;

		try {
			const res = await fetch('/api/connections', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					user_id: Number(userId),
					connection_folder_id: folderId ? Number(folderId) : null,
					connection_name: connectionName,
					host,
					port: Number(port),
					db_name: targetDbName,
					db_user: dbUser,
					db_password_encrypted: dbPassword,
					ssl_mode: sslMode || null
				})
			});

			const data = await res.json();
			if (!res.ok) {
				formError = data.error ?? {
					source: 'APPLICATION',
					code: res.status,
					message: 'Помилка створення підключення'
				};
				const auditRes = await fetch('/api/audit');
				if (auditRes.ok) audit = await auditRes.json();
				return;
			}

			formSuccess = `Підключення «${data.connection_name}» (ID=${data.connection_id}) успішно створено через dbo.usp_AddConnection.`;
			connectionName = '';
			await loadAll();
		} catch (err) {
			formError = {
				source: 'APPLICATION',
				code: 500,
				message: err instanceof Error ? err.message : 'Помилка запиту'
			};
		} finally {
			submitting = false;
		}
	}

	async function handleDelete(id: number, name: string) {
		if (!confirm(`Видалити підключення «${name}»?`)) return;
		const res = await fetch(`/api/connections/${id}`, { method: 'DELETE' });
		if (res.ok) {
			await loadAll();
		}
	}

	function fillInvalidPortPreset() {
		showAddForm = true;
		userId = 1;
		folderId = '1';
		connectionName = 'Invalid Port Test';
		host = '10.0.0.99';
		port = 99999;
		targetDbName = 'test_db';
		dbUser = 'postgres';
		dbPassword = 'enc_test';
		sslMode = 'require';
		formError = null;
		formSuccess = null;
	}

	function fillDuplicatePreset() {
		showAddForm = true;
		userId = 1;
		folderId = '1';
		connectionName = connections.find((c) => c.user_id === 1)?.connection_name ?? 'Prod Main';
		host = '10.0.0.99';
		port = 5432;
		targetDbName = 'dup_db';
		dbUser = 'postgres';
		dbPassword = 'enc_dup';
		sslMode = 'require';
		formError = null;
		formSuccess = null;
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-2xl font-bold tracking-tight">Менеджер підключень</h1>
		</div>
		<div class="flex items-center gap-2">
			<Button variant="outline" size="sm" onclick={loadAll} disabled={loading}>
				<RefreshCw class="size-3.5 {loading ? 'animate-spin' : ''}" />
				Оновити
			</Button>
			<Button size="sm" onclick={() => (showAddForm = !showAddForm)}>
				<Plus class="size-4" />
				{showAddForm ? 'Сховати форму' : 'Додати підключення'}
			</Button>
		</div>
	</div>

	<SqlErrorAlert error={loadError} onDismiss={() => (loadError = null)} />

	<div class="grid gap-4 sm:grid-cols-3">
		<Card class="p-4">
			<div class="flex items-center justify-between">
				<span class="text-sm text-muted-foreground">Усього підключень</span>
				<Database class="size-4 text-muted-foreground" />
			</div>
			<p class="mt-2 text-2xl font-bold">{connections.length}</p>
		</Card>
		<Card class="p-4">
			<div class="flex items-center justify-between">
				<span class="text-sm text-muted-foreground">Користувачів (app_users)</span>
				<Users class="size-4 text-muted-foreground" />
			</div>
			<p class="mt-2 text-2xl font-bold">{users.length}</p>
		</Card>
		<Card class="p-4">
			<div class="flex items-center justify-between">
				<span class="text-sm text-muted-foreground">Записів аудиту</span>
				<History class="size-4 text-muted-foreground" />
			</div>
			<p class="mt-2 text-2xl font-bold">
				{audit.connectionLogs.length + audit.securityAudit.length + audit.connectionsCopy.length}
			</p>
		</Card>
	</div>

	{#if showAddForm}
		<Card class="p-5">
			<div class="mb-4 flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 class="text-lg font-semibold">Нове підключення (EXEC dbo.usp_AddConnection)</h2>
				</div>
				<div class="flex flex-wrap gap-2">
					<Button variant="outline" size="sm" onclick={fillInvalidPortPreset}>
						<AlertTriangle class="size-3.5 text-amber-600" />
						Тест THROW 50002 (порт 99999)
					</Button>
					<Button variant="outline" size="sm" onclick={fillDuplicatePreset}>
						<AlertTriangle class="size-3.5 text-amber-600" />
						Тест THROW 50004 (дубль)
					</Button>
				</div>
			</div>

			<div class="mb-4 space-y-3">
				<SqlErrorAlert error={formError} onDismiss={() => (formError = null)} />
				{#if formSuccess}
					<div class="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
						{formSuccess}
					</div>
				{/if}
			</div>

			<form onsubmit={handleAddConnection} class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				<div>
					<label for="f-user" class="mb-1 block text-xs font-medium text-muted-foreground">
						Користувач (user_id)
					</label>
					<select
						id="f-user"
						bind:value={userId}
						class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
					>
						{#each users as u (u.user_id)}
							<option value={u.user_id}>{u.user_id} — {u.username} ({u.role})</option>
						{/each}
						<option value={9999}>9999 — Неіснуючий (тест THROW 50003)</option>
					</select>
				</div>

				<div>
					<label for="f-folder" class="mb-1 block text-xs font-medium text-muted-foreground">
						ID папки (опціонально)
					</label>
					<input
						id="f-folder"
						type="text"
						bind:value={folderId}
						placeholder="1 або порожньо"
						class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
					/>
				</div>

				<div>
					<label for="f-name" class="mb-1 block text-xs font-medium text-muted-foreground">
						Назва підключення
					</label>
					<input
						id="f-name"
						type="text"
						required
						bind:value={connectionName}
						placeholder="Напр. New Prod DB"
						class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
					/>
				</div>

				<div>
					<label for="f-host" class="mb-1 block text-xs font-medium text-muted-foreground">
						Хост (host)
					</label>
					<input
						id="f-host"
						type="text"
						required
						bind:value={host}
						class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
					/>
				</div>

				<div>
					<label for="f-port" class="mb-1 block text-xs font-medium text-muted-foreground">
						Порт (1..65535 перевіряє SQL)
					</label>
					<input
						id="f-port"
						type="number"
						required
						bind:value={port}
						class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
					/>
				</div>

				<div>
					<label for="f-dbname" class="mb-1 block text-xs font-medium text-muted-foreground">
						Ім’я БД (db_name)
					</label>
					<input
						id="f-dbname"
						type="text"
						required
						bind:value={targetDbName}
						class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
					/>
				</div>

				<div>
					<label for="f-dbuser" class="mb-1 block text-xs font-medium text-muted-foreground">
						Користувач БД (db_user)
					</label>
					<input
						id="f-dbuser"
						type="text"
						required
						bind:value={dbUser}
						class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
					/>
				</div>

				<div>
					<label for="f-pwd" class="mb-1 block text-xs font-medium text-muted-foreground">
						Зашифрований пароль
					</label>
					<input
						id="f-pwd"
						type="text"
						required
						bind:value={dbPassword}
						class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
					/>
				</div>

				<div>
					<label for="f-ssl" class="mb-1 block text-xs font-medium text-muted-foreground">
						SSL режим
					</label>
					<select
						id="f-ssl"
						bind:value={sslMode}
						class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
					>
						<option value="require">require</option>
						<option value="prefer">prefer</option>
						<option value="allow">allow</option>
						<option value="disable">disable</option>
					</select>
				</div>

				<div class="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
					<Button type="submit" disabled={submitting}>
						{submitting ? 'Виконання процедури...' : 'Виконати usp_AddConnection'}
					</Button>
				</div>
			</form>
		</Card>
	{/if}

	<Card class="overflow-hidden">
		<div class="flex items-center justify-between border-b border-border px-5 py-3.5">
			<div>
				<h2 class="font-semibold">Таблиця підключень (dbo.connections)</h2>
			</div>
		</div>

		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead class="bg-muted/60 text-xs uppercase text-muted-foreground">
					<tr>
						<th class="px-4 py-3">ID</th>
						<th class="px-4 py-3">Назва</th>
						<th class="px-4 py-3">Хост : Порт</th>
						<th class="px-4 py-3">БД</th>
						<th class="px-4 py-3">Власник</th>
						<th class="px-4 py-3">Папка</th>
						<th class="px-4 py-3">SSL</th>
						<th class="px-4 py-3 text-right">Дії</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-border">
					{#if loading}
						<tr>
							<td colspan="8" class="px-4 py-8 text-center text-muted-foreground">Завантаження...</td>
						</tr>
					{:else if connections.length === 0}
						<tr>
							<td colspan="8" class="px-4 py-8 text-center text-muted-foreground">
								Немає підключень
							</td>
						</tr>
					{:else}
						{#each connections as conn (conn.connection_id)}
							<tr class="hover:bg-muted/30">
								<td class="px-4 py-3 font-mono text-xs text-muted-foreground">{conn.connection_id}</td>
								<td class="px-4 py-3 font-medium">
									<a
										href="/connections/{conn.connection_id}"
										class="inline-flex items-center gap-1.5 text-primary hover:underline"
									>
										<span>{conn.connection_name}</span>
										<ExternalLink class="size-3.5 opacity-60" />
									</a>
								</td>
								<td class="px-4 py-3 font-mono text-xs">
									{conn.host}:{conn.port}
								</td>
								<td class="px-4 py-3">{conn.db_name}</td>
								<td class="px-4 py-3">
									<a
										href="/users/{conn.user_id}"
										class="text-sm font-medium text-blue-700 hover:underline"
									>
										{conn.owner_username ?? `#${conn.user_id}`}
									</a>
								</td>
								<td class="px-4 py-3 text-muted-foreground">{conn.folder_name ?? '—'}</td>
								<td class="px-4 py-3">
									<Badge variant={conn.ssl_mode === 'require' ? 'success' : 'secondary'}>
										{conn.ssl_mode ?? 'none'}
									</Badge>
								</td>
								<td class="px-4 py-3 text-right">
									<Button
										variant="ghost"
										size="sm"
										onclick={() => handleDelete(conn.connection_id, conn.connection_name)}
										aria-label="Видалити {conn.connection_name}"
									>
										<Trash2 class="size-4 text-destructive" />
									</Button>
								</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
	</Card>

	<Card class="p-5 space-y-4">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div>
				<h2 class="font-semibold">Користувачі (dbo.app_users)</h2>
			</div>
			<Button variant="outline" size="sm" onclick={() => (showAddUserForm = !showAddUserForm)}>
				<Plus class="size-3.5" />
				{showAddUserForm ? 'Сховати форму' : 'Додати користувача'}
			</Button>
		</div>

		{#if showAddUserForm}
			<div class="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
				<SqlErrorAlert error={userFormError} onDismiss={() => (userFormError = null)} />
				{#if userFormSuccess}
					<div class="rounded-md border border-emerald-300 bg-emerald-50 p-2.5 text-xs text-emerald-900">
						{userFormSuccess}
					</div>
				{/if}
				<form onsubmit={handleAddUser} class="grid gap-3 sm:grid-cols-4">
					<div>
						<label for="u-name" class="mb-1 block text-xs text-muted-foreground">Username</label>
						<input
							id="u-name"
							type="text"
							required
							bind:value={newUsername}
							placeholder="Напр. new_dev"
							class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
						/>
					</div>
					<div>
						<label for="u-role" class="mb-1 block text-xs text-muted-foreground">Роль</label>
						<select
							id="u-role"
							bind:value={newUserRole}
							class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
						>
							<option value="Administrator">Administrator</option>
							<option value="Developer">Developer</option>
							<option value="Tester">Tester</option>
							<option value="Analyst">Analyst</option>
							<option value="Viewer">Viewer</option>
						</select>
					</div>
					<div>
						<label for="u-pwd" class="mb-1 block text-xs text-muted-foreground">Хеш пароля</label>
						<input
							id="u-pwd"
							type="text"
							required
							bind:value={newUserPassword}
							class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
						/>
					</div>
					<div class="flex items-end">
						<Button type="submit" disabled={addingUser} class="w-full">
							{addingUser ? 'Створення...' : 'Створити'}
						</Button>
					</div>
				</form>
			</div>
		{/if}

		<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each users as u (u.user_id)}
				<a
					href="/users/{u.user_id}"
					class="flex items-center justify-between rounded-lg border border-border p-3 transition-colors hover:bg-accent"
				>
					<div>
						<div class="font-medium">{u.username}</div>
						<div class="text-xs text-muted-foreground">ID: {u.user_id} • {u.role}</div>
					</div>
					<div class="text-right">
						<Badge variant={u.connections_count === 0 ? 'warning' : 'secondary'}>
							{u.connections_count} підкл.
						</Badge>
					</div>
				</a>
			{/each}
		</div>
	</Card>

	<Card class="overflow-hidden">
		<div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
			<div class="flex flex-wrap items-center gap-2">
				<h2 class="font-semibold">Журнали тригерів ЛБ2</h2>
				<Button
					variant="outline"
					size="sm"
					onclick={handleBulkShiftPorts}
					disabled={bulkUpdating}
				>
					<Copy class="size-3.5" />
					{bulkUpdating ? 'Оновлення...' : 'Масово +1 до портів (тест 3-го рядка)'}
				</Button>
			</div>
			<div class="flex gap-1">
				<Button
					variant={activeAuditTab === 'logs' ? 'default' : 'ghost'}
					size="sm"
					onclick={() => (activeAuditTab = 'logs')}
				>
					<History class="size-3.5" />
					ConnectionLogs ({audit.connectionLogs.length})
				</Button>
				<Button
					variant={activeAuditTab === 'security' ? 'default' : 'ghost'}
					size="sm"
					onclick={() => (activeAuditTab = 'security')}
				>
					<ShieldAlert class="size-3.5" />
					SecurityAudit ({audit.securityAudit.length})
				</Button>
				<Button
					variant={activeAuditTab === 'copies' ? 'default' : 'ghost'}
					size="sm"
					onclick={() => (activeAuditTab = 'copies')}
				>
					<Copy class="size-3.5" />
					Connections_Copy ({audit.connectionsCopy.length})
				</Button>
			</div>
		</div>

		<div class="overflow-x-auto">
			{#if activeAuditTab === 'logs'}
				<table class="w-full text-left text-xs">
					<thead class="bg-muted/60 uppercase text-muted-foreground">
						<tr>
							<th class="px-4 py-2.5">Log ID</th>
							<th class="px-4 py-2.5">Підключення</th>
							<th class="px-4 py-2.5">Хост (було → стало)</th>
							<th class="px-4 py-2.5">Порт (було → стало)</th>
							<th class="px-4 py-2.5">Хто</th>
							<th class="px-4 py-2.5">Дата</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-border">
						{#each audit.connectionLogs as row (row.log_id)}
							<tr>
								<td class="px-4 py-2 font-mono">{row.log_id}</td>
								<td class="px-4 py-2">
									<a href="/connections/{row.connection_id}" class="text-primary hover:underline">
										#{row.connection_id} {row.connection_name}
									</a>
								</td>
								<td class="px-4 py-2 font-mono">{row.old_host} → {row.new_host}</td>
								<td class="px-4 py-2 font-mono">{row.old_port} → {row.new_port}</td>
								<td class="px-4 py-2">{row.modified_by}</td>
								<td class="px-4 py-2 text-muted-foreground">{formatDateTime(row.modified_date)}</td>
							</tr>
						{:else}
							<tr><td colspan="6" class="px-4 py-6 text-center text-muted-foreground">Записів ще немає</td></tr>
						{/each}
					</tbody>
				</table>
			{:else if activeAuditTab === 'security'}
				<table class="w-full text-left text-xs">
					<thead class="bg-muted/60 uppercase text-muted-foreground">
						<tr>
							<th class="px-4 py-2.5">Audit ID</th>
							<th class="px-4 py-2.5">Назва</th>
							<th class="px-4 py-2.5">Хост</th>
							<th class="px-4 py-2.5">День тижня</th>
							<th class="px-4 py-2.5">Причина</th>
							<th class="px-4 py-2.5">Дата</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-border">
						{#each audit.securityAudit as row (row.audit_id)}
							<tr>
								<td class="px-4 py-2 font-mono">{row.audit_id}</td>
								<td class="px-4 py-2 font-medium">{row.attempted_name}</td>
								<td class="px-4 py-2 font-mono">{row.attempted_host}</td>
								<td class="px-4 py-2">{row.day_of_week_num}</td>
								<td class="px-4 py-2">{row.reason}</td>
								<td class="px-4 py-2 text-muted-foreground">{formatDateTime(row.attempt_date)}</td>
							</tr>
						{:else}
							<tr><td colspan="6" class="px-4 py-6 text-center text-muted-foreground">Заблокованих спроб у вихідні ще не було</td></tr>
						{/each}
					</tbody>
				</table>
			{:else}
				<table class="w-full text-left text-xs">
					<thead class="bg-muted/60 uppercase text-muted-foreground">
						<tr>
							<th class="px-4 py-2.5">Copy ID</th>
							<th class="px-4 py-2.5">Підключення</th>
							<th class="px-4 py-2.5">Порт (було → стало)</th>
							<th class="px-4 py-2.5">Хост</th>
							<th class="px-4 py-2.5">БД</th>
							<th class="px-4 py-2.5">Дата</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-border">
						{#each audit.connectionsCopy as row (row.copy_id)}
							<tr>
								<td class="px-4 py-2 font-mono">{row.copy_id}</td>
								<td class="px-4 py-2">#{row.connection_id} {row.connection_name}</td>
								<td class="px-4 py-2 font-mono">{row.old_port} → {row.new_port}</td>
								<td class="px-4 py-2 font-mono">{row.host}</td>
								<td class="px-4 py-2">{row.db_name}</td>
								<td class="px-4 py-2 text-muted-foreground">{formatDateTime(row.updated_at)}</td>
							</tr>
						{:else}
							<tr><td colspan="6" class="px-4 py-6 text-center text-muted-foreground">Копій ще немає (спрацьовує на кожному 3-му рядку пакетного UPDATE)</td></tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</div>
	</Card>
</div>
