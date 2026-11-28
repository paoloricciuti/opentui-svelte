/** @import { BaseRenderable, RenderContext } from '@opentui/core' */
import { TextNodeRenderable, TextRenderable, isTextNodeRenderable } from '@opentui/core';
import { getComponentCatalogue } from './catalogue.js';
import { apply_event, apply_prop, constructor_options, read_prop } from './props.js';

/*
 * Svelte works with a tree of nodes that includes things OpenTUI has no notion of: fragments, comments used
 * as block markers, whitespace between elements, and nodes that are created before Svelte knows where they
 * will be inserted (and therefore which renderer, and render context, they belong to). OpenTUI renderables,
 * on the other hand, need their render context when they're constructed.
 *
 * So Svelte gets a lightweight tree of its own (the classes below), which is mirrored into OpenTUI lazily:
 * the renderables of a subtree are created ("materialized") once it is inserted into a parent that is
 * materialized itself, starting from the root that wraps a renderable of a running renderer. Until then,
 * attributes and listeners are only recorded.
 */

let id_counter = 0;

/**
 * @param {string} name
 */
function next_id(name) {
	return `${name}-${++id_counter}`;
}

/**
 * @typedef {OpenTUIElement | OpenTUIText | OpenTUIComment} OpenTUIChildNode
 * @typedef {OpenTUIElement | OpenTUIFragment} OpenTUIParentNode
 * @typedef {OpenTUIChildNode | OpenTUIFragment} OpenTUINode
 * @typedef {(...args: any[]) => any} Handler
 * @typedef {{ type: string; handlers: Set<Handler>; dispatch: Handler }} Listener
 */

export class OpenTUIFragment {
	/** @readonly */
	type = /** @type {const} */ ('fragment');

	/** @type {OpenTUIChildNode | null} */
	first = null;

	/** @type {OpenTUIChildNode | null} */
	last = null;

	/**
	 * Fragments are never materialized
	 * @type {null}
	 */
	renderable = null;

	/** @type {null} */
	ctx = null;
}

export class OpenTUIElement {
	/** @readonly */
	type = /** @type {const} */ ('element');

	/** @type {OpenTUIParentNode | null} */
	parent = null;

	/** @type {OpenTUIChildNode | null} */
	next = null;

	/** @type {OpenTUIChildNode | null} */
	prev = null;

	/** @type {OpenTUIChildNode | null} */
	first = null;

	/** @type {OpenTUIChildNode | null} */
	last = null;

	/**
	 * The attributes, as Svelte set them
	 * @type {Map<string, unknown>}
	 */
	attributes = new Map();

	/**
	 * The values last applied to the renderable, by attribute name
	 * @type {Map<string, unknown>}
	 */
	applied = new Map();

	/**
	 * The value each prop had before its attribute was first applied, which removing the attribute restores
	 * @type {Map<string, unknown>}
	 */
	defaults = new Map();

	/**
	 * Event handlers, by event type (as Svelte passes it: `MouseDown` for `onMouseDown`)
	 * @type {Map<string, Listener>}
	 */
	listeners = new Map();

	/**
	 * The OpenTUI renderable, once the element is part of a rendered tree. Use it from an attachment:
	 * `<input {@attach (el) => el.renderable.focus()} />`
	 * @type {BaseRenderable | null}
	 */
	renderable = null;

	/** @type {RenderContext | null} */
	ctx = null;

	/** Whether this wraps a renderable that's managed by someone else, like the renderer's root */
	is_root = false;

	destroyed = false;

	/**
	 * @param {string} name
	 */
	constructor(name) {
		this.name = name;
	}
}

export class OpenTUIText {
	/** @readonly */
	type = /** @type {const} */ ('text');

	/** @type {OpenTUIParentNode | null} */
	parent = null;

	/** @type {OpenTUIChildNode | null} */
	next = null;

	/** @type {OpenTUIChildNode | null} */
	prev = null;

	/**
	 * Inside a `<text>`, an inline text node. Elsewhere, a `<text>` that's created for non-whitespace content
	 * @type {TextNodeRenderable | TextRenderable | null}
	 */
	renderable = null;

	/** @type {RenderContext | null} */
	ctx = null;

	/** Whether the text was materialized inside a `<text>` (or inline element) */
	inline = false;

	destroyed = false;

	/**
	 * @param {string} data
	 */
	constructor(data) {
		this.data = data;
	}
}

export class OpenTUIComment {
	/** @readonly */
	type = /** @type {const} */ ('comment');

	/** @type {OpenTUIParentNode | null} */
	parent = null;

	/** @type {OpenTUIChildNode | null} */
	next = null;

	/** @type {OpenTUIChildNode | null} */
	prev = null;

	/**
	 * Comments are markers for Svelte, and never rendered
	 * @type {null}
	 */
	renderable = null;

	/**
	 * @param {string} data
	 */
	constructor(data) {
		this.data = data;
	}
}

/**
 * Wraps a renderable (usually `renderer.root`) so that it can be used as the target of `mount`
 * @param {BaseRenderable} renderable
 */
export function create_root(renderable) {
	var root = new OpenTUIElement('#root');
	root.renderable = renderable;
	root.ctx = /** @type {any} */ (renderable).ctx ?? null;
	root.is_root = true;
	return root;
}

/**
 * Whether the children of a renderable are inline text
 * @param {BaseRenderable} renderable
 */
function is_text_container(renderable) {
	return renderable instanceof TextRenderable || isTextNodeRenderable(renderable);
}

/**
 * @param {BaseRenderable} renderable
 * @returns {unknown[]}
 */
function get_renderable_children(renderable) {
	// the indices `add(child, index)` uses: those of all the children of the text, including raw strings
	if (renderable instanceof TextRenderable) return renderable.textNode.children;
	if (isTextNodeRenderable(renderable)) return renderable.children;
	return renderable.getChildren();
}

/**
 * Applies an attribute to the renderable of a materialized element, remembering the prop's value from before
 * the first time, so that removing the attribute can restore it
 * @param {OpenTUIElement} element
 * @param {BaseRenderable} renderable
 * @param {string} name
 * @param {unknown} value
 */
function apply_attribute(element, renderable, name, value) {
	if (!element.defaults.has(name)) element.defaults.set(name, read_prop(renderable, name));
	element.applied.set(name, apply_prop(renderable, name, value, element.applied.get(name)));
}

/**
 * Options that are only read by the constructor (like `buffered`) can't change afterwards: warns and returns
 * `true` if `name` is one of those
 * @param {OpenTUIElement} element
 * @param {string} name
 */
function constructor_option_changed(element, name) {
	var option = constructor_options.get(name.toLowerCase());
	if (option === undefined) return false;

	console.warn(
		`[opentui-svelte] \`${option}\` can't change after <${element.name}> is created, so the change is ignored. Use {#key} to recreate the element`
	);
	return true;
}

/**
 * @param {OpenTUIElement} element
 * @param {string} name
 * @param {unknown} value
 */
export function set_attribute(element, name, value) {
	if (name.toLowerCase() === 'style') {
		// `style:` directives without a value (`style:gap={undefined}`) set an empty style
		if (value == null || value === '') return;
		throw new Error(
			`[opentui-svelte] \`style\` isn't supported (on <${element.name}>): set props as attributes instead, like \`flexDirection="row" gap={1}\` rather than \`style="flex-direction: row; gap: 1"\` or \`style:gap={1}\``
		);
	}

	element.attributes.set(name, value);

	if (is_white_space_attribute(name)) {
		refresh_text(element);
		return;
	}

	if (element.renderable !== null && !element.destroyed && constructor_option_changed(element, name)) return;

	if (element.renderable !== null && !element.destroyed) {
		apply_attribute(element, element.renderable, name, value);
	}
}

/*
 * Whitespace. Svelte keeps the whitespace inside text as it's written (only trimming it around elements), and
 * leaves the rest to CSS, which collapses it in the browser. A terminal has no CSS, so the newlines and indentation
 * of the markup would be printed. Like HTML, runs of whitespace are collapsed to a single space, unless the
 * `<text>` has `whiteSpace="pre"` (like CSS `white-space: pre`). `<br>` breaks lines
 */

/**
 * @param {string} name
 */
function is_white_space_attribute(name) {
	return name.toLowerCase() === 'whitespace';
}

/**
 * Whether the text node is inside an element with `whiteSpace="pre"`
 * @param {OpenTUIText} node
 */
function preserves_white_space(node) {
	for (var parent = node.parent; parent !== null && parent.type === 'element'; parent = parent.parent) {
		var value;
		for (var [name, attribute] of parent.attributes) {
			if (is_white_space_attribute(name) && attribute != null) value = attribute;
		}
		if (value != null) return value === 'pre' || value === true || value === '';
		if (parent.renderable instanceof TextRenderable) break;
	}
	return false;
}

/**
 * The text a text node displays
 * @param {OpenTUIText} node
 */
function display_text(node) {
	if (!node.inline) return node.data.trim().replace(/\s+/g, ' ');
	return preserves_white_space(node) ? node.data : node.data.replace(/\s+/g, ' ');
}

/**
 * Updates the inline text nodes inside an element, after its `whiteSpace` changed (or it moved)
 * @param {OpenTUIElement} element
 */
function refresh_text(element) {
	for (var child = element.first; child !== null; child = child.next) {
		if (child.type === 'element') refresh_text(child);
		else if (child.type === 'text' && child.inline && !child.destroyed) refresh_text_node(child);
	}
}

/**
 * @param {OpenTUIElement} element
 * @param {string} name
 */
export function remove_attribute(element, name) {
	if (!element.attributes.has(name)) return;
	element.attributes.delete(name);
	if (is_white_space_attribute(name)) {
		refresh_text(element);
		return;
	}
	if (element.renderable !== null && !element.destroyed && constructor_option_changed(element, name)) return;

	if (element.renderable !== null && !element.destroyed) {
		restore_prop(element, element.renderable, name);
	}
	element.applied.delete(name);
	element.defaults.delete(name);
}

/**
 * Restores a prop after its attribute was removed. Booleans get back the value they had (`scrollY` defaults to
 * `true`, `visible` too...). Other props get `undefined`, which OpenTUI's setters treat as a reset, except for some
 * (like `value` on `<input>`) that reject it, which get back the value they had instead
 * @param {OpenTUIElement} element
 * @param {BaseRenderable} renderable
 * @param {string} name
 */
function restore_prop(element, renderable, name) {
	var previous = element.defaults.get(name);
	var prev = element.applied.get(name);

	// `id` accepts `undefined`, but the renderable should keep the id it was created with
	if (typeof previous === 'boolean' || (name.toLowerCase() === 'id' && previous !== undefined)) {
		apply_prop(renderable, name, previous, prev);
		return;
	}

	try {
		apply_prop(renderable, name, undefined, prev);
	} catch (error) {
		if (previous === undefined) throw error;
		apply_prop(renderable, name, previous, prev);
	}
}

/**
 * @param {OpenTUIElement} element
 * @param {string} type
 * @param {Handler} handler
 */
export function add_listener(element, type, handler) {
	var listener = element.listeners.get(type);

	if (listener === undefined) {
		/** @type {Set<Handler>} */
		var handlers = new Set();
		listener = {
			type,
			handlers,
			dispatch(...args) {
				var result;
				for (var handler of handlers) result = handler.apply(this, args);
				return result;
			}
		};
		element.listeners.set(type, listener);
	}

	var was_empty = listener.handlers.size === 0;
	listener.handlers.add(handler);

	if (was_empty && element.renderable !== null && !element.destroyed) {
		apply_event(element.renderable, listener.type, listener.dispatch, undefined);
	}
}

/**
 * @param {OpenTUIElement} element
 * @param {string} type
 * @param {Handler} handler
 */
export function remove_listener(element, type, handler) {
	var listener = element.listeners.get(type);
	if (listener === undefined || !listener.handlers.delete(handler)) return;
	if (listener.handlers.size > 0) return;

	element.listeners.delete(type);
	if (element.renderable !== null && !element.destroyed) {
		apply_event(element.renderable, listener.type, undefined, listener.dispatch);
	}
}

/**
 * Creates the renderables of a node and its descendants, without attaching the node itself. Nodes whose
 * renderable is created are added to `created`, so that they can be rolled back if something fails
 * @param {OpenTUIChildNode} node
 * @param {RenderContext} ctx
 * @param {boolean} inline whether the node is inside a `<text>`
 * @param {OpenTUIChildNode[]} created
 */
function materialize(node, ctx, inline, created) {
	if (node.type === 'comment') return;

	if (node.type === 'text') {
		if (node.renderable !== null) {
			if (node.inline === inline && node.ctx === ctx) {
				// it may have moved in or out of a `whiteSpace="pre"` element
				refresh_text_node(node);
				return;
			}
			// moved between inline and block content, or to another renderer: it needs a different renderable
			var previous = node.renderable;
			node.renderable = null;
			destroy_renderable(previous);
		}

		node.ctx = ctx;
		node.inline = inline;
		node.renderable = create_text_renderable(node);
		if (node.renderable !== null) created.push(node);
		return;
	}

	if (node.renderable !== null) {
		check_placement(node, ctx, inline);
		// an inline element may have moved in or out of a `whiteSpace="pre"` element
		if (inline) refresh_text(node);
		return;
	}

	var catalogue = getComponentCatalogue();
	var constructor = Object.hasOwn(catalogue, node.name) ? catalogue[node.name] : undefined;
	if (!constructor) {
		throw new Error(
			`[opentui-svelte] Unknown element <${node.name}>. Use \`extend\` to register custom renderables`
		);
	}

	/** @type {Record<string, unknown>} */
	var options = { id: next_id(node.name) };

	// some options are only read by the constructor
	for (var [name, value] of node.attributes) {
		var option = constructor_options.get(name.toLowerCase());
		if (option !== undefined) options[option] = value === '' ? true : value;
	}

	var renderable = new constructor(ctx, options);
	node.renderable = renderable;
	node.ctx = ctx;
	created.push(node);

	check_placement(node, ctx, inline);

	for (var [name, value] of node.attributes) {
		if (is_white_space_attribute(name) || constructor_options.has(name.toLowerCase())) continue;
		apply_attribute(node, renderable, name, value);
	}

	for (var listener of node.listeners.values()) {
		if (listener.handlers.size > 0) {
			apply_event(renderable, listener.type, listener.dispatch, undefined);
		}
	}

	var children_inline = is_text_container(renderable);

	for (var child = node.first; child !== null; child = child.next) {
		materialize(child, ctx, children_inline, created);
		if (child.renderable !== null) renderable.add(child.renderable);
	}
}

/**
 * Throws if a materialized element can't be placed where it is (inline elements outside a `<text>`, layout
 * elements inside one, or a tree that belongs to another renderer)
 * @param {OpenTUIElement} node
 * @param {RenderContext} ctx
 * @param {boolean} inline
 */
function check_placement(node, ctx, inline) {
	var is_inline = isTextNodeRenderable(node.renderable);

	if (is_inline && !inline) {
		throw new Error(`[opentui-svelte] <${node.name}> must be placed inside a <text> element`);
	}

	if (!is_inline && inline) {
		throw new Error(
			`[opentui-svelte] <${node.name}> can't be placed inside a <text> element, which can only contain text and inline elements like <span>, <b>, <i>, <u>, <a> and <br>`
		);
	}

	if (node.ctx !== ctx) {
		throw new Error(
			`[opentui-svelte] <${node.name}> was moved to a tree that belongs to a different renderer`
		);
	}
}

/**
 * Undoes a failed materialization: destroys the renderables that were created (children first), without
 * destroying renderables that existed before (moved into the subtree), and resets the nodes. Errors thrown
 * while doing that (by `ondestroyed` handlers) don't stop it, and are returned
 * @param {OpenTUIChildNode[]} created
 * @returns {unknown[]}
 */
function roll_back(created) {
	var nodes = new Set(created);
	/** @type {unknown[]} */
	var errors = [];

	for (var i = created.length - 1; i >= 0; i--) {
		var node = created[i];
		var renderable = node.renderable;
		if (node.type === 'comment' || renderable === null) continue;

		node.renderable = null;
		node.ctx = null;

		try {
			if (node.type === 'element') {
				node.applied.clear();
				node.defaults.clear();
				// keep the renderables that were moved in, they belong to someone else
				for (var child = node.first; child !== null; child = child.next) {
					if (child.renderable !== null && !nodes.has(child) && child.renderable.parent) {
						renderable.remove(child.renderable);
					}
				}
			}

			if (!(/** @type {any} */ (renderable).isDestroyed)) renderable.destroy();
		} catch (error) {
			errors.push(error);
		}
	}

	return errors;
}

/**
 * Makes a destroyed subtree usable again (if it's inserted after it was discarded), so that it's recreated
 * from its recorded attributes and listeners
 * @param {OpenTUIChildNode} node
 */
function revive(node) {
	if (node.type === 'comment') return;

	node.destroyed = false;
	node.renderable = null;
	node.ctx = null;

	if (node.type === 'element') {
		node.applied.clear();
		node.defaults.clear();
		for (var child = node.first; child !== null; child = child.next) revive(child);
	}
}

/**
 * @param {OpenTUIText} node
 */
function refresh_text_node(node) {
	if (node.renderable === null) return;
	if (node.inline) /** @type {TextNodeRenderable} */ (node.renderable).children = [display_text(node)];
	else /** @type {TextRenderable} */ (node.renderable).content = display_text(node);
}

/**
 * @param {OpenTUIText} node a text node with its `ctx` and `inline` set
 * @returns {TextNodeRenderable | TextRenderable | null}
 */
function create_text_renderable(node) {
	if (node.inline) {
		return TextNodeRenderable.fromString(display_text(node), { id: next_id('text-node') });
	}

	// text directly inside a layout element: whitespace between elements is ignored, anything else is
	// wrapped in a <text>, so that `<box>Count: {count}</box>` works
	if (node.data.trim() === '') return null;
	return new TextRenderable(/** @type {RenderContext} */ (node.ctx), {
		id: next_id('text'),
		content: display_text(node)
	});
}

/**
 * Adds the renderable of a materialized child to its (materialized) parent's renderable, at the position
 * that matches the position of the child in the tree
 * @param {OpenTUIElement} parent
 * @param {OpenTUIChildNode} child
 */
function attach(parent, child) {
	var renderable = child.renderable;
	var parent_renderable = /** @type {BaseRenderable} */ (parent.renderable);
	if (renderable === null) return;

	var anchor = child.next;
	while (anchor !== null && anchor.renderable === null) anchor = anchor.next;

	if (anchor !== null) {
		var index = get_renderable_children(parent_renderable).indexOf(anchor.renderable);
		if (index !== -1) {
			parent_renderable.add(renderable, index);
			return;
		}
	}

	parent_renderable.add(renderable);
}

/**
 * Removes the renderable of a child from its parent's renderable, if it's there
 * @param {OpenTUIChildNode} child
 */
function detach(child) {
	var parent = child.parent;
	if (parent === null || parent.renderable === null || child.renderable === null) return;
	if (parent.type === 'element' && parent.destroyed) return;

	// e.g. the renderer was destroyed, and then the component unmounted
	var renderable = /** @type {any} */ (child.renderable);
	if (renderable.isDestroyed || /** @type {any} */ (parent.renderable).isDestroyed || !renderable.parent) return;

	parent.renderable.remove(child.renderable);
}

/**
 * @param {OpenTUIParentNode} parent
 * @param {OpenTUIChildNode} node
 * @param {OpenTUIChildNode | null} anchor
 */
function link(parent, node, anchor) {
	node.parent = parent;
	node.next = anchor;

	if (anchor === null) {
		node.prev = parent.last;
		if (parent.last !== null) parent.last.next = node;
		else parent.first = node;
		parent.last = node;
	} else {
		node.prev = anchor.prev;
		if (anchor.prev !== null) anchor.prev.next = node;
		else parent.first = node;
		anchor.prev = node;
	}
}

/**
 * @param {OpenTUIChildNode} node
 */
function unlink(node) {
	var parent = node.parent;
	if (parent === null) return;

	if (node.prev !== null) node.prev.next = node.next;
	else parent.first = node.next;

	if (node.next !== null) node.next.prev = node.prev;
	else parent.last = node.prev;

	node.parent = node.prev = node.next = null;
}

/**
 * @param {OpenTUIParentNode} parent
 * @param {OpenTUINode} node
 * @param {OpenTUIChildNode | null} anchor
 */
export function insert(parent, node, anchor) {
	if (node.type === 'fragment') {
		var child = node.first;
		while (child !== null) {
			var next = child.next;
			insert(parent, child, anchor);
			child = next;
		}
		return;
	}

	if (node === anchor) return;

	var materialized = parent.type === 'element' && parent.renderable !== null && !parent.destroyed;

	// a node that was discarded (and destroyed) is recreated
	if (node.type !== 'comment' && node.destroyed) revive(node);

	// check that a materialized element can go there before moving anything
	if (materialized && node.type === 'element' && node.renderable !== null) {
		check_placement(
			node,
			/** @type {RenderContext} */ (parent.ctx),
			is_text_container(/** @type {BaseRenderable} */ (parent.renderable))
		);
	}

	if (node.parent !== null) {
		detach(node);
		unlink(node);
	}

	link(parent, node, anchor);

	if (materialized) {
		/** @type {OpenTUIChildNode[]} */
		var created = [];

		try {
			materialize(
				node,
				/** @type {RenderContext} */ (parent.ctx),
				is_text_container(/** @type {BaseRenderable} */ (parent.renderable)),
				created
			);
			attach(/** @type {OpenTUIElement} */ (parent), node);
		} catch (error) {
			// leave the node in the tree, unmaterialized, so that the virtual and native trees still match. The
			// error that made the insert fail is the one that's thrown, errors while undoing it are only logged
			for (var cleanup_error of roll_back(created)) {
				console.error('[opentui-svelte] Error while undoing a failed insert:', cleanup_error);
			}
			throw error;
		}
	}
}

/** @type {Set<OpenTUIChildNode>} */
var removed = new Set();
var destroy_queued = false;

/**
 * @param {OpenTUIChildNode} node
 */
export function remove(node) {
	if (node.parent === null) return;
	detach(node);
	unlink(node);

	// Svelte discards removed nodes, but wait until the current work is done in case
	// the node is inserted somewhere else, then release the native resources
	if (node.renderable === null && node.type !== 'element') return;
	removed.add(node);

	if (!destroy_queued) {
		destroy_queued = true;
		queueMicrotask(flush_removed);
	}
}

function flush_removed() {
	destroy_queued = false;
	var nodes = [...removed];
	removed.clear();

	/** @type {unknown[]} */
	var errors = [];
	for (var node of nodes) {
		if (node.parent === null) destroy(node, errors);
	}

	// everything is destroyed even if an `ondestroyed` handler throws, then the errors are reported
	if (errors.length === 1) throw errors[0];
	if (errors.length > 1) throw new AggregateError(errors, '[opentui-svelte] Errors while destroying renderables');
}

/**
 * Destroys the renderables of a detached subtree. Errors thrown while destroying (by `ondestroyed` handlers)
 * are added to `errors`, and the rest of the subtree is still destroyed
 * @param {OpenTUIChildNode} node
 * @param {unknown[]} errors
 */
export function destroy(node, errors) {
	if (node.type === 'comment') return;
	if (node.type === 'element' && node.is_root) return;

	node.destroyed = true;
	if (node.renderable !== null) {
		try {
			destroy_renderable(node.renderable);
		} catch (error) {
			errors.push(error);
		}
	}

	// descendants can have renderables that aren't native descendants of this node's renderable, e.g. if
	// materialized nodes were moved into a subtree that was never materialized (or if destroying it threw)
	if (node.type === 'element') {
		for (var child = node.first; child !== null; child = child.next) destroy(child, errors);
	}
}

/**
 * @param {BaseRenderable} renderable
 */
function destroy_renderable(renderable) {
	if (/** @type {any} */ (renderable).isDestroyed) return;
	if (renderable.parent) return; // still used somewhere, e.g. adopted by user code
	renderable.destroyRecursively();
}

/**
 * @param {OpenTUIText | OpenTUIComment} node
 * @param {string} data
 */
export function set_text(node, data) {
	node.data = data;
	if (node.type === 'comment' || node.ctx === null || node.destroyed) return;

	if (node.inline) {
		/** @type {TextNodeRenderable} */ (node.renderable).children = [display_text(node)];
		return;
	}

	// block text: create/destroy the wrapping <text> when it changes between whitespace and content
	var visible = data.trim() !== '';

	if (node.renderable !== null) {
		if (visible) {
			/** @type {TextRenderable} */ (node.renderable).content = display_text(node);
			return;
		}

		var renderable = node.renderable;
		detach(node);
		node.renderable = null;
		destroy_renderable(renderable);
		return;
	}

	if (visible) {
		node.renderable = create_text_renderable(node);
		var parent = node.parent;
		if (parent !== null && parent.type === 'element' && parent.renderable !== null && !parent.destroyed) {
			attach(parent, node);
		}
	}
}
