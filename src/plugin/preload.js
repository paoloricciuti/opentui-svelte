// Registers the Svelte plugin with the Bun runtime. Add it to bunfig.toml:
//
//   preload = ["opentui-svelte/preload"]
//
//   [test]
//   preload = ["opentui-svelte/preload"]
import { plugin } from 'bun';
import { createSveltePlugin } from './bun-plugin.js';

const key = Symbol.for('opentui-svelte.preload');

if (!(/** @type {any} */ (globalThis)[key])) {
	/** @type {any} */ (globalThis)[key] = true;
	plugin(createSveltePlugin());
}
