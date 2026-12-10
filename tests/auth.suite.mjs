import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

export function registerAuthTests(load) {
	describe('auth.service resolveSafeAdminNext', () => {
		it('accepts safe internal /admin routes and preserves query params', async () => {
			const { resolveSafeAdminNext } = await load('/src/features/auth/auth.service.ts');
			assert.equal(resolveSafeAdminNext('/admin'), '/admin');
			assert.equal(resolveSafeAdminNext('/admin/posts/new'), '/admin/posts/new');
			assert.equal(resolveSafeAdminNext('/admin/posts/42/edit?draft=1'), '/admin/posts/42/edit?draft=1');
		});

		it('rejects external URLs, protocol-relative paths, non-admin paths, and login loop', async () => {
			const { resolveSafeAdminNext } = await load('/src/features/auth/auth.service.ts');
			assert.equal(resolveSafeAdminNext(null), '/admin');
			assert.equal(resolveSafeAdminNext(''), '/admin');
			assert.equal(resolveSafeAdminNext('/'), '/admin');
			assert.equal(resolveSafeAdminNext('/posts/hola'), '/admin');
			assert.equal(resolveSafeAdminNext('https://evil.test/admin'), '/admin');
			assert.equal(resolveSafeAdminNext('//evil.test/admin'), '/admin');
			assert.equal(resolveSafeAdminNext('/\\evil.test'), '/admin');
			assert.equal(resolveSafeAdminNext('/admin-fake'), '/admin');
			assert.equal(resolveSafeAdminNext('/admin/acceso'), '/admin');
			assert.equal(resolveSafeAdminNext('/admin/acceso?next=/admin'), '/admin');
		});
	});
}
