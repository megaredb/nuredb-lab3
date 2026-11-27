import path from 'node:path';
import adapter from '@sveltejs/adapter-node';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	resolve: {
		alias: {
			$lib: path.resolve('src/lib')
		}
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			adapter: adapter()
		})
	]
});
