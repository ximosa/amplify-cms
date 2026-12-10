import { createClient, createClientFromEnv } from '@aws-amplifygen3/backend-client-js';

type BackendClient = ReturnType<typeof createClient>;

export function getServerBackend(): BackendClient {
	return createClientFromEnv();
}

export function getUserBackend(token: string): BackendClient {
	const url = process.env.AMPLIFY_BACKEND_URL;
	const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
	if (!url || !key) throw new Error('Falta la configuración de Amplify para esta ruta.');
	return createClient(url, key, { webTokenProvider: () => token });
}
