import { after } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { createTsLoader } from './helpers/loader.mjs';
import { registerPostsTests } from './posts.suite.mjs';
import { registerSanitizerTests } from './sanitizer.suite.mjs';
import { registerErrorsTests } from './errors.suite.mjs';
import { registerAuthTests } from './auth.suite.mjs';
import { registerQuickDraftTests } from './quick-draft.suite.mjs';
import { registerNavigationTests } from './navigation.suite.mjs';
import { registerMediaTests } from './media.suite.mjs';
import { registerPermissionsTests } from './permissions.suite.mjs';
import { registerOptimizeImageTests } from './optimize-image.suite.mjs';

const loader = await createTsLoader();
after(() => loader.close());

registerPostsTests(loader.load);
registerSanitizerTests(loader.load);
registerErrorsTests(loader.load);
registerAuthTests(loader.load);
registerQuickDraftTests(loader.load);
registerNavigationTests(loader.load);
registerMediaTests(loader.load);
registerPermissionsTests(loader.load);
registerOptimizeImageTests(loader.load);

test('source and docs contain no common UTF-8 mojibake markers', async () => {
	const roots = ['src', 'docs'];
	const files = [];
	async function collect(directory) {
		for (const entry of await readdir(directory, { withFileTypes: true })) {
			const path = join(directory, entry.name);
			if (entry.isDirectory()) await collect(path);
			else files.push(path);
		}
	}
	for (const root of roots) {
		try { await collect(root); } catch (e) { if (e?.code !== 'ENOENT') throw e; }
	}
	files.push('README.md');
	const mojibake = /(?:Ã[\u0080-\u00BF]|Â[\u0080-\u00BF]|â€|ï¿½|�)/;
	for (const file of files) {
		const content = await readFile(file, 'utf8');
		assert.doesNotMatch(content, mojibake, `Unexpected encoding artifacts in ${file}`);
	}
});
