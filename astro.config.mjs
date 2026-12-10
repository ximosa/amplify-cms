// @ts-check
import { defineConfig } from 'astro/config';
import amplify from '@aws-amplifygen3/adapter-astro';

// https://astro.build/config
export default defineConfig({
	output: 'server',
	adapter: amplify(),
	vite: {
		define: {
			'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
			'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
		},
	},
});
