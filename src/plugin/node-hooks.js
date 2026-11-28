/** @import { RegisterHooksOptions } from 'node:module' */
/** @import { SvelteOpenTUIOptions } from './compile.js' */
import * as node_module from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CUSTOM_RENDERER_CONDITION, compile_component, compile_svelte_module } from './compile.js';

const svelte_component = /\.svelte$/;
const svelte_module = /\.svelte\.[cm]?[jt]s$/;
const typescript = /\.[cm]?ts$/;

/**
 * Creates Node module hooks (for `module.registerHooks`) that compile `.svelte` components (and
 * `.svelte.js`/`.svelte.ts` modules) to render with OpenTUI, and resolve imports with the
 * `svelte-custom-renderer` condition, so that `svelte` resolves to the implementation that runs components.
 * @param {SvelteOpenTUIOptions} [options]
 * @returns {RegisterHooksOptions}
 */
export function createSvelteHooks(options = {}) {
	var dev = options.dev ?? options.compilerOptions?.dev ?? process.env.NODE_ENV === 'development';
	/** @type {SvelteOpenTUIOptions} */
	var compile_options = { ...options, dev };

	return {
		resolve(specifier, context, next_resolve) {
			if (context.conditions.includes(CUSTOM_RENDERER_CONDITION)) {
				return next_resolve(specifier, context);
			}

			return next_resolve(specifier, {
				...context,
				conditions: [...context.conditions, CUSTOM_RENDERER_CONDITION]
			});
		},

		load(url, context, next_load) {
			if (!url.startsWith('file:')) return next_load(url, context);

			var path = fileURLToPath(url);

			if (svelte_component.test(path)) {
				return {
					format: 'module',
					source: compile_component(readFileSync(path, 'utf-8'), path, compile_options),
					shortCircuit: true
				};
			}

			if (svelte_module.test(path)) {
				var source = readFileSync(path, 'utf-8');
				if (typescript.test(path)) source = strip_types(source, path);

				return {
					format: 'module',
					source: compile_svelte_module(source, path, compile_options),
					shortCircuit: true
				};
			}

			return next_load(url, context);
		}
	};
}

/**
 * @param {string} source
 * @param {string} path
 */
function strip_types(source, path) {
	var strip = /** @type {any} */ (node_module).stripTypeScriptTypes;
	if (typeof strip !== 'function') {
		throw new Error(
			`[opentui-svelte] Can't compile ${path}: this version of Node can't strip TypeScript types (module.stripTypeScriptTypes)`
		);
	}
	return strip(source, { mode: 'strip', sourceUrl: path });
}

/**
 * Registers the hooks with Node (`module.registerHooks`). Returns a handle whose `deregister` removes them.
 * @param {SvelteOpenTUIOptions} [options]
 */
export function register(options) {
	if (typeof node_module.registerHooks !== 'function') {
		throw new Error('[opentui-svelte] This version of Node has no `module.registerHooks`. Use Node 26.4 or later');
	}

	if (!has_ffi()) {
		throw new Error(
			'[opentui-svelte] OpenTUI needs the `node:ffi` module, which this Node process can\'t use. Run Node with `--experimental-ffi` (and `--allow-ffi` if you use the permission model): `node --experimental-ffi --import opentui-svelte/register app.js`'
		);
	}

	return node_module.registerHooks(createSvelteHooks(options));
}

function has_ffi() {
	try {
		return process.getBuiltinModule('node:ffi') !== undefined;
	} catch {
		return false;
	}
}
