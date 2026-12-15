/** @import { CliRenderer } from '@opentui/core' */
import { TerminalDimensions } from './helpers.svelte.js';

/** @type {CliRenderer | null} */
var current_renderer = null;

/** @type {TerminalDimensions | null} */
var current = $state.raw(null);

/**
 * Called by `render` and `testRender`: makes `renderer` the one `terminal` follows, until it's destroyed
 * @param {CliRenderer} renderer
 */
export function register_renderer(renderer) {
	if (renderer === current_renderer) return;

	current_renderer = renderer;
	current = new TerminalDimensions(renderer);

	renderer.once('destroy', () => {
		if (renderer !== current_renderer) return;
		current_renderer = null;
		current = null;
	});
}

/**
 * The dimensions of the terminal, as reactive `width` and `height` properties. It's a single instance
 * shared by the whole app, like `innerWidth` from `svelte/reactivity/window`, so it can be imported and
 * read anywhere (in components, `.svelte.js` modules or event handlers) and there's only ever one
 * `resize` listener.
 *
 * ```svelte
 * <script>
 * 	import { terminal } from 'opentui-svelte/terminal';
 * </script>
 *
 * <text>{terminal.width}×{terminal.height}</text>
 * ```
 *
 * It assumes a single renderer per process and follows the one of the last `render` or `testRender` call.
 * Once that renderer is destroyed, it falls back to the size of `process.stdout`. With several renderers
 * alive at once, use `new TerminalDimensions(renderer)` to read the dimensions of a specific one.
 */
export const terminal = {
	/** @returns {number} */
	get width() {
		return current ? current.width : (process.stdout.columns ?? 0);
	},

	/** @returns {number} */
	get height() {
		return current ? current.height : (process.stdout.rows ?? 0);
	}
};
