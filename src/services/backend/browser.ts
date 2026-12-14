
import { createClient } from '@aws-amplifygen3/backend-client-js';

type BackendClient = ReturnType<typeof createClient>;
let client: BackendClient | undefined;

export function getBrowserBackend(): BackendClient {
        const url = import.meta.env.PUBLIC_AMPLIFY_BACKEND_URL;
        const key = import.meta.env.PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY;
        if (!url || !key) {
                throw new Error('El backend Amplify aún no está configurado. Ejecuta aws amplifygen3 local run.');
        }
        client ??= createClient(url, key);
        return client;
}
