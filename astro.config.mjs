// @ts-check
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import amplify from '@aws-amplifygen3/adapter-astro';

// El código de servidor lee process.env (variables inyectadas en tiempo de
// ejecución por Amplify). Vite solo carga .env en import.meta.env, así que las
// copiamos sin pisar las que ya existan (por ejemplo las de `local run`).
const fileEnv = loadEnv(process.env.NODE_ENV === 'production' ? 'production' : 'development', process.cwd(), '');
for (const [key, value] of Object.entries(fileEnv)) {
	if (process.env[key] === undefined) process.env[key] = value;
}

// https://astro.build/config
export default defineConfig({
	output: 'server',
	adapter: amplify(),
	prefetch: {
		prefetchAll: true,
		defaultStrategy: 'hover',
	},
	vite: {
		plugins: [tailwindcss()],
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
