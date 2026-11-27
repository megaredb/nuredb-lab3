<script lang="ts">
	import { AlertTriangle, X } from 'lucide-svelte';
	import type { SqlErrorDetail } from '$lib/schemas/common';

	let {
		error,
		onDismiss
	}: {
		error: SqlErrorDetail | null;
		onDismiss?: () => void;
	} = $props();
</script>

{#if error}
	<div
		role="alert"
		class="rounded-lg border border-red-300 bg-red-50 p-4 text-red-950 shadow-xs"
	>
		<div class="flex items-start justify-between gap-3">
			<div class="flex items-start gap-3">
				<AlertTriangle class="mt-0.5 size-5 shrink-0 text-red-600" />
				<div class="space-y-1.5">
					<div class="flex flex-wrap items-center gap-2">
						<span class="font-semibold text-red-900">
							{#if error.source === 'SQL_SERVER'}
								Виключення MS SQL Server
							{:else if error.source === 'VALIDATION'}
								Помилка валідації запиту
							{:else}
								Помилка застосунку
							{/if}
						</span>
						<span class="rounded bg-red-200/80 px-1.5 py-0.5 font-mono text-xs font-semibold text-red-900">
							Код: {error.code}
						</span>
						{#if error.procedure}
							<span class="rounded bg-red-100 px-1.5 py-0.5 font-mono text-xs text-red-800">
								Підпрограма: {error.procedure}
							</span>
						{/if}
						{#if error.line}
							<span class="rounded bg-red-100 px-1.5 py-0.5 font-mono text-xs text-red-800">
								Рядок: {error.line}
							</span>
						{/if}
						{#if error.severity}
							<span class="rounded bg-red-100 px-1.5 py-0.5 font-mono text-xs text-red-800">
								Severity: {error.severity}
							</span>
						{/if}
					</div>
					<p class="text-sm text-red-900">{error.message}</p>
				</div>
			</div>
			{#if onDismiss}
				<button
					type="button"
					onclick={onDismiss}
					class="rounded p-1 text-red-700 hover:bg-red-200/60 cursor-pointer"
					aria-label="Закрити повідомлення про помилку"
				>
					<X class="size-4" />
				</button>
			{/if}
		</div>
	</div>
{/if}
