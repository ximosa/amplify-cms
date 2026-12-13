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

	describe('auth-token authorizationClaims', () => {
		function token(payload) {
			const encode = value => Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
			return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.firma`;
		}

		it('reads the subject, email, and name from a session JWT', async () => {
			const { authorizationClaims } = await load('/src/core/auth-token.ts');
			const claims = authorizationClaims(token({
				sub: 'user-1',
				email: 'autora@example.com',
				name: 'Autora',
				exp: Math.floor(Date.now() / 1000) + 60,
			}));
			assert.equal(claims.sub, 'user-1');
			assert.equal(claims.email, 'autora@example.com');
			assert.equal(claims.name, 'Autora');
			assert.equal(typeof claims.expiresAt, 'number');
		});

		it('rejects malformed and expired tokens', async () => {
			const { authorizationClaims } = await load('/src/core/auth-token.ts');
			assert.throws(() => authorizationClaims('no-es-un-jwt'), /sesión no es válida/);
			assert.throws(() => authorizationClaims(token({ email: 'sin-sub@example.com' })), /sesión no es válida/);
			assert.throws(
				() => authorizationClaims(token({ sub: 'user-1', exp: Math.floor(Date.now() / 1000) - 60 })),
				/sesión ha caducado/,
			);
		});
	});
}
