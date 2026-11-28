/** @import { BaseRenderable } from '@opentui/core' */
import {
	InputRenderable,
	SelectRenderable,
	TabSelectRenderable,
	TextRenderable,
	TextTableRenderable,
	createTextAttributes,
	isTextNodeRenderable,
	setRenderableProp
} from '@opentui/core';

/**
 * Attributes that are booleans even though the renderable's getter doesn't return one
 * (so that `<box border>`, which Svelte passes as `border=""`, means `border={true}`)
 */
const boolean_attributes = new Set([
	'border',
	'focused',
	'visible',
	'selectable',
	'buffered',
	'live',
	'enableLayout',
	'stickyScroll',
	'scrollX',
	'scrollY',
	'showScrollIndicator',
	'showDescription',
	'showUnderline',
	'wrapSelection',
	'autoplay',
	'loop',
	'muted',
	'conceal'
]);

const text_attribute_keys = [
	'bold',
	'italic',
	'underline',
	'dim',
	'blink',
	'inverse',
	'reverse',
	'hidden',
	'strikethrough'
];

/**
 * Normalizes the value Svelte passes for an attribute
 * @param {BaseRenderable} node
 * @param {string} name
 * @param {unknown} value
 */
function normalize(node, name, value) {
	if (value !== '') return value;

	// `<box border>` means `border={true}`, and `<span bold>` means `bold={true}`
	var is_boolean =
		boolean_attributes.has(name) ||
		(isTextNodeRenderable(node) && text_attribute_keys.includes(name)) ||
		typeof read_prop(node, name) === 'boolean';

	return is_boolean ? true : value;
}

/**
 * The current value of a prop, or `undefined` if it can't be read (some props only have a setter)
 * @param {BaseRenderable} node
 * @param {string} name
 * @returns {unknown}
 */
export function read_prop(node, name) {
	if (name === 'class' || /^on[A-Z]/.test(name)) return undefined;

	if (isTextNodeRenderable(node)) {
		// `bold`, `italic`... are bits of `attributes`, which <b>, <i>... set when they're created
		if (text_attribute_keys.includes(name)) {
			return (node.attributes & createTextAttributes({ [name]: true })) !== 0;
		}
		return /** @type {any} */ (node)[name];
	}

	var prop = resolve_prop_name(node, name);
	try {
		return /** @type {any} */ (node)[prop];
	} catch {
		return undefined;
	}
}

/**
 * Applies an attribute to a renderable. `prev` is the value of the previous call for the same attribute
 * (`undefined` the first time), and `value` is `undefined` when the attribute is removed.
 *
 * Returns the value that should be passed as `prev` next time.
 * @param {BaseRenderable} node
 * @param {string} name
 * @param {unknown} value
 * @param {unknown} prev
 * @returns {unknown}
 */
export function apply_prop(node, name, value, prev) {
	if (name === 'class') {
		// scoping classes and `class` have no meaning for OpenTUI
		return value;
	}

	if (isTextNodeRenderable(node)) {
		apply_text_node_prop(node, name, normalize(node, name, value));
		return value;
	}

	name = resolve_prop_name(node, name);
	value = normalize(node, name, value);

	switch (name) {
		case 'text':
		case 'content': {
			if (name === 'content' && value == null && node instanceof TextRenderable) {
				show_children(node);
				break;
			}
			if (
				(name === 'content' && node instanceof TextTableRenderable) ||
				(value !== null && typeof value === 'object' && !Array.isArray(value))
			) {
				// StyledText, table content etc
				/** @type {any} */ (node)[name] = value;
				break;
			}
			/** @type {any} */ (node)[name] = Array.isArray(value) ? value.join('') : `${value ?? ''}`;
			break;
		}
		default:
			setRenderableProp(node, name, value, prev);
	}

	return value;
}

/**
 * Props (accessors) of each renderable class, by lowercase name
 * @type {WeakMap<object, Map<string, string>>}
 */
const props_cache = new WeakMap();

/**
 * @param {object} proto
 */
function get_props(proto) {
	var props = props_cache.get(proto);
	if (props) return props;

	props = new Map();
	/** @type {object | null} */
	var current = proto;
	while (current && current !== Object.prototype) {
		for (var key of Object.getOwnPropertyNames(current)) {
			var lowercase = key.toLowerCase();
			// lowercase props too, so that `WIDTH` sets `width`
			if (!props.has(lowercase) && Object.getOwnPropertyDescriptor(current, key)?.set) {
				props.set(lowercase, key);
			}
		}
		current = Object.getPrototypeOf(current);
	}

	props_cache.set(proto, props);
	return props;
}

/**
 * Attribute names are case-insensitive, like in HTML: `borderstyle` sets `borderStyle`. Names that the renderable
 * has a prop for are used as they are
 * @param {BaseRenderable} node
 * @param {string} name
 */
export function resolve_prop_name(node, name) {
	if (name in node) return name;
	return get_props(Object.getPrototypeOf(node)).get(name.toLowerCase()) ?? name;
}

/**
 * `content` takes precedence over the children of a `<text>` (OpenTUI ignores them once it's set). When it's
 * removed, the text shows its children again. OpenTUI has no API for that, so this resets its internal flag
 * (tests/tree.test.js checks that this keeps working)
 * @param {TextRenderable} node
 */
function show_children(node) {
	var internals = /** @type {any} */ (node);
	if (!internals._hasManualStyledText) return;

	internals._hasManualStyledText = false;
	// mark the children as changed, so that the text is composed from them again
	node.textNode.children = node.textNode.children.slice();
	node.requestRender();
}

/**
 * Options that renderables only read when they're constructed
 * @type {Map<string, string>}
 */
export const constructor_options = new Map([
	['buffered', 'buffered'],
	['enablelayout', 'enableLayout']
]);

/**
 * @param {import('@opentui/core').TextNodeRenderable} node
 * @param {string} name
 * @param {any} value
 */
function apply_text_node_prop(node, name, value) {
	switch (name) {
		case 'href':
			node.link = value == null ? undefined : { url: String(value) };
			break;
		case 'link':
		case 'fg':
		case 'bg':
		case 'attributes':
		case 'id':
			/** @type {any} */ (node)[name] = value;
			break;
		default:
			if (text_attribute_keys.includes(name)) {
				var attribute = createTextAttributes({ [name]: true });
				node.attributes = value ? node.attributes | attribute : node.attributes & ~attribute;
			}
	}
}

/**
 * Callback props (setters like `onMouseDown`) of each renderable class, by lowercase name, so that
 * `onmousedown` and `onMouseDown` both map to `onMouseDown`
 * @type {WeakMap<object, Map<string, { prop: string; owner: object }>>}
 */
const callback_props_cache = new WeakMap();

/**
 * Callback props that `setRenderableProp` maps to events, for the classes it does that for (like
 * `@opentui/solid`, `onChange` on an `<input>` listens to its `change` event)
 * @type {Map<string, { prop: string; classes: Function[] }>}
 */
const event_props = new Map([
	['onchange', { prop: 'onChange', classes: [InputRenderable, SelectRenderable, TabSelectRenderable] }],
	['oninput', { prop: 'onInput', classes: [InputRenderable] }],
	['onsubmit', { prop: 'onSubmit', classes: [InputRenderable] }],
	['onselect', { prop: 'onSelect', classes: [SelectRenderable, TabSelectRenderable] }]
]);

/**
 * @param {object} proto
 * @returns {Map<string, { prop: string; owner: object }>} the setters, with the prototype that defines them
 */
function get_callback_props(proto) {
	var props = callback_props_cache.get(proto);
	if (props) return props;

	props = new Map();

	/** @type {object | null} */
	var current = proto;
	while (current && current !== Object.prototype) {
		for (var key of Object.getOwnPropertyNames(current)) {
			if (key.length > 2 && key.startsWith('on') && key[2] === key[2].toUpperCase()) {
				var lowercase = key.toLowerCase();
				// the closest class wins
				if (props.has(lowercase)) continue;
				var descriptor = Object.getOwnPropertyDescriptor(current, key);
				if (descriptor?.set) props.set(lowercase, { prop: key, owner: current });
			}
		}
		current = Object.getPrototypeOf(current);
	}

	callback_props_cache.set(proto, props);
	return props;
}

/**
 * How an event attribute (`onMouseDown` or `onmousedown`, which Svelte passes as `MouseDown` / `mousedown`)
 * is applied to a renderable:
 * - `alias`: one of the callback props that `setRenderableProp` maps to an event (`onChange` on an `<input>`)
 * - `setter`: a callback prop of the renderable's class (`onMouseDown`), which is assigned directly
 * - `null`: neither, so the handler listens to the renderable's event with that name (see `event_name`)
 *
 * A setter takes precedence over an alias if it's defined by a subclass of the class the alias is for (e.g.
 * a custom input with its own `onInput`), but not if it's inherited by it (`<input>` inherits Textarea's
 * `onSubmit`, and still gets the alias)
 * @param {BaseRenderable} node
 * @param {string} type
 * @returns {{ kind: 'alias' | 'setter'; prop: string } | null}
 */
export function resolve_callback_prop(node, type) {
	var name = ('on' + type).toLowerCase();
	var setter = get_callback_props(Object.getPrototypeOf(node)).get(name);

	var alias = event_props.get(name);
	var alias_class = alias?.classes.find((constructor) => node instanceof constructor);

	if (alias !== undefined && alias_class !== undefined) {
		var subclass_setter =
			setter !== undefined &&
			setter.owner !== alias_class.prototype &&
			!Object.prototype.isPrototypeOf.call(setter.owner, alias_class.prototype);
		if (!subclass_setter) return { kind: 'alias', prop: alias.prop };
	}

	return setter === undefined ? null : { kind: 'setter', prop: setter.prop };
}

/**
 * The event an attribute listens to, if it isn't a callback prop: OpenTUI's events are lowercase, so
 * `onChange` and `onchange` listen to `change`, and `onfocused` to `focused`
 * @param {string} type
 */
function event_name(type) {
	return type.charAt(0).toLowerCase() + type.slice(1);
}

/**
 * Sets (or with `handler === undefined`, clears) the handler of an event
 * @param {BaseRenderable} node
 * @param {string} type
 * @param {((...args: any[]) => any) | undefined} handler
 * @param {((...args: any[]) => any) | undefined} prev
 */
export function apply_event(node, type, handler, prev) {
	var callback = resolve_callback_prop(node, type);

	if (callback?.kind === 'alias') {
		setRenderableProp(node, callback.prop, handler, prev);
		return;
	}

	if (callback?.kind === 'setter') {
		/** @type {any} */ (node)[callback.prop] = handler;
		return;
	}

	var event = event_name(type);
	if (prev) node.off(event, prev);
	if (handler) node.on(event, handler);
}
