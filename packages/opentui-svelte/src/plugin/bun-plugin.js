/** @import { BunPlugin } from 'bun' */
/** @import { SvelteOpenTUIOptions } from './compile.js' */
import { readFile } from 'node:fs/promises';
import {
	compile_component,
	compile_svelte_module,
	get_custom_renderer_entry,
	resolve_options,
	strip_query
} from './compile.js';

/**
 * Creates a Bun plugin that compiles `.svelte` components (and `.svelte.js`/`.svelte.ts` modules) to render
 * with OpenTUI, and makes `svelte` resolve to the implementation that runs components (what the
 * `svelte-custom-renderer` condition does).
 *
 * The `compilerOptions` of the project's `svelte.config.js` are used too (`options` take precedence).
 *
 * Works both as a runtime plugin (see `opentui-svelte/preload`) and with `Bun.build`.
 * @param {SvelteOpenTUIOptions} [options]
 * @returns {BunPlugin}
 */
export function createSveltePlugin(options = {}) {
	/** @type {Promise<SvelteOpenTUIOptions> | undefined} */
	var resolved;

	function get_options() {
		return (resolved ??= resolve_options(options).then((resolved) => ({
			...resolved,
			dev: resolved.dev ?? process.env.NODE_ENV === 'development'
		})));
	}

	/** @type {InstanceType<typeof Bun.Transpiler> | undefined} */
	var transpiler;

	return {
		name: 'opentui-svelte',
		setup(build) {
			build.onLoad({ filter: /[/\\]svelte[/\\]src[/\\].*-server\.js(?:[?#].*)?$/ }, async (args) => {
				var path = strip_query(args.path);
				var target = get_custom_renderer_entry(path) ?? path;
				return { contents: await readFile(target, 'utf-8'), loader: 'js' };
			});

			build.onLoad({ filter: /\.svelte(?:[?#].*)?$/ }, async (args) => {
				var path = strip_query(args.path);
				var source = await readFile(path, 'utf-8');
				return { contents: compile_component(source, path, await get_options()), loader: 'js' };
			});

			build.onLoad({ filter: /\.svelte\.[cm]?[jt]s(?:[?#].*)?$/ }, async (args) => {
				var path = strip_query(args.path);
				var source = await readFile(path, 'utf-8');

				if (/\.[cm]?ts$/.test(path)) {
					transpiler ??= new Bun.Transpiler({ loader: 'ts', target: 'bun' });
					source = transpiler.transformSync(source);
				}

				return { contents: compile_svelte_module(source, path, await get_options()), loader: 'js' };
			});
		}
	};
}

export default createSveltePlugin();
