/** @import { AnimationTickCallback, AnimationTickOptions, CliRenderer, KeyEvent, PasteEvent, Selection, TimelineOptions } from '@opentui/core' */
import { Timeline, getTimelineEngine } from '@opentui/core';
import { onMount } from 'svelte';
import { createSubscriber } from 'svelte/reactivity';
import { getRenderer } from './context.js';

/*
 * Like `onMount`, the functions below must be called during component initialisation (in a component's
 * <script>, or in a function called from there). Their listeners are removed when the component is destroyed.
 */

/**
 * Listens to an event of the renderer (or one of its emitters) while the component is mounted
 * @param {{ on: (event: string, callback: any) => unknown; off: (event: string, callback: any) => unknown }} emitter
 * @param {string} event
 * @param {(...args: any[]) => void} callback
 */
function listen(emitter, event, callback) {
	onMount(() => {
		emitter.on(event, callback);
		return () => {
			emitter.off(event, callback);
		};
	});
}

/**
 * Calls `callback` when the terminal is resized
 * @param {(width: number, height: number) => void} callback
 */
export function onResize(callback) {
	listen(getRenderer(), 'resize', callback);
}

/**
 * Calls `callback` when the terminal gains focus
 * @param {() => void} callback
 */
export function onFocus(callback) {
	listen(getRenderer(), 'focus', callback);
}

/**
 * Calls `callback` when the terminal loses focus
 * @param {() => void} callback
 */
export function onBlur(callback) {
	listen(getRenderer(), 'blur', callback);
}

/**
 * Calls `callback` when a key is pressed, including key repeats (with `repeated: true`)
 * @param {(key: KeyEvent) => void} callback
 */
export function onKeyPress(callback) {
	listen(getRenderer().keyInput, 'keypress', callback);
}

/**
 * Calls `callback` when a key is released (in terminals that report key releases)
 * @param {(key: KeyEvent) => void} callback
 */
export function onKeyRelease(callback) {
	listen(getRenderer().keyInput, 'keyrelease', callback);
}

/**
 * Calls `callback` when text is pasted
 * @param {(event: PasteEvent) => void} callback
 */
export function onPaste(callback) {
	listen(getRenderer().keyInput, 'paste', callback);
}

/**
 * Calls `callback` when the text selection changes
 * @param {(selection: Selection) => void} callback
 */
export function onSelection(callback) {
	listen(getRenderer(), 'selection', callback);
}

/**
 * Calls `callback` at `fps` on the renderer's shared animation clock while the component is mounted.
 * `fps` can be a function, in which case it's reactive; return `undefined` to pause
 * @param {number | (() => number | undefined)} fps
 * @param {AnimationTickCallback} callback
 * @param {AnimationTickOptions} [options]
 */
export function onAnimationTick(fps, callback, options) {
	var renderer = getRenderer();

	$effect(() => {
		var rate = typeof fps === 'function' ? fps() : fps;
		if (rate !== undefined) return renderer.onAnimationTick(rate, callback, options);
	});
}

/**
 * Creates a `Timeline` that's registered with the renderer's animation engine while the component is
 * mounted (and played, unless `autoplay` is `false`)
 * @param {TimelineOptions} [options]
 */
export function createTimeline(options = {}) {
	var engine = getTimelineEngine(getRenderer());
	var timeline = new Timeline(options);

	onMount(() => {
		if (options.autoplay !== false) timeline.play();
		engine.register(timeline);

		return () => {
			try {
				timeline.pause();
			} finally {
				engine.unregister(timeline);
			}
		};
	});

	return timeline;
}

/** @type {WeakMap<CliRenderer, () => void>} */
const resize_subscribers = new WeakMap();

/**
 * The dimensions of a specific renderer, as reactive `width` and `height` properties. In most apps, the
 * shared `terminal` instance from `opentui-svelte/terminal` is simpler; use this class when several
 * renderers are alive at once.
 *
 * ```svelte
 * <script>
 * 	import { TerminalDimensions } from 'opentui-svelte';
 * 	const terminal = new TerminalDimensions();
 * </script>
 *
 * <text>{terminal.width}×{terminal.height}</text>
 * ```
 *
 * Without a `renderer` argument, it must be created during component initialisation. It only listens to
 * resizes while `width` or `height` are read in an effect (or the template).
 */
export class TerminalDimensions {
	#renderer;
	#subscribe;

	/**
	 * @param {CliRenderer} [renderer] defaults to the renderer of the current component
	 */
	constructor(renderer = getRenderer()) {
		var subscribe = resize_subscribers.get(renderer);
		if (!subscribe) {
			subscribe = createSubscriber((update) => {
				renderer.on('resize', update);
				return () => {
					renderer.off('resize', update);
				};
			});
			resize_subscribers.set(renderer, subscribe);
		}

		this.#renderer = renderer;
		this.#subscribe = subscribe;
	}

	get width() {
		this.#subscribe();
		return this.#renderer.width;
	}

	get height() {
		this.#subscribe();
		return this.#renderer.height;
	}
}
