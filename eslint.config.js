import astro from 'eslint-plugin-astro';
import tsParser from '@typescript-eslint/parser';

export default [
	{
		ignores: ['dist/**', '.astro/**', 'node_modules/**', '.amplify/**'],
	},
	...astro.configs['flat/recommended'],
	{
		files: ['src/**/*.ts', 'src/**/*.mjs', 'tests/**/*.mjs'],
		languageOptions: {
			parser: tsParser,
			parserOptions: { sourceType: 'module', ecmaVersion: 'latest' },
		},
		rules: {
			'no-debugger': 'error',
		},
	},
];
