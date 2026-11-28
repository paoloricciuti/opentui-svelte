import { createRenderer } from 'svelte/renderer';
import {
	OpenTUIComment,
	OpenTUIElement,
	OpenTUIFragment,
	OpenTUIText,
	add_listener,
	insert,
	remove,
	remove_attribute,
	remove_listener,
	set_attribute,
	set_text
} from './nodes.js';

// With `experimental.async`, Svelte's `tick()` waits for `requestAnimationFrame` (racing it against a
// `setTimeout`), which doesn't exist in Bun or Node. Without this, `await tick()` would throw
if (typeof globalThis.requestAnimationFrame !== 'function') {
	globalThis.requestAnimationFrame = (callback) =>
		/** @type {number} */ (/** @type {unknown} */ (setTimeout(() => callback(performance.now()), 16)));
	globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
}

/**
 * The Svelte renderer for OpenTUI. Components compiled with
 * `experimental: { customRenderer: 'opentui-svelte/renderer' }` (which the Bun plugin sets up)
 * render through it.
 */
export default createRenderer({
	createFragment() {
		return new OpenTUIFragment();
	},
	createElement(name) {
		return new OpenTUIElement(name);
	},
	createText(data) {
		return new OpenTUIText(data);
	},
	createComment(data) {
		return new OpenTUIComment(data);
	},

	getNodeType(node) {
		return node.type;
	},
	getText(node) {
		return node.data;
	},
	setText(node, text) {
		set_text(node, text);
	},

	getAttribute(element, name) {
		var value = element.attributes.get(name);
		return value === undefined ? null : /** @type {any} */ (value);
	},
	setAttribute(element, name, value) {
		set_attribute(element, name, value);
	},
	removeAttribute(element, name) {
		remove_attribute(element, name);
	},
	hasAttribute(element, name) {
		return element.attributes.has(name);
	},

	getFirstChild(node) {
		return node.first;
	},
	getLastChild(node) {
		return node.last;
	},
	getNextSibling(node) {
		return node.next;
	},
	getParent(node) {
		return node.parent;
	},

	insert(parent, node, anchor) {
		insert(parent, node, anchor);
	},
	remove(node) {
		remove(node);
	},

	addEventListener(element, type, handler) {
		add_listener(element, type, handler);
	},
	removeEventListener(element, type, handler) {
		remove_listener(element, type, handler);
	}
});
