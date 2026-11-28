// Drives the renderer like Svelte's runtime does, to test edge cases of the tree that are hard to reach
// from components
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { createTestRenderer } from '@opentui/core/testing';
import {
	BoxRenderable,
	InputRenderable,
	TextAttributes,
	TextNodeRenderable,
	TextRenderable,
	bold,
	t
} from 'opentui-svelte/core';
import { SpanRenderable, createRoot, extend, renderer } from 'opentui-svelte';

/** @type {Awaited<ReturnType<typeof createTestRenderer>>} */
let setup;
/** @type {ReturnType<typeof createRoot>} */
let root;

const microtasks = () => new Promise((resolve) => setTimeout(resolve, 0));

/** The first line of the next frame */
async function first_line() {
	await setup.renderOnce();
	return setup.captureCharFrame().split('\n')[0].trimEnd();
}

/**
 * @param {string} name
 * @param {Record<string, unknown>} [attributes]
 */
function element(name, attributes = {}) {
	const node = renderer.createElement(name);
	for (const [key, value] of Object.entries(attributes)) renderer.setAttribute(node, key, value);
	return node;
}

beforeEach(async () => {
	setup = await createTestRenderer({ width: 30, height: 6 });
	root = createRoot(setup.renderer.root);
});

afterEach(() => {
	setup.renderer.destroy();
});

describe('materialization', () => {
	test('a failed insert is rolled back, leaving no renderables behind', () => {
		const box = element('box');
		const text = element('text');
		renderer.insert(text, renderer.createText('ok'), null);
		renderer.insert(box, text, null);
		renderer.insert(box, element('nope'), null);

		expect(() => renderer.insert(root, box, null)).toThrow('Unknown element <nope>');

		expect(setup.renderer.root.getChildren()).toEqual([]);
		expect(box.renderable).toBeNull();
		expect(text.renderable).toBeNull();
	});

	test('inherited object keys are not elements', () => {
		expect(() => renderer.insert(root, element('constructor'), null)).toThrow('Unknown element <constructor>');
	});

	test('moving an inline element out of <text> throws before moving anything', () => {
		const text = element('text');
		const span = element('span');
		renderer.insert(span, renderer.createText('x'), null);
		renderer.insert(text, span, null);
		renderer.insert(root, text, null);

		const box = element('box');
		renderer.insert(root, box, null);

		expect(() => renderer.insert(box, span, null)).toThrow('<span> must be placed inside a <text> element');
		expect(span.parent).toBe(text);
		expect(/** @type {TextRenderable} */ (text.renderable).getTextChildren()).toEqual([
			/** @type {any} */ (span.renderable)
		]);
	});

	test('a discarded node is recreated when inserted again', async () => {
		const box = element('box', { width: 5 });
		renderer.insert(root, box, null);
		const first = box.renderable;

		renderer.remove(box);
		await microtasks();
		expect(/** @type {any} */ (first)?.isDestroyed).toBe(true);

		renderer.insert(root, box, null);
		expect(box.renderable).not.toBe(first);
		expect(/** @type {any} */ (box.renderable)?.isDestroyed).toBe(false);
		expect(setup.renderer.root.getChildren()).toEqual([/** @type {any} */ (box.renderable)]);
	});

	test('discarding a subtree destroys materialized nodes that were moved into it', async () => {
		const moved = element('box');
		renderer.insert(root, moved, null);
		const renderable = moved.renderable;

		// an element that was never materialized, in a fragment (like an offscreen branch)
		const fragment = renderer.createFragment();
		const outer = element('box');
		renderer.insert(fragment, outer, null);
		renderer.insert(outer, moved, null);

		renderer.remove(outer);
		await microtasks();

		expect(/** @type {any} */ (renderable)?.isDestroyed).toBe(true);
	});
});

describe('text', () => {
	test('anchors resolve to the right position when the text has raw string children', () => {
		const text = element('text');
		renderer.insert(root, text, null);
		const native = /** @type {TextRenderable} */ (text.renderable);
		native.add('prefix|'); // added outside of Svelte

		const b = renderer.createText('B');
		renderer.insert(text, b, null);
		const a = renderer.createText('A');
		renderer.insert(text, a, b);

		expect(
			native.textNode.children.map((child) =>
				typeof child === 'string' ? child : /** @type {TextNodeRenderable} */ (child).children.join('')
			)
		).toEqual(['prefix|', 'A', 'B']);
	});

	test('content takes precedence over the children, until it is removed', async () => {
		const text = element('text', { content: 'from content' });
		const child = renderer.createText('from children');
		renderer.insert(text, child, null);
		renderer.insert(root, text, null);
		expect(await first_line()).toBe('from content');

		renderer.setText(child, 'changed children');
		expect(await first_line()).toBe('from content');

		// styled text from OpenTUI's `t` template
		renderer.setAttribute(text, 'content', t`styled ${bold('content')}`);
		expect(await first_line()).toBe('styled content');

		renderer.removeAttribute(text, 'content');
		expect(await first_line()).toBe('changed children');

		renderer.setText(child, 'children again');
		expect(await first_line()).toBe('children again');
	});

	test('boolean inline attributes', () => {
		const text = element('text');
		const span = element('span', { underline: '', bold: '' });
		renderer.insert(span, renderer.createText('x'), null);
		renderer.insert(text, span, null);
		renderer.insert(root, text, null);

		const attributes = /** @type {TextNodeRenderable} */ (span.renderable).attributes;
		expect(attributes & TextAttributes.UNDERLINE).toBeTruthy();
		expect(attributes & TextAttributes.BOLD).toBeTruthy();
	});

	test("removing an override of an inline element's own formatting restores it", () => {
		const text = element('text');
		const b = element('b', { bold: false });
		renderer.insert(b, renderer.createText('x'), null);
		renderer.insert(text, b, null);
		renderer.insert(root, text, null);

		const span = /** @type {TextNodeRenderable} */ (b.renderable);
		expect(span.attributes & TextAttributes.BOLD).toBeFalsy();

		renderer.removeAttribute(b, 'bold');
		expect(span.attributes & TextAttributes.BOLD).toBeTruthy();
	});

	test('moving an inline element in or out of whiteSpace="pre" updates the text inside it', () => {
		const collapsed = element('text');
		const pre = element('text', { whiteSpace: 'pre' });
		const span = element('span');
		const child = renderer.createText('a   b');
		renderer.insert(span, child, null);
		renderer.insert(collapsed, span, null);
		renderer.insert(root, collapsed, null);
		renderer.insert(root, pre, null);

		const node = /** @type {TextNodeRenderable} */ (child.renderable);
		expect(node.children).toEqual(['a b']);

		renderer.insert(pre, span, null);
		expect(node.children).toEqual(['a   b']);

		renderer.insert(collapsed, span, null);
		expect(node.children).toEqual(['a b']);
	});
});

describe('attributes', () => {
	test('removing an attribute restores the value the prop had', () => {
		const input = element('input', { value: 'typed' });
		const scrollbox = element('scrollbox', { scrollY: false });
		const box = element('box', { visible: false });
		renderer.insert(root, input, null);
		renderer.insert(root, scrollbox, null);
		renderer.insert(root, box, null);

		expect(/** @type {any} */ (input.renderable).value).toBe('typed');
		expect(/** @type {any} */ (scrollbox.renderable).scrollY).toBe(false);
		expect(/** @type {any} */ (box.renderable).visible).toBe(false);

		// `value`'s setter rejects `undefined`, so it gets back its previous value
		renderer.removeAttribute(input, 'value');
		renderer.removeAttribute(scrollbox, 'scrollY');
		renderer.removeAttribute(box, 'visible');

		expect(/** @type {any} */ (input.renderable).value).toBe('');
		expect(/** @type {any} */ (scrollbox.renderable).scrollY).toBe(true);
		expect(/** @type {any} */ (box.renderable).visible).toBe(true);
	});

	test('constructor-only options are passed to the constructor, and changes to them are ignored', async () => {
		const warn = spyOn(console, 'warn').mockImplementation(() => {});

		try {
			const box = element('box', { buffered: '', width: 10, height: 2 });
			renderer.insert(root, box, null);
			const native = /** @type {any} */ (box.renderable);
			expect(native.buffered).toBe(true);

			// the offscreen buffer is created once the box has a size, after layout
			await setup.renderOnce();
			expect(native.frameBuffer).not.toBeNull();

			renderer.setAttribute(box, 'buffered', false);
			expect(native.buffered).toBe(true);
			expect(warn).toHaveBeenCalledTimes(1);
			expect(String(warn.mock.calls[0][0])).toContain("`buffered` can't change after <box> is created");
		} finally {
			warn.mockRestore();
		}
	});

	test('removing an id restores the generated one', () => {
		const box = element('box');
		renderer.insert(root, box, null);
		const native = /** @type {any} */ (box.renderable);
		const generated = native.id;

		renderer.setAttribute(box, 'id', 'custom');
		expect(native.id).toBe('custom');

		renderer.removeAttribute(box, 'id');
		expect(native.id).toBe(generated);
	});

	test('attribute names are case-insensitive in any casing', async () => {
		const box = element('box', { BorderStyle: 'rounded', BORDER: true, TITLE: 'hi', WIDTH: 7 });
		const text = element('text', { WHITESPACE: 'pre' });
		renderer.insert(text, renderer.createText('a  b'), null);
		renderer.insert(root, box, null);
		renderer.insert(root, text, null);

		const native = /** @type {any} */ (box.renderable);
		expect(native.borderStyle).toBe('rounded');
		expect(native.border).toBe(true);
		expect(native.title).toBe('hi');

		await setup.renderOnce();
		// the width getter returns the computed layout
		expect(native.width).toBe(7);
		expect(setup.captureCharFrame()).toContain('a  b');
	});

	test('style is rejected, with a hint to use attributes', () => {
		const box = element('box');
		expect(() => renderer.setAttribute(box, 'style', 'gap: 1')).toThrow("`style` isn't supported (on <box>)");
		expect(box.attributes.has('style')).toBe(false);

		// what `style:gap={undefined}` sets
		renderer.setAttribute(box, 'style', '');
		expect(box.attributes.has('style')).toBe(false);
	});

	test('removing nodes finishes even if an ondestroyed handler throws, then reports the error', () => {
		/** @type {(() => void)[]} */
		const queued = [];
		const queue = spyOn(globalThis, 'queueMicrotask').mockImplementation((callback) => {
			queued.push(callback);
		});

		try {
			const first = element('box');
			const second = element('box');
			renderer.addEventListener(first, 'destroyed', () => {
				throw new Error('handler failed');
			});
			renderer.insert(root, first, null);
			renderer.insert(root, second, null);
			const natives = [first.renderable, second.renderable].map((native) => /** @type {any} */ (native));

			renderer.remove(first);
			renderer.remove(second);
			expect(queued.length).toBe(1);
			expect(() => queued[0]()).toThrow('handler failed');

			expect(natives[0].isDestroyed).toBe(true);
			expect(natives[1].isDestroyed).toBe(true);
		} finally {
			queue.mockRestore();
		}
	});

	test('event attributes set callback props where the class has them, and listen to events otherwise', () => {
		class EmitterRenderable extends BoxRenderable {}
		extend({ 'emitter-box': EmitterRenderable });

		const emitter = element('emitter-box');
		/** @type {string[]} */
		const calls = [];
		renderer.addEventListener(emitter, 'Change', (/** @type {number} */ value) => calls.push(`Change ${value}`));
		renderer.addEventListener(emitter, 'Focused', () => calls.push('Focused'));
		renderer.addEventListener(emitter, 'focused', () => calls.push('focused'));
		renderer.addEventListener(emitter, 'MouseDown', () => calls.push('MouseDown'));
		renderer.insert(root, emitter, null);

		const native = /** @type {any} */ (emitter.renderable);
		native.emit('change', 1);
		native.emit('focused');
		// a callback prop, not an event (`onMouseDown` has no getter, its setter stores the handler here)
		expect(typeof native._mouseListeners.down).toBe('function');
		native._mouseListeners.down({});

		expect(calls).toEqual(['Change 1', 'Focused', 'focused', 'MouseDown']);
		// `onChange` is only an alias for an event on <input>, <select> and <tab-select>
		expect(native.onChange).toBeUndefined();
	});

	test("a subclass's own callback setters take precedence over OpenTUI's event aliases", () => {
		class MaskedInput extends InputRenderable {
			/** @type {((value: string) => void) | undefined} */
			masked_handler;

			/** @param {((value: string) => void) | undefined} handler */
			set onInput(handler) {
				this.masked_handler = handler;
			}
		}

		class HoverSpan extends SpanRenderable {
			/** @type {(() => void) | undefined} */
			hover_handler;

			/** @param {(() => void) | undefined} handler */
			set onHover(handler) {
				this.hover_handler = handler;
			}
		}

		extend({ 'masked-input': MaskedInput, 'hover-span': HoverSpan });

		const input = element('masked-input');
		const text = element('text');
		const span = element('hover-span');
		const on_input = () => {};
		const on_hover = () => {};
		renderer.addEventListener(input, 'Input', on_input);
		renderer.addEventListener(span, 'Hover', on_hover);
		renderer.insert(text, span, null);
		renderer.insert(root, input, null);
		renderer.insert(root, text, null);

		const native_input = /** @type {MaskedInput} */ (input.renderable);
		const native_span = /** @type {HoverSpan} */ (span.renderable);
		expect(native_input.masked_handler).toBe(/** @type {any} */ (input.listeners.get('Input')).dispatch);
		expect(native_input.listenerCount('input')).toBe(0);
		expect(native_span.hover_handler).toBe(/** @type {any} */ (span.listeners.get('Hover')).dispatch);

		renderer.removeEventListener(input, 'Input', on_input);
		renderer.removeEventListener(span, 'Hover', on_hover);
		expect(native_input.masked_handler).toBeUndefined();
		expect(native_span.hover_handler).toBeUndefined();
	});

	test('a failed insert is fully undone even if an ondestroyed handler throws, and its error is thrown', () => {
		const error = spyOn(console, 'error').mockImplementation(() => {});

		try {
			const box = element('box');
			const text = element('text');
			let box_destroyed = false;
			renderer.addEventListener(box, 'destroyed', () => (box_destroyed = true));
			renderer.addEventListener(text, 'destroyed', () => {
				throw new Error('cleanup failed');
			});
			renderer.insert(box, text, null);
			renderer.insert(box, element('tex'), null);

			expect(() => renderer.insert(root, box, null)).toThrow('Unknown element <tex>');
			expect(box_destroyed).toBe(true);
			expect(box.renderable).toBeNull();
			expect(text.renderable).toBeNull();
			expect(error).toHaveBeenCalledTimes(1);
			expect(String(error.mock.calls[0][1])).toContain('cleanup failed');
		} finally {
			error.mockRestore();
		}
	});

	test('empty listener records are removed', () => {
		const box = element('box');
		const handler = () => {};
		renderer.addEventListener(box, 'MouseDown', handler);
		renderer.removeEventListener(box, 'MouseDown', handler);
		expect(box.listeners.size).toBe(0);
	});
});
