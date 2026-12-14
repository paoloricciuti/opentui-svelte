/// <reference path="../elements.d.ts" preserve="true" />
/** @import { BaseRenderable, CliRendererConfig } from '@opentui/core' */
/** @import { TestRendererOptions } from '@opentui/core/testing' */
/** @import { Component } from 'svelte' */
import { CliRenderer, createCliRenderer, engine } from '@opentui/core';
import { createTestRenderer } from '@opentui/core/testing';
import { flushSync, mount, unmount } from 'svelte';
import renderer from './renderer.js';
import { create_root } from './nodes.js';
import { RENDERER_CONTEXT_KEY } from './context.js';
import { check_target, report_unmount_error } from './lifecycle.js';
import { register_renderer } from './terminal.svelte.js';

/**
 * `props` is required if the component has required props (like with Svelte's `mount`)
 * @template {Record<string, any>} Props
 * @typedef {{} extends Props ? { props?: Props } : { props: Props }} PropsOption
 */

/**
 * @template {Record<string, any>} Props
 * @typedef {{
 *   context?: Map<any, any>;
 *   target?: BaseRenderable;
 * } & PropsOption<Props>} MountOptions
 */

/**
 * @template {Record<string, any>} Props
 * @typedef {MountOptions<Props> & { renderer?: CliRenderer | CliRendererConfig }} RenderOptions
 */

/**
 * @template {Record<string, any>} Props
 * @typedef {Omit<MountOptions<Props>, 'target'> & TestRendererOptions} TestRenderOptions
 */

/**
 * The options argument, which can be left out unless the component has required props
 * @template {Record<string, any>} Props
 * @template T
 * @typedef {{} extends Props ? [options?: T] : [options: T]} OptionsArgument
 */

/**
 * @template {Record<string, any>} Exports
 * @typedef {{
 *   renderer: CliRenderer;
 *   component: Exports;
 *   unmount: () => Promise<void>;
 * }} RenderResult
 */

/**
 * @template {Record<string, any>} Props
 * @template {Record<string, any>} Exports
 * @param {CliRenderer} cli_renderer
 * @param {Component<Props, Exports, any>} Component
 * @param {{ props?: Props; context?: Map<any, any>; target?: BaseRenderable }} options
 * @param {boolean} owned whether the renderer was created for this component (and should be destroyed if it fails)
 */
function mount_component(cli_renderer, Component, options, owned) {
	if (cli_renderer.isDestroyed) {
		throw new Error('[opentui-svelte] Cannot render into a renderer that has been destroyed');
	}

	var target_renderable = options.target ?? cli_renderer.root;
	try {
		check_target(cli_renderer, target_renderable, '`target`');
	} catch (error) {
		if (owned) cli_renderer.destroy();
		throw error;
	}

	engine.attach(cli_renderer);
	register_renderer(cli_renderer);

	var context = new Map(options.context);
	context.set(RENDERER_CONTEXT_KEY, cli_renderer);

	/** @type {Exports | undefined} */
	var component;

	/** @type {Promise<void> | null} */
	var unmounted = null;
	var mounting = true;

	var unmount_component = () => {
		cli_renderer.off('destroy', on_destroy);
		if (component === undefined) return Promise.resolve();
		return (unmounted ??= unmount(component));
	};

	// destroying the renderer unmounts the component, even while it's mounting (e.g. in `onMount`)
	var on_destroy = () => {
		if (!mounting) unmount_component().catch(report_unmount_error);
	};

	cli_renderer.once('destroy', on_destroy);

	try {
		component = /** @type {Exports} */ (
			mount(/** @type {any} */ (Component), {
				target: create_root(target_renderable),
				renderer,
				props: options.props ?? /** @type {Props} */ ({}),
				context
			})
		);

		// run effects (and `onMount`) right away, so that the first frame shows the initial state
		flushSync();
	} catch (error) {
		cli_renderer.off('destroy', on_destroy);
		try {
			// the startup error is the one that's thrown, a failing cleanup is only logged
			if (component !== undefined) unmount(component).catch(report_unmount_error);
		} finally {
			if (owned) cli_renderer.destroy();
		}
		throw error;
	} finally {
		mounting = false;
	}

	if (cli_renderer.isDestroyed) unmount_component().catch(report_unmount_error);

	return { component, unmount: unmount_component };
}

/**
 * Renders a component in the terminal. If no `CliRenderer` is passed, one is created with the given config
 * (`createCliRenderer(config)`). Destroying the renderer unmounts the component.
 *
 * @example
 * ```js
 * import { render } from 'opentui-svelte';
 * import App from './App.svelte';
 *
 * await render(App, { props: { name: 'world' } });
 * ```
 *
 * @template {Record<string, any>} Props
 * @template {Record<string, any>} Exports
 * @param {Component<Props, Exports, any>} Component
 * @param {OptionsArgument<Props, RenderOptions<Props>>} args
 * @returns {Promise<RenderResult<Exports>>}
 */
export async function render(Component, ...args) {
	// read each option by name (not with `...rest`), so that options from getters (e.g. of a class instance) work
	var { renderer: renderer_option, props, context, target } = /** @type {RenderOptions<Props>} */ (args[0] ?? {});
	var mount_options = { props, context, target };
	var owned = !(renderer_option instanceof CliRenderer);
	var cli_renderer =
		renderer_option instanceof CliRenderer ? renderer_option : await createCliRenderer(renderer_option ?? {});

	var { component, unmount } = mount_component(cli_renderer, Component, mount_options, owned);

	return { renderer: cli_renderer, component, unmount };
}

/**
 * Renders a component into a test renderer, for snapshots and interaction tests.
 *
 * @example
 * ```js
 * const { captureCharFrame, renderOnce } = await testRender(App, { width: 40, height: 10 });
 * await renderOnce();
 * expect(captureCharFrame()).toMatchSnapshot();
 * ```
 *
 * @template {Record<string, any>} Props
 * @template {Record<string, any>} Exports
 * @param {Component<Props, Exports, any>} Component
 * @param {OptionsArgument<Props, TestRenderOptions<Props>>} args
 */
export async function testRender(Component, ...args) {
	var { props, context, ...renderer_options } = /** @type {TestRenderOptions<Props>} */ (args[0] ?? {});

	var setup = await createTestRenderer(renderer_options);
	var { component, unmount } = mount_component(setup.renderer, Component, { props, context }, true);

	return { ...setup, component, unmount };
}

export { renderer };
export { getRenderer, RENDERER_CONTEXT_KEY } from './context.js';
export {
	onResize,
	onFocus,
	onBlur,
	onKeyPress,
	onKeyRelease,
	onPaste,
	onSelection,
	onAnimationTick,
	createTimeline,
	TerminalDimensions
} from './helpers.svelte.js';
export { terminal } from './terminal.svelte.js';
export {
	extend,
	getComponentCatalogue,
	base_components as baseComponents,
	SpanRenderable,
	BoldSpanRenderable,
	ItalicSpanRenderable,
	UnderlineSpanRenderable,
	LineBreakRenderable,
	LinkRenderable
} from './catalogue.js';
export { create_root as createRoot, OpenTUIElement, OpenTUIText, OpenTUIComment, OpenTUIFragment } from './nodes.js';
export { default as Portal } from './Portal.svelte';
