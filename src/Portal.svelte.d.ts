import type { Component, Snippet } from 'svelte';
import type { BaseRenderable } from '@opentui/core';

/**
 * Renders its children into a different renderable (by default the renderer's root), for overlays,
 * dialogs and tooltips. Context is preserved.
 */
declare const Portal: Component<{
	/** The renderable to render the children into. Defaults to `renderer.root` */
	mount?: BaseRenderable;
	children?: Snippet;
}>;

export default Portal;
