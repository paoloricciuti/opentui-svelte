import { describe, expect, test } from 'bun:test';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { createSvelteHooks } from 'opentui-svelte/node-hooks';
import { compileComponent, resolveOptions } from 'opentui-svelte/compile';

const hooks = createSvelteHooks();
const fixture = (/** @type {string} */ name) => pathToFileURL(join(import.meta.dir, 'fixtures', name)).href;

describe('node hooks', () => {
	test('resolve adds the svelte-custom-renderer condition once', () => {
		/** @type {any[]} */
		const calls = [];
		const next = (/** @type {string} */ specifier, /** @type {any} */ context) => {
			calls.push([specifier, context.conditions]);
			return { url: 'file:///x.js' };
		};

		hooks.resolve?.('svelte', /** @type {any} */ ({ conditions: ['node', 'import'] }), /** @type {any} */ (next));
		hooks.resolve?.(
			'svelte',
			/** @type {any} */ ({ conditions: ['node', 'svelte-custom-renderer'] }),
			/** @type {any} */ (next)
		);

		expect(calls).toEqual([
			['svelte', ['node', 'import', 'svelte-custom-renderer']],
			['svelte', ['node', 'svelte-custom-renderer']]
		]);
	});

	test('load compiles components with the OpenTUI renderer', () => {
		const result = /** @type {any} */ (
			hooks.load?.(fixture('Counter.svelte'), /** @type {any} */ ({}), () => {
				throw new Error('should not be called');
			})
		);

		expect(result.format).toBe('module');
		expect(result.shortCircuit).toBe(true);
		expect(result.source).toContain("from 'opentui-svelte/renderer'");
	});

	test('load compiles .svelte.js modules', () => {
		const result = /** @type {any} */ (hooks.load?.(fixture('state.svelte.js'), /** @type {any} */ ({}), /** @type {any} */ (() => null)));
		expect(result.format).toBe('module');
		expect(result.source).toContain('svelte/internal/client');
		expect(result.source).not.toContain('$state(');
	});

	test('load leaves other files to the next hook', () => {
		const next_result = { format: 'module', source: '' };
		const result = hooks.load?.(fixture('../render.test.js'), /** @type {any} */ ({}), /** @type {any} */ (() => next_result));
		expect(result).toBe(/** @type {any} */ (next_result));
	});
});

describe('compiler options', () => {
	test('the most specific renderer and dev options win', async () => {
		const options = await resolveOptions({
			configFile: false,
			compilerOptions: { dev: true, experimental: { customRenderer: 'my-renderer' } }
		});
		expect(options.renderer).toBe('my-renderer');
		expect(options.dev).toBe(true);

		const overridden = await resolveOptions({
			configFile: false,
			renderer: 'other-renderer',
			dev: false,
			compilerOptions: { dev: true, experimental: { customRenderer: 'my-renderer' } }
		});
		expect(overridden.renderer).toBe('other-renderer');
		expect(overridden.dev).toBe(false);
	});

	test('compileComponent respects customRenderer in compilerOptions', () => {
		const code = compileComponent('<box />', 'App.svelte', {
			compilerOptions: { experimental: { customRenderer: 'my-renderer' } }
		});
		expect(code).toContain("from 'my-renderer'");
	});

	test("svelte.config.js is read (this repo's enables async)", async () => {
		const options = await resolveOptions();
		expect(options.compilerOptions?.experimental?.async).toBe(true);
		expect(options.renderer).toBe('opentui-svelte/renderer');
	});
});
