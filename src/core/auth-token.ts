import { AppError } from './errors';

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
