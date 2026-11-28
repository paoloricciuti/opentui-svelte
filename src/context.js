/** @import { CliRenderer } from '@opentui/core' */
import { getContext, hasContext } from 'svelte';

/** The context key `render` and `testRender` store the `CliRenderer` under */
export const RENDERER_CONTEXT_KEY = Symbol.for('opentui-svelte.renderer');

/**
 * Returns the `CliRenderer` the component is rendered with. Like `getContext`, call it during
 * component initialisation
 * @returns {CliRenderer}
 */
export function getRenderer() {
	if (!hasContext(RENDERER_CONTEXT_KEY)) {
		throw new Error(
			'[opentui-svelte] No renderer found. Mount your app with `render` or `testRender` from opentui-svelte'
		);
	}
	return getContext(RENDERER_CONTEXT_KEY);
}
