<script lang="ts">
	import { page } from '$app/state';
	import { ArrowLeft, Database, Save, History, Copy, Folder, User } from 'lucide-svelte';
	import Button from '$lib/components/ui/button.svelte';
	import Badge from '$lib/components/ui/badge.svelte';
	import Card from '$lib/components/ui/card.svelte';
	import SqlErrorAlert from '$lib/components/SqlErrorAlert.svelte';
	import { formatDateTime } from '$lib/utils';
	import type { SqlErrorDetail } from '$lib/schemas/common';
	import type { ConnectionDetailResponse } from '$lib/schemas/connections';

	let detail = $state<ConnectionDetailResponse | null>(null);
	let loading = $state(true);
	let error = $state<SqlErrorDetail | null>(null);
	let saving = $state(false);
	let saveMessage = $state<string | null>(null);

	let editName = $state('');
	let editHost = $state('');
	let editPort = $state(5432);

	const connectionId = $derived(page.params.id);

	async function loadDetail(id: string) {
		loading = true;
		error = null;
		try {
			const res = await fetch(`/api/connections/${id}`);
			const data = await res.json();
			if (!res.ok) {
				error = data.error ?? {
					source: 'APPLICATION',
					code: res.status,
					message: 'Не вдалося завантажити підключення'
				};
				detail = null;
				return;
			}
			detail = data;
			editName = data.connection.connection_name;
			editHost = data.connection.host;
			editPort = data.connection.port;
		} catch (e) {
			error = {
				source: 'APPLICATION',
				code: 500,
				message: e instanceof Error ? e.message : 'Помилка запиту'
			};
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		if (connectionId) {
			loadDetail(connectionId);
		}
	});

	async function handleUpdate(e: SubmitEvent) {
		e.preventDefault();
		if (!connectionId) return;
		saving = true;
		error = null;
		saveMessage = null;
		try {
			const res = await fetch(`/api/connections/${connectionId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					connection_name: editName,
					host: editHost,
					port: Number(editPort)
				})
			});
			const data = await res.json();
			if (!res.ok) {
				error = data.error ?? {
					source: 'APPLICATION',
					code: res.status,
					message: 'Помилка оновлення'
				};
				return;
			}
			saveMessage = 'Підключення оновлено! Тригер tr_connections_update_audit додав новий запис в історію нижче.';
			await loadDetail(connectionId);
		} finally {
			saving = false;
		}
	}
</script>

<div class="space-y-6">
	<div class="flex items-center gap-3">
		<a
			href="/"
			class="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
		>
			<ArrowLeft class="size-4" />
			Назад до списку
		</a>
	</div>

	<SqlErrorAlert {error} onDismiss={() => (error = null)} />

	{#if loading}
		<Card class="p-8 text-center text-muted-foreground">Завантаження деталей підключення...</Card>
	{:else if detail}
		<Card class="p-6">
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div class="flex items-start gap-3">
					<div class="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
						<Database class="size-5" />
					</div>
					<div>
						<div class="flex flex-wrap items-center gap-2">
							<h1 class="text-xl font-bold">{detail.connection.connection_name}</h1>
							<Badge variant="outline">ID #{detail.connection.connection_id}</Badge>
							<Badge variant={detail.connection.ssl_mode === 'require' ? 'success' : 'secondary'}>
								SSL: {detail.connection.ssl_mode ?? 'none'}
							</Badge>
						</div>
						<p class="mt-1 font-mono text-sm text-muted-foreground">
							{detail.connection.db_user}@{detail.connection.host}:{detail.connection.port}/{detail.connection.db_name}
						</p>
					</div>
				</div>

				<div class="flex flex-wrap gap-3 text-sm">
					<a
						href="/users/{detail.connection.user_id}"
						class="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 hover:bg-accent"
					>
						<User class="size-4 text-muted-foreground" />
						<span>{detail.connection.owner_username}</span>
						<span class="text-xs text-muted-foreground">({detail.connection.owner_role})</span>
					</a>
					<div class="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-muted-foreground">
						<Folder class="size-4" />
						<span>{detail.connection.folder_name ?? 'Без папки'}</span>
					</div>
				</div>
			</div>

			<form onsubmit={handleUpdate} class="mt-6 border-t border-border pt-5">
				<div class="mb-3 flex items-center justify-between">
					<h2 class="text-sm font-semibold">Оновити параметри (спрацює тригер tr_connections_update_audit)</h2>
				</div>
				{#if saveMessage}
					<div class="mb-3 rounded-md border border-emerald-300 bg-emerald-50 p-2.5 text-xs text-emerald-900">
						{saveMessage}
					</div>
				{/if}
				<div class="grid gap-3 sm:grid-cols-4">
					<div>
						<label for="e-name" class="mb-1 block text-xs text-muted-foreground">Назва</label>
						<input
							id="e-name"
							type="text"
							required
							bind:value={editName}
							class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
						/>
					</div>
					<div>
						<label for="e-host" class="mb-1 block text-xs text-muted-foreground">Хост</label>
						<input
							id="e-host"
							type="text"
							required
							bind:value={editHost}
							class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
						/>
					</div>
					<div>
						<label for="e-port" class="mb-1 block text-xs text-muted-foreground">Порт</label>
						<input
							id="e-port"
							type="number"
							min="1"
							max="65535"
							required
							bind:value={editPort}
							class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
						/>
					</div>
					<div class="flex items-end">
						<Button type="submit" disabled={saving} class="w-full">
							<Save class="size-4" />
							{saving ? 'Збереження...' : 'Зберегти зміни'}
						</Button>
					</div>
				</div>
			</form>
		</Card>

		<Card class="overflow-hidden">
			<div class="flex items-center gap-2 border-b border-border px-5 py-3.5">
				<History class="size-4 text-muted-foreground" />
				<h2 class="font-semibold">Історія змін підключення (dbo.ConnectionLogs)</h2>
				<Badge variant="secondary">{detail.logs.length}</Badge>
			</div>
			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="bg-muted/60 text-xs uppercase text-muted-foreground">
						<tr>
							<th class="px-4 py-2.5">Log ID</th>
							<th class="px-4 py-2.5">Старий хост</th>
							<th class="px-4 py-2.5">Новий хост</th>
							<th class="px-4 py-2.5">Старий порт</th>
							<th class="px-4 py-2.5">Новий порт</th>
							<th class="px-4 py-2.5">Змінив</th>
							<th class="px-4 py-2.5">Дата</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-border">
						{#each detail.logs as log (log.log_id)}
							<tr>
								<td class="px-4 py-2.5 font-mono text-xs">{log.log_id}</td>
								<td class="px-4 py-2.5 font-mono text-xs text-muted-foreground">{log.old_host}</td>
								<td class="px-4 py-2.5 font-mono text-xs font-medium">{log.new_host}</td>
								<td class="px-4 py-2.5 font-mono text-xs text-muted-foreground">{log.old_port}</td>
								<td class="px-4 py-2.5 font-mono text-xs font-medium">{log.new_port}</td>
								<td class="px-4 py-2.5 text-xs">{log.modified_by}</td>
								<td class="px-4 py-2.5 text-xs text-muted-foreground">{formatDateTime(log.modified_date)}</td>
							</tr>
						{:else}
							<tr>
								<td colspan="7" class="px-4 py-6 text-center text-muted-foreground">
									Історія змін порожня
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>

		<Card class="overflow-hidden">
			<div class="flex items-center gap-2 border-b border-border px-5 py-3.5">
				<Copy class="size-4 text-muted-foreground" />
				<h2 class="font-semibold">Копії оновлень порту (dbo.Connections_Copy)</h2>
				<Badge variant="secondary">{detail.copies.length}</Badge>
			</div>
			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="bg-muted/60 text-xs uppercase text-muted-foreground">
						<tr>
							<th class="px-4 py-2.5">Copy ID</th>
							<th class="px-4 py-2.5">Старий порт</th>
							<th class="px-4 py-2.5">Новий порт</th>
							<th class="px-4 py-2.5">Хост</th>
							<th class="px-4 py-2.5">БД</th>
							<th class="px-4 py-2.5">Дата</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-border">
						{#each detail.copies as cp (cp.copy_id)}
							<tr>
								<td class="px-4 py-2.5 font-mono text-xs">{cp.copy_id}</td>
								<td class="px-4 py-2.5 font-mono text-xs">{cp.old_port}</td>
								<td class="px-4 py-2.5 font-mono text-xs font-medium">{cp.new_port}</td>
								<td class="px-4 py-2.5 font-mono text-xs">{cp.host}</td>
								<td class="px-4 py-2.5 text-xs">{cp.db_name}</td>
								<td class="px-4 py-2.5 text-xs text-muted-foreground">{formatDateTime(cp.updated_at)}</td>
							</tr>
						{:else}
							<tr>
								<td colspan="6" class="px-4 py-6 text-center text-muted-foreground">
									Для цього підключення ще немає записів у Connections_Copy.
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>
	{/if}
</div>
