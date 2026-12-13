import { AppError } from './errors';

export interface AuthorizationClaims {
	sub: string;
	email: string | null;
	name: string | null;
	expiresAt: number | null;
}

/** Extrae el bearer token de la cabecera Authorization. */
export function authorizationToken(request: Request): string | null {
	const header = request.headers.get('authorization');
	if (!header) return null;
	const match = /^Bearer\s+(.+)$/i.exec(header);
	if (!match) {
		throw new AppError('La cabecera de autorización no es válida.', 'INVALID_CREDENTIAL', 401);
	}
	return match[1];
}

export function requiredAuthorizationToken(request: Request): string {
	const token = authorizationToken(request);
	if (!token) throw new AppError('Autenticación requerida.', 'UNAUTHENTICATED', 401);
	return token;
}

/**
 * Lee las claims del JWT de sesión. No sustituye la validación criptográfica: cada
 * consulta a la Data API sigue enviando el token y el backend lo verifica. Se usa
 * solo para conocer la identidad del usuario en el servidor (saludo, roles) cuando
 * la petición llega con bearer token y no con la cookie del cliente de Auth.
 */
export function authorizationClaims(token: string): AuthorizationClaims {
	const parts = token.split('.');
	if (parts.length !== 3) {
		throw new AppError('La sesión no es válida. Inicia sesión de nuevo.', 'UNAUTHENTICATED', 401);
	}

	let payload: unknown;
	try {
		payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
	} catch {
		throw new AppError('La sesión no es válida. Inicia sesión de nuevo.', 'UNAUTHENTICATED', 401);
	}

	if (!payload || typeof payload !== 'object') {
		throw new AppError('La sesión no es válida. Inicia sesión de nuevo.', 'UNAUTHENTICATED', 401);
	}

	const claims = payload as Record<string, unknown>;
	const sub = typeof claims.sub === 'string' ? claims.sub.trim() : '';
	if (!sub) {
		throw new AppError('La sesión no es válida. Inicia sesión de nuevo.', 'UNAUTHENTICATED', 401);
	}

	const exp = typeof claims.exp === 'number' && Number.isFinite(claims.exp) ? claims.exp * 1000 : null;
	if (exp !== null && exp <= Date.now()) {
		throw new AppError('La sesión ha caducado. Inicia sesión de nuevo.', 'UNAUTHENTICATED', 401);
	}

	return {
		sub,
		email: typeof claims.email === 'string' && claims.email.trim() ? claims.email.trim() : null,
		name: typeof claims.name === 'string' && claims.name.trim() ? claims.name.trim() : null,
		expiresAt: exp,
	};
}
