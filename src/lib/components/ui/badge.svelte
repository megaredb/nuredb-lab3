<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { tv, type VariantProps } from 'tailwind-variants';
	import { cn } from '$lib/utils';

	const badgeVariants = tv({
		base: 'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold transition-colors',
		variants: {
			variant: {
				default: 'border-transparent bg-primary text-primary-foreground',
				secondary: 'border-transparent bg-secondary text-secondary-foreground',
				destructive: 'border-transparent bg-destructive text-destructive-foreground',
				outline: 'text-foreground border-border',
				success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
				warning: 'border-amber-200 bg-amber-50 text-amber-800'
			}
		},
		defaultVariants: {
			variant: 'default'
		}
	});

	type Props = HTMLAttributes<HTMLSpanElement> &
		VariantProps<typeof badgeVariants> & {
			children?: Snippet;
		};

	let { class: className, variant = 'default', children, ...rest }: Props = $props();
</script>

<span class={cn(badgeVariants({ variant }), className)} {...rest}>
	{@render children?.()}
</span>
