/** @import { RenderContext, TextNodeOptions, BaseRenderable } from '@opentui/core' */
import {
	ASCIIFontRenderable,
	BoxRenderable,
	CodeRenderable,
	DiffRenderable,
	ImageRenderable,
	InputRenderable,
	LineNumberRenderable,
	MarkdownRenderable,
	ScrollBoxRenderable,
	SelectRenderable,
	TabSelectRenderable,
	TextareaRenderable,
	TextAttributes,
	TextNodeRenderable,
	TextRenderable,
	VideoRenderable
} from '@opentui/core';

/**
 * A class that can be used as an element: it's constructed with the render context of the tree
 * it's inserted into and `{ id }`, then every attribute is applied to the instance.
 * @typedef {new (ctx: RenderContext, options: any) => BaseRenderable} RenderableConstructor
 */

/** Inline text node, only valid inside `<text>` (or another inline node) */
export class SpanRenderable extends TextNodeRenderable {
	/**
	 * @param {RenderContext | null} _ctx
	 * @param {TextNodeOptions} options
	 */
	constructor(_ctx, options) {
		super(options);
	}
}

export class BoldSpanRenderable extends SpanRenderable {
	/**
	 * @param {RenderContext | null} ctx
	 * @param {TextNodeOptions} options
	 */
	constructor(ctx, options) {
		super(ctx, options);
		this.attributes = (this.attributes || 0) | TextAttributes.BOLD;
	}
}

export class ItalicSpanRenderable extends SpanRenderable {
	/**
	 * @param {RenderContext | null} ctx
	 * @param {TextNodeOptions} options
	 */
	constructor(ctx, options) {
		super(ctx, options);
		this.attributes = (this.attributes || 0) | TextAttributes.ITALIC;
	}
}

export class UnderlineSpanRenderable extends SpanRenderable {
	/**
	 * @param {RenderContext | null} ctx
	 * @param {TextNodeOptions} options
	 */
	constructor(ctx, options) {
		super(ctx, options);
		this.attributes = (this.attributes || 0) | TextAttributes.UNDERLINE;
	}
}

export class LineBreakRenderable extends SpanRenderable {
	/**
	 * @param {RenderContext | null} ctx
	 * @param {TextNodeOptions} options
	 */
	constructor(ctx, options) {
		super(ctx, options);
		super.add('\n');
	}

	/** `<br>` never has children of its own */
	add() {
		return -1;
	}
}

export class LinkRenderable extends SpanRenderable {}

/** @type {Record<string, RenderableConstructor>} */
export const base_components = {
	box: BoxRenderable,
	text: TextRenderable,
	input: InputRenderable,
	select: SelectRenderable,
	textarea: TextareaRenderable,
	'ascii-font': ASCIIFontRenderable,
	'tab-select': TabSelectRenderable,
	scrollbox: ScrollBoxRenderable,
	code: CodeRenderable,
	diff: DiffRenderable,
	'line-number': LineNumberRenderable,
	markdown: MarkdownRenderable,
	image: ImageRenderable,
	video: VideoRenderable,

	span: SpanRenderable,
	strong: BoldSpanRenderable,
	b: BoldSpanRenderable,
	em: ItalicSpanRenderable,
	i: ItalicSpanRenderable,
	u: UnderlineSpanRenderable,
	br: LineBreakRenderable,
	a: LinkRenderable
};

/** @type {Record<string, RenderableConstructor>} */
const catalogue = { ...base_components };

/**
 * Registers custom renderables as elements. Since Svelte doesn't allow underscores in tag names,
 * use kebab-case or camelCase names.
 *
 * @example
 * ```js
 * extend({ 'console-button': ConsoleButtonRenderable });
 * ```
 * ```svelte
 * <console-button label="Click me" />
 * ```
 * @param {Record<string, RenderableConstructor>} components
 */
export function extend(components) {
	Object.assign(catalogue, components);
}

/** Returns the catalogue that maps element names to renderables */
export function getComponentCatalogue() {
	return catalogue;
}
