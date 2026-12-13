import { createClient } from '@aws-amplifygen3/backend-client-js';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';

type BackendClient = ReturnType<typeof createClient>;

let serviceClient: BackendClient | undefined;

/**
 * Cliente de servidor sin una sesión de usuario, con privilegios
 * `service_role` (bypassa RLS). En esta versión de
 * @aws-amplifygen3/backend-client-js las API keys secretas han sido
 * eliminadas: el rol de servicio se obtiene firmando las peticiones con
 * SigV4 (`awsCredentialsProvider`), sin ninguna clave en variables de
 * entorno. En Amplify las credenciales del rol de ejecución del compute
 * llegan por la cadena por defecto (fromNodeProviderChain); en local
 * (`aws amplifygen3 local run`, URL en loopback) la librería firma con
 * credenciales placeholder y el gateway local otorga igualmente
 * service_role. Nunca usar en el navegador.
 */
export function getServerBackend(): BackendClient {
	const url = process.env.AMPLIFY_BACKEND_URL;
	if (!url) throw new Error('Falta la configuración del backend de servidor: AMPLIFY_BACKEND_URL.');
	serviceClient ??= createClient(url, { awsCredentialsProvider: fromNodeProviderChain() });
	return serviceClient;
}

export function getUserBackend(token: string): BackendClient {
	const url = process.env.AMPLIFY_BACKEND_URL;
	const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
	if (!url || !key) throw new Error('Falta la configuración de Amplify para esta ruta.');
	return createClient(url, key, { webTokenProvider: () => token });
}
