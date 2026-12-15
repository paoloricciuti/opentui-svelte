import { afterEach, describe, expect, test } from 'bun:test';
import { BoxRenderable } from 'opentui-svelte/core';
import { flushSync, tick } from 'svelte';
import { extend, testRender } from 'opentui-svelte';
import Dimensions from './fixtures/Dimensions.svelte';
import Input from './fixtures/Input.svelte';
import Mouse from './fixtures/Mouse.svelte';
import Keyboard from './fixtures/Keyboard.svelte';
import Select from './fixtures/Select.svelte';
import Invalid from './fixtures/Invalid.svelte';
import Extended from './fixtures/Extended.svelte';
import FocusEvents from './fixtures/FocusEvents.svelte';
import Terminal from './fixtures/Terminal.svelte';
import { terminal } from 'opentui-svelte/terminal';

/** @type {Awaited<ReturnType<typeof testRender>> | null} */
let setup = null;

/**
 * @param {any} component
 * @param {any} [options]
 */
async function render(component, options = {}) {
	setup = await testRender(component, { width: 40, height: 10, ...options });
	await setup.renderOnce();
	return setup;
}

async function frame() {
	if (!setup) throw new Error('nothing rendered');
	await setup.renderOnce();
	return setup
		.captureCharFrame()
		.split('\n')
		.map((line) => line.trimEnd())
		.filter((line) => line !== '');
}

afterEach(() => {
	setup?.renderer.destroy();
	setup = null;
});

describe('events', () => {
	test('onInput (camelCase) and onsubmit (lowercase) on <input>', async () => {
		/** @type {string[]} */
		const inputs = [];
		/** @type {string[]} */
		const submits = [];

		const { mockInput } = await render(Input, {
			props: {
				oninput: (/** @type {string} */ v) => inputs.push(v),
				onsubmit: (/** @type {string} */ v) => submits.push(v)
			}
		});

		await mockInput.typeText('hey');
		flushSync();

		expect(inputs).toEqual(['h', 'he', 'hey']);
		expect((await frame()).some((line) => line.includes('Value: hey'))).toBe(true);

		mockInput.pressEnter();
		expect(submits).toEqual(['hey']);
	});

	test('callback props like onMouseDown', async () => {
		/** @type {any[]} */
		const events = [];
		const { mockMouse } = await render(Mouse, { props: { ondown: (/** @type {any} */ e) => events.push(e) } });

		await mockMouse.click(2, 1);
		flushSync();

		expect(events.length).toBe(1);
		expect(events[0].type).toBe('down');
		expect((await frame())[0]).toBe('clicks 1');
	});

	test('onChange on <select> receives index and option', async () => {
		/** @type {any[]} */
		const changes = [];
		const { mockInput } = await render(Select, {
			props: { onchange: (/** @type {number} */ index, /** @type {any} */ option) => changes.push([index, option.name]) }
		});

		mockInput.pressArrow('down');
		mockInput.pressArrow('down');

		expect(changes).toEqual([
			[1, 'Two'],
			[2, 'Three']
		]);
	});
});

test('other on* attributes listen to the renderable\'s events', async () => {
	/** @type {string[]} */
	const events = [];
	const { renderer } = await render(FocusEvents, { props: { events } });
	const input = /** @type {any} */ (renderer.root.getChildren()[0].getChildren()[0]);

	input.focus();
	input.blur();

	expect(events).toEqual(['focused', 'blurred']);
});

describe('renderer, events and reactive values', () => {
	test('onKeyPress, TerminalDimensions and getRenderer', async () => {
		const { mockInput, component, renderer, resize } = await render(Keyboard);
		expect(component.renderer).toBe(renderer);

		mockInput.pressKey('a');
		mockInput.pressKey('b');
		flushSync();
		expect((await frame())[0]).toBe('keys: a,b size: 40x10');

		resize(50, 12);
		flushSync();
		expect((await frame())[0]).toBe('keys: a,b size: 50x12');
	});

	test('the shared terminal uses a single resize listener', async () => {
		const { renderer, resize } = await render(Terminal);
		expect(await frame()).toEqual(['parent: 40x10', 'child: 40x10']);
		expect(renderer.listenerCount('resize')).toBe(1);

		resize(50, 12);
		flushSync();
		expect(await frame()).toEqual(['parent: 50x12', 'child: 50x12']);
		expect(renderer.listenerCount('resize')).toBe(1);
	});

	test('the shared terminal follows the last rendered renderer', async () => {
		const first = await testRender(Terminal, { width: 30, height: 5 });
		expect(terminal.width).toBe(30);
		expect(terminal.height).toBe(5);

		const second = await testRender(Terminal, { width: 60, height: 8 });
		expect(terminal.width).toBe(60);
		expect(terminal.height).toBe(8);
		expect(first.renderer.listenerCount('resize')).toBe(0);
		expect(second.renderer.listenerCount('resize')).toBe(1);

		// destroying an older renderer doesn't affect it
		first.renderer.destroy();
		expect(terminal.width).toBe(60);

		second.renderer.destroy();
		expect(terminal.width).toBe(process.stdout.columns ?? 0);
		expect(terminal.height).toBe(process.stdout.rows ?? 0);
	});

	test('TerminalDimensions shares one resize listener per renderer while in use', async () => {
		const { component, renderer, resize } = await render(Dimensions, { height: 20 });
		const listeners = () => renderer.listenerCount('resize') - component.baseline;
		expect(listeners()).toBe(0);

		component.show(15);
		await tick();
		expect(listeners()).toBe(1);
		resize(50, 22);
		await tick();
		expect(await frame()).toEqual(Array(15).fill('50x22'));

		component.show(1);
		await tick();
		expect(listeners()).toBe(1);

		const other = await testRender(Dimensions, { width: 30, height: 10 });
		try {
			other.component.show(1);
			await tick();
			expect(other.renderer.listenerCount('resize')).toBe(other.component.baseline + 1);

			component.show(0);
			await tick();
			expect(listeners()).toBe(0);
			other.resize(35, 12);
			await tick();
			await other.renderOnce();
			expect(other.captureCharFrame().trim()).toBe('35x12');
		} finally {
			other.renderer.destroy();
		}

		component.show(1);
		await tick();
		expect(listeners()).toBe(1);
		resize(60, 24);
		await tick();
		expect(await frame()).toEqual(['60x24']);
	});
});

describe('errors', () => {
	test('inline elements outside of <text>', async () => {
		expect(render(Invalid, { props: { kind: 'span' } })).rejects.toThrow(
			'<b> must be placed inside a <text> element'
		);
	});

	test('unknown elements', async () => {
		expect(render(Invalid, { props: { kind: 'unknown' } })).rejects.toThrow('Unknown element <nope>');
	});

	test('layout elements inside <text>', async () => {
		expect(render(Invalid, { props: { kind: 'box' } })).rejects.toThrow(
			"<box> can't be placed inside a <text> element"
		);
	});
});

describe('extend', () => {
	test('custom renderables can be used as elements', async () => {
		class WidgetRenderable extends BoxRenderable {
			/** @type {string} */
			#label = '';

			/**
			 * @param {any} ctx
			 * @param {any} options
			 */
			constructor(ctx, options) {
				super(ctx, { ...options, border: true, width: 20, height: 3 });
			}

			get label() {
				return this.#label;
			}

			set label(value) {
				this.#label = value;
				this.title = value;
			}
		}

		extend({ 'my-widget': WidgetRenderable });
		const { renderer } = await render(Extended);

		const widget = renderer.root.getChildren()[0];
		expect(widget).toBeInstanceOf(WidgetRenderable);
		expect(/** @type {WidgetRenderable} */ (widget).label).toBe('custom!');
		expect((await frame())[0]).toBe('┌─custom!──────────┐');
	});
});
