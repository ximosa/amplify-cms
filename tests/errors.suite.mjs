import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

export function registerErrorsTests(load) {
	describe('core/errors', () => {
		it('maps known database/auth codes and hides internal 500 messages', async () => {
			const { normalizeBackendError } = await load('/src/core/errors.ts');

			assert.equal(normalizeBackendError({ code: 'invalid_credential', message: 'raw' }).status, 401);
			assert.equal(normalizeBackendError({ code: '42501', message: 'rls' }).status, 403);
			assert.equal(normalizeBackendError({ code: '23505', message: 'dup' }).status, 409);
			assert.equal(normalizeBackendError({ code: '23503', message: 'fk' }).status, 422);
			assert.equal(normalizeBackendError({ code: '22P02', message: 'syntax' }).status, 400);

			const unknown = normalizeBackendError({ code: 'XX000', message: 'secret postgres detail' });
			assert.equal(unknown.status, 500);
			assert.equal(unknown.message, 'No se pudo completar la operación.');
		});
	});
}
