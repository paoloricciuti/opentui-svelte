import { afterEach, describe, expect, test } from 'bun:test';
import { BoxRenderable, InputRenderable, TextRenderable } from 'opentui-svelte/core';
import { flushSync, tick } from 'svelte';
import { testRender } from 'opentui-svelte';
import Counter from './fixtures/Counter.svelte';
import List from './fixtures/List.svelte';
import InlineText from './fixtures/InlineText.svelte';
import BareText from './fixtures/BareText.svelte';
import Attributes from './fixtures/Attributes.svelte';
import Nested from './fixtures/Nested.svelte';
import Attach from './fixtures/Attach.svelte';
import Portal from './fixtures/Portal.svelte';
import Lowercase from './fixtures/Lowercase.svelte';
import WhiteSpace from './fixtures/WhiteSpace.svelte';
import Style from './fixtures/Style.svelte';
import { reactive } from './fixtures/state.svelte.js';

/** @type {Awaited<ReturnType<typeof testRender>> | null} */
let setup = null;

/**
 * @param {any} component
 * @param {any} [options]
 */
async function render(component, options = {}) {
	setup = await testRender(component, { width: 40, height: 12, ...options });
	await setup.renderOnce();
	return setup;
}

/** Renders a frame and returns its non-empty lines, trimmed on the right */
async function frame() {
	if (!setup) throw new Error('nothing rendered');
	await setup.renderOnce();
	return setup
		.captureCharFrame()
		.split('\n')
		.map((line) => line.trimEnd())
		.filter((line) => line !== '');
}

/** Lets queued microtasks (like the destruction of removed renderables) run */
const microtasks = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
	setup?.renderer.destroy();
	setup = null;
});

describe('rendering', () => {
	test('renders static and reactive content', async () => {
		const { component } = await render(Counter, { props: { name: 'Svelte' } });

		expect(await frame()).toEqual([
			'┌──────────────────────────────────────┐',
			'│                                      │',
			'│ Hello Svelte! Count: 0               │',
			'│ Visible                              │',
			'│ end                                  │',
			'│                                      │',
			'└──────────────────────────────────────┘'
		]);

		component.increment();
		component.toggle();
		flushSync();

		expect(await frame()).toEqual([
			'┌──────────────────────────────────────┐',
			'│                                      │',
			'│ Hello Svelte! Count: 1               │',
			'│ Hidden                               │',
			'│ end                                  │',
			'│                                      │',
			'└──────────────────────────────────────┘'
		]);
	});

	test('keyed each blocks add, remove and reorder renderables', async () => {
		const items = [
			{ id: 1, label: 'one' },
			{ id: 2, label: 'two' },
			{ id: 3, label: 'three' }
		];
		const props = reactive({ items });
		const { renderer } = await render(List, { props });
		expect(await frame()).toEqual(['start', 'one', 'two', 'three', 'end']);

		const box = renderer.root.getChildren()[0];
		const [, one, , three] = box.getChildren();

		props.items = [items[2], items[0], { id: 4, label: 'four' }];
		flushSync();
		expect(await frame()).toEqual(['start', 'three', 'one', 'four', 'end']);

		// moved, not recreated
		const children = box.getChildren();
		expect(children[1]).toBe(three);
		expect(children[2]).toBe(one);
		expect(children.map((child) => /** @type {TextRenderable} */ (child).plainText)).toEqual([
			'start',
			'three',
			'one',
			'four',
			'end'
		]);

		props.items = [];
		flushSync();
		expect(await frame()).toEqual(['start', 'end']);
	});

	test('text modifiers, links, line breaks and blocks inside <text>', async () => {
		const props = reactive({ flag: true, word: 'dynamic' });
		await render(InlineText, { props });
		expect(await frame()).toEqual(['a bold it under dynamic yes', 'line two link']);

		props.flag = false;
		props.word = 'changed';
		flushSync();
		expect(await frame()).toEqual(['a bold it under changed no', 'line two link']);
	});

	test('text directly inside a layout element is wrapped in <text>, whitespace is ignored', async () => {
		const props = reactive({ value: '' });
		const { renderer } = await render(BareText, { props });
		const box = renderer.root.getChildren()[0];

		expect(await frame()).toEqual(['before', 'after']);
		expect(box.getChildren().length).toBe(2);

		props.value = 'in between';
		flushSync();
		expect(await frame()).toEqual(['before', 'in between', 'after']);
		expect(box.getChildren().length).toBe(3);

		props.value = '   ';
		flushSync();
		expect(await frame()).toEqual(['before', 'after']);
		expect(box.getChildren().length).toBe(2);
	});

	test('components, snippets, <svelte:element> and {#key}', async () => {
		const props = reactive({ which: 'box' });
		await render(Nested, { props });

		expect(await frame()).toEqual([
			'┌─one──────────────────────────────────┐',
			'│row a                                 │',
			'└──────────────────────────────────────┘',
			'dynamic element',
			'keyed box'
		]);

		props.which = 'scrollbox';
		flushSync();
		const lines = await frame();
		expect(lines).toContain('keyed scrollbox');
		expect(lines).toContain('dynamic element');
	});

	test('unmount removes and destroys the content', async () => {
		const { renderer, unmount } = await render(Counter);
		const box = renderer.root.getChildren()[0];
		expect(box).toBeInstanceOf(BoxRenderable);

		await unmount();
		await microtasks();

		expect(renderer.root.getChildren().length).toBe(0);
		expect(box.isDestroyed).toBe(true);
		expect(await frame()).toEqual([]);
	});

	test('removed blocks destroy their renderables', async () => {
		const { renderer, component } = await render(Counter);
		const box = renderer.root.getChildren()[0];
		const visible = box.getChildren()[1];
		expect(/** @type {TextRenderable} */ (visible).plainText).toBe('Visible');

		component.toggle();
		flushSync();
		await microtasks();

		expect(visible.isDestroyed).toBe(true);
		expect(box.getChildren().length).toBe(3);
	});
});

describe('attributes', () => {
	test('style: directives are rejected', async () => {
		await expect(testRender(Style)).rejects.toThrow("`style` isn't supported (on <box>)");
	});

	test('boolean attributes and spreads', async () => {
		const props = reactive({ attrs: /** @type {Record<string, any>} */ ({ border: true }), gap: 1, width: 10 });
		const { renderer } = await render(Attributes, { props });
		const box = /** @type {BoxRenderable} */ (renderer.root.getChildren()[0]);

		expect(box.id).toBe('outer');
		expect(box.border).toBe(true);
		expect(box.width).toBe(10);
		expect(await frame()).toEqual(['┌────────┐', '│  a b   │', '└────────┘']);

		props.attrs = {};
		props.gap = 3;
		props.width = 20;
		flushSync();

		expect(box.border).toBe(false);
		expect(await frame()).toEqual(['  a   b']);
		// the width getter returns the computed layout, which is updated by rendering
		expect(box.width).toBe(20);
	});

	test('whitespace in text collapses like in HTML, unless whiteSpace="pre"', async () => {
		const props = reactive({ pre: false, value: 'a\n  b' });
		await render(WhiteSpace, { props });
		expect(await frame()).toEqual(['hello world x', 'a b']);

		props.pre = true;
		flushSync();
		expect(await frame()).toEqual(['hello world x', 'a', '  b']);

		props.pre = false;
		props.value = 'c  \n  d';
		flushSync();
		expect(await frame()).toEqual(['hello world x', 'c d']);
	});

	test('attribute names are case-insensitive', async () => {
		const { renderer } = await render(Lowercase);
		const box = /** @type {BoxRenderable} */ (renderer.root.getChildren()[0]);

		expect(box.borderStyle).toBe('rounded');
		expect(await frame()).toEqual(['╭──────────╮', '│a b       │', '╰──────────╯']);
	});

	test('attachments receive the element, with its renderable', async () => {
		/** @type {any} */
		let received = null;
		await render(Attach, {
			props: {
				onrenderable: (/** @type {any} */ renderable) => {
					received = renderable;
					renderable.focus();
				}
			}
		});

		expect(received).toBeInstanceOf(InputRenderable);
		expect(received.focused).toBe(true);
	});
});

describe('Portal', () => {
	test('renders children into the root and cleans up', async () => {
		const props = reactive({ show: true, label: 'overlay' });
		const { renderer } = await render(Portal, { props });

		expect(await frame()).toEqual(['main', 'overlay']);
		expect(renderer.root.getChildren().length).toBe(2);

		props.label = 'updated';
		flushSync();
		expect(await frame()).toEqual(['main', 'updated']);

		props.show = false;
		flushSync();
		await tick();
		expect(await frame()).toEqual(['main']);
		expect(renderer.root.getChildren().length).toBe(1);
	});
});
