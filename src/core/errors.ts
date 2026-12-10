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
	const knownErrors: Record<string, { status: number; message: string }> = {
		invalid_credential: { status: 401, message: 'La sesión ha caducado. Inicia sesión de nuevo.' },
		PGRST301: { status: 401, message: 'La sesión ha caducado. Inicia sesión de nuevo.' },
		PGRST302: { status: 401, message: 'La sesión ha caducado. Inicia sesión de nuevo.' },
		'42501': { status: 403, message: 'No tienes permiso para realizar esta operación.' },
		'23505': { status: 409, message: 'Ya existe un registro con esos datos.' },
		'40001': { status: 409, message: 'El registro cambió mientras se procesaba. Vuelve a intentarlo.' },
		'23503': { status: 422, message: 'Una de las relaciones seleccionadas ya no existe.' },
		'23502': { status: 400, message: 'Falta un campo obligatorio.' },
		'22P02': { status: 400, message: 'Uno de los valores enviados no es válido.' },
		'57014': { status: 503, message: 'La operación tardó demasiado. Vuelve a intentarlo.' },
	};
	const mapped = knownErrors[code];
	const status = mapped?.status ?? 500;
	const message = mapped?.message ?? 'No se pudo completar la operación.';
	return new AppError(message, code, status, { cause: error });
}

export function errorMessage(error: unknown, fallback = 'No se pudo completar la operación.') {
	return error instanceof Error ? error.message : fallback;
}
