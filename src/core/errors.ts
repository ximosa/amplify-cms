export class AppError extends Error {
	constructor(
		message: string,
		readonly code: string,
		readonly status: number,
		options?: ErrorOptions,
	) {
		super(message, options);
		this.name = 'AppError';
	}
}

export function normalizeBackendError(error: unknown): AppError {
	const backendError = error as { message?: string; code?: string } | null;
	const code = backendError?.code ?? 'BACKEND_ERROR';
	const status = code === 'invalid_credential' ? 401 : code === '23505' ? 409 : 500;
	const message = status === 401
		? 'La sesión ha caducado. Inicia sesión de nuevo.'
		: status === 409
			? 'Ya existe un registro con esos datos.'
			: backendError?.message || 'No se pudo completar la operación.';
	return new AppError(message, code, status, { cause: error });
}

export function errorMessage(error: unknown, fallback = 'No se pudo completar la operación.') {
	return error instanceof Error ? error.message : fallback;
}
