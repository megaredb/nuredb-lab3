<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { User, Folder, Play, ExternalLink, Database, Trash2 } from 'lucide-svelte';
	import Button from '$lib/components/ui/button.svelte';
	import Badge from '$lib/components/ui/badge.svelte';
	import Card from '$lib/components/ui/card.svelte';
	import SqlErrorAlert from '$lib/components/SqlErrorAlert.svelte';
	import { formatDateTime } from '$lib/utils';
	import type { SqlErrorDetail } from '$lib/schemas/common';
	import type { UserDetailResponse, UserSummary } from '$lib/schemas/users';

	let allUsers = $state<UserSummary[]>([]);
	let detail = $state<UserDetailResponse | null>(null);
	let loading = $state(true);
	let runningProc = $state(false);
	let error = $state<SqlErrorDetail | null>(null);
	let procMessage = $state<string | null>(null);

	const userId = $derived(page.params.id);

	onMount(async () => {
		const res = await fetch('/api/users');
		if (res.ok) allUsers = await res.json();
	});

	async function loadUser(id: string) {
		loading = true;
		error = null;
		procMessage = null;
		try {
			const res = await fetch(`/api/users/${id}`);
			const data = await res.json();
			if (!res.ok) {
				error = data.error ?? {
					source: 'APPLICATION',
					code: res.status,
					message: 'Не вдалося завантажити профіль користувача'
				};
				detail = null;
				return;
			}
			detail = data;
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
		if (userId) {
			loadUser(userId);
		}
	});

	async function deleteCurrentUser() {
		if (!detail) return;
		if (
			!confirm(
				`Видалити користувача «${detail.user.username}» разом із усіма його папками та підключеннями (тригер TR_app_users_delete)?`
			)
		) {
			return;
		}
		const res = await fetch(`/api/users/${detail.user.user_id}`, { method: 'DELETE' });
		if (res.ok) {
			await goto('/');
		} else {
			const data = await res.json().catch(() => null);
			error = data?.error ?? {
				source: 'APPLICATION',
				code: res.status,
				message: 'Не вдалося видалити користувача'
			};
		}
	}

	async function runCategorizePorts() {
		if (!userId) return;
		runningProc = true;
		error = null;
		procMessage = null;
		try {
			const res = await fetch(`/api/users/${userId}/categorize-ports`, { method: 'POST' });
			const data = await res.json();
			if (!res.ok) {
				error = data.error ?? {
					source: 'APPLICATION',
					code: res.status,
					message: 'Помилка виконання процедури'
				};
				return;
			}
			procMessage = `${data.message} Оновлено підключень: ${data.connections.length}.`;
			await loadUser(userId);
		} finally {
			runningProc = false;
		}
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center gap-2">
		<span class="text-xs font-medium text-muted-foreground">Користувачі:</span>
		{#each allUsers as u (u.user_id)}
			<a
				href="/users/{u.user_id}"
				class="rounded-md border px-2.5 py-1 text-xs font-medium transition-colors {String(u.user_id) === userId
					? 'border-primary bg-primary text-primary-foreground'
					: 'border-border bg-card hover:bg-accent'}"
			>
				{u.username} ({u.connections_count})
			</a>
		{/each}
	</div>

	<SqlErrorAlert {error} onDismiss={() => (error = null)} />

	{#if procMessage}
		<div class="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
			{procMessage}
		</div>
	{/if}

	{#if loading}
		<Card class="p-8 text-center text-muted-foreground">Завантаження профілю користувача...</Card>
	{:else if detail}
		<Card class="p-6">
			<div class="flex flex-wrap items-center justify-between gap-4">
				<div class="flex items-center gap-3">
					<div class="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
						<User class="size-5" />
					</div>
					<div>
						<div class="flex items-center gap-2">
							<h1 class="text-xl font-bold">{detail.user.username}</h1>
							<Badge variant="outline">ID #{detail.user.user_id}</Badge>
							<Badge variant="secondary">{detail.user.role}</Badge>
						</div>
						<p class="mt-0.5 text-xs text-muted-foreground">
							Створено: {formatDateTime(detail.user.created_at)} • Папок: {detail.folders.length} • Підключень: {detail.connections.length}
						</p>
					</div>
				</div>

				<div class="flex flex-wrap items-center gap-2">
					<Button onclick={runCategorizePorts} disabled={runningProc}>
						<Play class="size-4" />
						{runningProc ? 'Виконання...' : 'Категоризувати порти (usp_CategorizePorts)'}
					</Button>
					<Button variant="destructive" size="sm" onclick={deleteCurrentUser}>
						<Trash2 class="size-4" />
						Видалити
					</Button>
				</div>
			</div>
		</Card>

		<Card class="p-5">
			<div class="mb-3 flex items-center gap-2">
				<Folder class="size-4 text-muted-foreground" />
				<h2 class="font-semibold">Папки користувача (dbo.connection_folders)</h2>
			</div>
			{#if detail.folders.length === 0}
				<p class="text-sm text-muted-foreground">У користувача немає створених папок.</p>
			{:else}
				<div class="flex flex-wrap gap-2">
					{#each detail.folders as f (f.connection_folder_id)}
						<div class="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-sm">
							<Folder class="size-3.5 text-primary" />
							<span>{f.folder_name}</span>
							<span class="font-mono text-xs text-muted-foreground">#{f.connection_folder_id}</span>
						</div>
					{/each}
				</div>
			{/if}
		</Card>

		<Card class="overflow-hidden">
			<div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
				<div class="flex items-center gap-2">
					<Database class="size-4 text-muted-foreground" />
					<h2 class="font-semibold">
						Підключення користувача (таблична функція <code>dbo.udf_GetConnectionsByUser({detail.user.user_id})</code>)
					</h2>
				</div>
				<Badge variant="secondary">{detail.connections.length}</Badge>
			</div>

			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="bg-muted/60 text-xs uppercase text-muted-foreground">
						<tr>
							<th class="px-4 py-2.5">ID</th>
							<th class="px-4 py-2.5">Назва підключення</th>
							<th class="px-4 py-2.5">Хост</th>
							<th class="px-4 py-2.5">Порт</th>
							<th class="px-4 py-2.5">БД</th>
							<th class="px-4 py-2.5">SSL</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-border">
						{#each detail.connections as conn (conn.connection_id)}
							<tr class="hover:bg-muted/30">
								<td class="px-4 py-2.5 font-mono text-xs">{conn.connection_id}</td>
								<td class="px-4 py-2.5 font-medium">
									<a
										href="/connections/{conn.connection_id}"
										class="inline-flex items-center gap-1.5 text-primary hover:underline"
									>
										<span>{conn.connection_name}</span>
										<ExternalLink class="size-3.5 opacity-60" />
									</a>
								</td>
								<td class="px-4 py-2.5 font-mono text-xs">{conn.host}</td>
								<td class="px-4 py-2.5 font-mono text-xs font-semibold">{conn.port}</td>
								<td class="px-4 py-2.5">{conn.db_name}</td>
								<td class="px-4 py-2.5">
									<Badge variant="secondary">{conn.ssl_mode ?? 'none'}</Badge>
								</td>
							</tr>
						{:else}
							<tr>
								<td colspan="6" class="px-4 py-6 text-center text-muted-foreground">
									Функція повернула 0 рядків.
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>
	{/if}
</div>
