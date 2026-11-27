<script lang="ts">
	import { FunctionSquare, Table2, AlertTriangle, Search, Play, ExternalLink } from 'lucide-svelte';
	import Button from '$lib/components/ui/button.svelte';
	import Badge from '$lib/components/ui/badge.svelte';
	import Card from '$lib/components/ui/card.svelte';
	import SqlErrorAlert from '$lib/components/SqlErrorAlert.svelte';
	import type { SqlErrorDetail } from '$lib/schemas/common';
	import type { ConnectionsByUserResponse, CountByHostResponse } from '$lib/schemas/functions';

	// udf_CountConnectionsByHost
	let hostSubstring = $state('10.0.');
	let scalarLoading = $state(false);
	let scalarResult = $state<CountByHostResponse | null>(null);

	// udf_GetConnectionsByUser
	let targetUserId = $state(1);
	let tableLoading = $state(false);
	let tableResult = $state<ConnectionsByUserResponse | null>(null);

	// SQL-виключення
	let exceptionLoading = $state(false);
	let sqlError = $state<SqlErrorDetail | null>(null);
	let rawJson = $state<string | null>(null);

	async function runScalar(sub?: string) {
		if (sub !== undefined) hostSubstring = sub;
		scalarLoading = true;
		try {
			const res = await fetch(
				`/api/functions/count-by-host?substring=${encodeURIComponent(hostSubstring)}`
			);
			if (res.ok) scalarResult = await res.json();
		} finally {
			scalarLoading = false;
		}
	}

	async function runTableFunc(uid?: number) {
		if (uid !== undefined) targetUserId = uid;
		tableLoading = true;
		try {
			const res = await fetch(`/api/functions/connections-by-user/${targetUserId}`);
			if (res.ok) tableResult = await res.json();
		} finally {
			tableLoading = false;
		}
	}

	async function triggerException(kind: 'missing_user' | 'empty_user' | 'bad_port' | 'duplicate') {
		exceptionLoading = true;
		sqlError = null;
		rawJson = null;
		try {
			let res: Response;
			if (kind === 'missing_user') {
				res = await fetch('/api/users/99999/categorize-ports', { method: 'POST' });
			} else if (kind === 'empty_user') {
				res = await fetch('/api/users/6/categorize-ports', { method: 'POST' });
			} else if (kind === 'bad_port') {
				res = await fetch('/api/connections', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						user_id: 1,
						connection_folder_id: 1,
						connection_name: 'Bad Port Demo',
						host: '10.0.0.77',
						port: 99999,
						db_name: 'demo',
						db_user: 'sa',
						db_password_encrypted: 'enc_demo',
						ssl_mode: 'require'
					})
				});
			} else {
				res = await fetch('/api/connections', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						user_id: 1,
						connection_folder_id: 1,
						connection_name: 'Prod Main',
						host: '10.0.0.77',
						port: 5432,
						db_name: 'demo',
						db_user: 'sa',
						db_password_encrypted: 'enc_demo',
						ssl_mode: 'require'
					})
				});
			}

			const data = await res.json();
			rawJson = JSON.stringify({ httpStatus: res.status, body: data }, null, 2);
			if (!res.ok && data.error) {
				sqlError = data.error;
			}
		} finally {
			exceptionLoading = false;
		}
	}
</script>

<div class="space-y-6">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">Функції БД та обробка SQL-виключень</h1>
	</div>

	<div class="grid gap-6 lg:grid-cols-2">
		<Card class="p-5 space-y-4">
			<div class="flex items-center gap-2">
				<FunctionSquare class="size-5 text-primary" />
				<div>
					<h2 class="font-semibold">Скалярна функція</h2>
					<p class="font-mono text-xs text-muted-foreground">dbo.udf_CountConnectionsByHost(@HostSubstring)</p>
				</div>
			</div>

			<form
				onsubmit={(e) => {
					e.preventDefault();
					runScalar();
				}}
				class="flex gap-2"
			>
				<input
					type="text"
					bind:value={hostSubstring}
					placeholder="Підрядок хосту (напр. 10.0.)"
					class="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm"
				/>
				<Button type="submit" disabled={scalarLoading}>
					<Search class="size-4" />
					Порахувати
				</Button>
			</form>

			<div class="flex flex-wrap gap-1.5">
				{#each ['10.0.', 'localhost', '192.168.', 'oracle.com'] as preset (preset)}
					<Button variant="outline" size="sm" onclick={() => runScalar(preset)}>
						{preset}
					</Button>
				{/each}
			</div>

			{#if scalarResult}
				<div class="rounded-lg border border-border bg-muted/40 p-4">
					<div class="text-xs text-muted-foreground">
						Результат для підрядка <code class="font-semibold text-foreground">"{scalarResult.substring}"</code>:
					</div>
					<div class="mt-1 text-3xl font-bold text-primary">{scalarResult.count}</div>
				</div>
			{/if}
		</Card>

		<Card class="p-5 space-y-4">
			<div class="flex items-center gap-2">
				<Table2 class="size-5 text-primary" />
				<div>
					<h2 class="font-semibold">Таблична функція</h2>
					<p class="font-mono text-xs text-muted-foreground">dbo.udf_GetConnectionsByUser(@UserId)</p>
				</div>
			</div>

			<form
				onsubmit={(e) => {
					e.preventDefault();
					runTableFunc();
				}}
				class="flex gap-2"
			>
				<input
					type="number"
					bind:value={targetUserId}
					placeholder="User ID"
					class="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm"
				/>
				<Button type="submit" disabled={tableLoading}>
					<Play class="size-4" />
					Виконати
				</Button>
			</form>

			<div class="flex flex-wrap gap-1.5">
				{#each [1, 2, 3, 4, 6, 999] as uid (uid)}
					<Button variant="outline" size="sm" onclick={() => runTableFunc(uid)}>
						User #{uid}
					</Button>
				{/each}
			</div>

			{#if tableResult}
				<div class="overflow-x-auto rounded-lg border border-border">
					<table class="w-full text-left text-xs">
						<thead class="bg-muted/60 uppercase text-muted-foreground">
							<tr>
								<th class="px-3 py-2">Назва</th>
								<th class="px-3 py-2">Хост:Порт</th>
								<th class="px-3 py-2">БД</th>
								<th class="px-3 py-2">SSL</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-border">
							{#each tableResult.rows as row (row.connection_id)}
								<tr>
									<td class="px-3 py-2 font-medium">
										<a href="/connections/{row.connection_id}" class="inline-flex items-center gap-1 text-primary hover:underline">
											{row.connection_name}
											<ExternalLink class="size-3" />
										</a>
									</td>
									<td class="px-3 py-2 font-mono">{row.host}:{row.port}</td>
									<td class="px-3 py-2">{row.db_name}</td>
									<td class="px-3 py-2"><Badge variant="secondary">{row.ssl_mode ?? 'none'}</Badge></td>
								</tr>
							{:else}
								<tr>
									<td colspan="4" class="px-3 py-4 text-center text-muted-foreground">
										Для user_id={tableResult.userId} підключень не знайдено (0 рядків).
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</Card>
	</div>
	<Card class="p-5 space-y-4">
		<div class="flex items-center gap-2">
			<AlertTriangle class="size-5 text-red-600" />
			<div>
				<h2 class="font-semibold">Тестування корист. виключень MS SQL Server</h2>
			</div>
		</div>

		<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
			<Button variant="outline" disabled={exceptionLoading} onclick={() => triggerException('missing_user')}>
				THROW 50001 (ID=99999)
			</Button>
			<Button variant="outline" disabled={exceptionLoading} onclick={() => triggerException('empty_user')}>
				THROW 50001 (guest_empty)
			</Button>
			<Button variant="outline" disabled={exceptionLoading} onclick={() => triggerException('bad_port')}>
				THROW 50002 (порт 99999)
			</Button>
			<Button variant="outline" disabled={exceptionLoading} onclick={() => triggerException('duplicate')}>
				THROW 50004 (дубль назви)
			</Button>
		</div>

		<SqlErrorAlert error={sqlError} onDismiss={() => (sqlError = null)} />

		{#if rawJson}
			<div>
				<div class="mb-1 text-xs font-medium text-muted-foreground">Відповідь REST API (JSON):</div>
				<pre class="overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-100">{rawJson}</pre>
			</div>
		{/if}
	</Card>
</div>
