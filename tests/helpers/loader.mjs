import { createServer } from 'vite';

export async function createTsLoader() {
	const server = await createServer({
		server: { middlewareMode: true },
		appType: 'custom',
		optimizeDeps: { noDiscovery: true },
		logLevel: 'silent',
	});
	return {
		load: (modulePath) => server.ssrLoadModule(modulePath),
		close: () => server.close(),
	};
}
