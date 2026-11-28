/** @import { BaseRenderable, CliRenderer } from '@opentui/core' */

/**
 * Unmounting can fail (e.g. if an `onDestroy` callback throws). When nobody awaits the result, the error is
 * logged instead of becoming an unhandled rejection
 * @param {unknown} error
 */
export function report_unmount_error(error) {
	console.error('[opentui-svelte] Error while unmounting a component:', error);
}

/**
 * Throws if `target` can't be mounted into for `cli_renderer`
 * @param {CliRenderer} cli_renderer
 * @param {BaseRenderable} target
 * @param {string} name how the target is called in the error
 */
export function check_target(cli_renderer, target, name) {
	if (/** @type {any} */ (target).ctx !== cli_renderer.root.ctx) {
		throw new Error(`[opentui-svelte] ${name} must be a renderable of the renderer the component is rendered with`);
	}
	if (/** @type {any} */ (target).isDestroyed) {
		throw new Error(`[opentui-svelte] ${name} has been destroyed`);
	}
}
