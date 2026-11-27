<script lang="ts">
	import { page } from '$app/state';
	import { Database, Users, FunctionSquare, FileCode2 } from 'lucide-svelte';

	const navItems = [
		{ href: '/', label: 'Підключення та Аудит', icon: Database },
		{ href: '/users/1', label: 'Користувачі', icon: Users, matchPrefix: '/users' },
		{ href: '/functions', label: 'Функції та Виключення', icon: FunctionSquare }
	];

	function isActive(href: string, matchPrefix?: string): boolean {
		const path = page.url.pathname;
		if (matchPrefix) return path.startsWith(matchPrefix);
		if (href === '/') return path === '/' || path.startsWith('/connections');
		return path.startsWith(href);
	}
</script>

<header class="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
	<div class="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
		<a href="/" class="flex items-center gap-2 font-semibold tracking-tight text-foreground">
			<span>Менеджер підключень</span>
		</a>

		<nav class="flex items-center gap-1">
			{#each navItems as item (item.href)}
				{@const Icon = item.icon}
				<a
					href={item.href}
					class="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors {isActive(
						item.href,
						item.matchPrefix
					)
						? 'bg-primary text-primary-foreground'
						: 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}"
				>
					<Icon class="size-4" />
					<span class="hidden md:inline">{item.label}</span>
				</a>
			{/each}

			<a
				href="/api/docs"
				target="_blank"
				rel="noreferrer"
				class="ml-1 inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
			>
				<FileCode2 class="size-4 text-emerald-600" />
				<span>Swagger</span>
			</a>
		</nav>
	</div>
</header>
