import { AppError } from './errors';

export function apiErrorResponse(error: unknown): Response {
	if (error instanceof AppError) {
		return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
	}
	console.error('[api] Unhandled request error', error);
	return Response.json(
		{ error: { code: 'INTERNAL_ERROR', message: 'No se pudo completar la operación.' } },
		{ status: 500 },
	);
}

export function apiValidationResponse(message: string): Response {
	return Response.json({ error: { code: 'INVALID_INPUT', message } }, { status: 400 });
}
