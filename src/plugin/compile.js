/** @import { CompileOptions, ModuleCompileOptions } from 'svelte/compiler' */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { loadConfig } from '@sveltejs/load-config';
import { compile, compileModule } from 'svelte/compiler';

/** The module that components render with unless they say otherwise */
export const DEFAULT_RENDERER = 'opentui-svelte/renderer';

/** The resolve condition that makes `svelte` resolve to the implementation that runs components */
export const CUSTOM_RENDERER_CONDITION = 'svelte-custom-renderer';

/**
 * @typedef {NonNullable<NonNullable<CompileOptions['experimental']>['customRenderer']>} CustomRendererOption
 *
 * @typedef {{
 *   renderer?: Exclude<CustomRendererOption, true>;
 *   dev?: boolean;
 *   compilerOptions?: Omit<CompileOptions, 'filename' | 'generate'>;
 *   configFile?: string | false;
 * }} SvelteOpenTUIOptions
 */

/**
 * Loads the project's Svelte config the way svelte-check and the language server do (with
 * `@sveltejs/load-config`): `svelte.config.js` (or `.mjs`/`.cjs`, and `.ts` if the runtime can strip types), or
 * the options of `vite-plugin-svelte` in `vite.config`, looking in `dir` and then in its parents. `dir` can also
 * be the path of a config file. Returns `null` if there's no config
 * @param {string} [dir]
 * @returns {Promise<{ compilerOptions?: CompileOptions } | null>}
 */
export async function load_svelte_config(dir = process.cwd()) {
	var result = await loadConfig(dir);
	if (result === undefined) return null;
	if ('error' in result) {
		throw new Error(`[opentui-svelte] Couldn't load ${result.configFilePath}`, { cause: result.error });
	}
	return /** @type {{ compilerOptions?: CompileOptions }} */ (result.config);
}

/**
 * Merges the `compilerOptions` of the project's `svelte.config.js` into `options` (which take precedence), so
 * that components are compiled like svelte-check and the language server see them. `configFile` is a path to
 * the config file, or `false` to ignore it
 * @param {SvelteOpenTUIOptions} [options]
 * @returns {Promise<SvelteOpenTUIOptions>}
 */
export async function resolve_options(options = {}) {
	if (typeof options.configFile === 'string' && !existsSync(resolve(options.configFile))) {
		throw new Error(`[opentui-svelte] The config file ${resolve(options.configFile)} doesn't exist`);
	}

	var config =
		options.configFile === false
			? null
			: await load_svelte_config(
					typeof options.configFile === 'string' ? resolve(options.configFile) : process.cwd()
				);

	var from_config = config?.compilerOptions ?? {};
	var explicit = options.compilerOptions ?? {};

	// most specific first: the `renderer`/`dev` options, then `compilerOptions`, then svelte.config.js
	return {
		...options,
		renderer:
			options.renderer ??
			renderer_option(explicit.experimental?.customRenderer) ??
			renderer_option(from_config.experimental?.customRenderer),
		dev: options.dev ?? explicit.dev ?? from_config.dev,
		compilerOptions: {
			...from_config,
			...explicit,
			experimental: { ...from_config.experimental, ...explicit.experimental }
		}
	};
}

/**
 * `customRenderer: true` only enables custom renderers, it doesn't choose one
 * @param {CustomRendererOption | undefined} value
 */
function renderer_option(value) {
	return value === true || value == null ? undefined : value;
}

/**
 * Compiles a `.svelte` component so that it renders with OpenTUI
 * @param {string} source
 * @param {string} filename
 * @param {SvelteOpenTUIOptions} [options]
 */
export function compile_component(source, filename, options = {}) {
	var { compilerOptions = {} } = options;

	var result = compile(source, {
		css: 'external',
		...compilerOptions,
		dev: options.dev ?? compilerOptions.dev ?? false,
		filename,
		generate: 'client',
		experimental: {
			...compilerOptions.experimental,
			customRenderer:
				options.renderer ?? renderer_option(compilerOptions.experimental?.customRenderer) ?? DEFAULT_RENDERER
		}
	});

	return result.js.code;
}

/**
 * Compiles a `.svelte.js` / `.svelte.ts` module (TypeScript must already be stripped)
 * @param {string} source
 * @param {string} filename
 * @param {SvelteOpenTUIOptions} [options]
 */
export function compile_svelte_module(source, filename, options = {}) {
	var async = options.compilerOptions?.experimental?.async;

	/** @type {ModuleCompileOptions} */
	var module_options = {
		dev: options.dev ?? options.compilerOptions?.dev ?? false,
		filename,
		generate: 'client',
		...(async === undefined ? {} : { experimental: { async } })
	};

	return compileModule(source, module_options).js.code;
}

/**
 * Svelte's `package.json` maps some entry points to a different file with the `svelte-custom-renderer`
 * condition. For runtimes and bundlers where that condition can't be set, this returns the file that
 * should be loaded instead of `path`, or `null` if `path` isn't one of those entry points.
 * @type {Map<string, Map<string, string>>}
 */
const redirects_by_package = new Map();

/**
 * @param {string} path the absolute path of a file inside the svelte package
 * @returns {string | null}
 */
export function get_custom_renderer_entry(path) {
	var marker = `${sep}svelte${sep}`;
	var index = path.lastIndexOf(marker);
	if (index === -1) return null;

	var root = path.slice(0, index + marker.length - 1);
	var redirects = redirects_by_package.get(root);

	if (redirects === undefined) {
		redirects = new Map();
		redirects_by_package.set(root, redirects);

		try {
			var pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8'));
			for (var entry of Object.values(pkg.exports ?? {})) {
				if (entry === null || typeof entry !== 'object') continue;
				var target = entry[CUSTOM_RENDERER_CONDITION];
				if (typeof target !== 'string') continue;

				for (var condition of ['default', 'import', 'node', 'bun', 'worker']) {
					var other = entry[condition];
					if (typeof other === 'string' && other !== target) {
						redirects.set(resolve(root, other), resolve(root, target));
					}
				}
			}
		} catch {
			// not the svelte package
		}
	}

	return redirects.get(path) ?? null;
}

/**
 * @param {string} path
 */
export function strip_query(path) {
	return path.replace(/[?#].*$/, '');
}


export {
	compile_component as compileComponent,
	compile_svelte_module as compileSvelteModule,
	get_custom_renderer_entry as getCustomRendererEntry,
	load_svelte_config as loadSvelteConfig,
	resolve_options as resolveOptions
};
