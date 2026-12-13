import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

export function registerPermissionsTests(load) {
	describe('permissions hasRole/hasPermission', () => {
		it('grants a higher role the permissions of lower roles', async () => {
			const { hasRole } = await load('/src/core/permissions.ts');
			assert.equal(hasRole(['super_admin'], 'author'), true);
			assert.equal(hasRole(['super_admin'], 'editor'), true);
			assert.equal(hasRole(['super_admin'], 'super_admin'), true);
			assert.equal(hasRole(['editor'], 'author'), true);
			assert.equal(hasRole(['author'], 'author'), true);
		});

		it('denies lower roles higher requirements', async () => {
			const { hasRole } = await load('/src/core/permissions.ts');
			assert.equal(hasRole(['reader'], 'author'), false);
			assert.equal(hasRole(['author'], 'editor'), false);
			assert.equal(hasRole(['editor'], 'super_admin'), false);
			assert.equal(hasRole([], 'reader'), false);
			assert.equal(hasRole(['rol_inventado'], 'reader'), false);
		});

		it('maps actions to their minimum role', async () => {
			const { hasPermission } = await load('/src/core/permissions.ts');
			assert.equal(hasPermission(['super_admin'], 'site:configure'), true);
			assert.equal(hasPermission(['editor'], 'site:configure'), false);
			assert.equal(hasPermission(['reader'], 'site:configure'), false);
			assert.equal(hasPermission(['author'], 'posts:create'), true);
			assert.equal(hasPermission(['reader'], 'posts:create'), false);
			assert.equal(hasPermission(['reader'], 'posts:read'), true);
			assert.equal(hasPermission(['super_admin'], 'roles:assign'), true);
			assert.equal(hasPermission(['super_admin'], 'accion_inexistente'), false);
		});
	});
}
