// @ts-check
import { defineConfig } from 'astro/config';
import amplify from '@aws-amplifygen3/adapter-astro';

// https://astro.build/config
export default defineConfig({
	output: 'server',
	adapter: amplify(),
	prefetch: {
		prefetchAll: true,
		defaultStrategy: 'hover',
	},
	vite: {
		ssr: {
			// Empaqueta el SDK de S3 en el bundle del servidor: evita que el adaptador
			// tenga que copiar su árbol de dependencias al artefacto de despliegue.
			noExternal: [/^@aws-sdk\//, /^@smithy\//],
		},
		define: {
			'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
			'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
		},
	},
});
