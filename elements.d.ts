/**
 * Types for OpenTUI elements in Svelte components, for autocompletion and type checking with svelte-check
 * and the Svelte language server.
 *
 * Importing `opentui-svelte` anywhere in a project loads them. To load them explicitly, add
 * `/// <reference types="opentui-svelte/elements" />` to a `.d.ts` file in your project.
 *
 * Elements that only exist in OpenTUI (`box`, `scrollbox`, `ascii-font`...) are fully typed. Elements that share
 * their name with an HTML or SVG element (`text`, `input`, `select`, `textarea`, `code`, `span`, `b`, `a`...)
 * can't be redefined, so OpenTUI's attributes are added to the existing types instead. The few attributes that
 * both define (like `width` on `<input>`) keep the HTML type. Prefer camelCase event attributes (`onChange`) on
 * those elements, since lowercase ones (`onchange`) are typed as DOM events there.
 */
import type {
	ASCIIFontOptions,
	ASCIIFontRenderable,
	BaseRenderable,
	BoxOptions,
	BoxRenderable,
	CodeOptions,
	CodeRenderable,
	DiffRenderable,
	DiffRenderableOptions,
	ImageRenderable,
	ImageRenderableOptions,
	InputRenderable,
	InputRenderableOptions,
	LineNumberOptions,
	LineNumberRenderable,
	MarkdownOptions,
	MarkdownRenderable,
	RGBA,
	RenderContext,
	RenderableOptions,
	ScrollBoxOptions,
	ScrollBoxRenderable,
	SelectOption,
	SelectRenderable,
	SelectRenderableOptions,
	TabSelectOption,
	TabSelectRenderable,
	TabSelectRenderableOptions,
	TextNodeRenderable,
	TextOptions,
	TextRenderable,
	TextareaOptions,
	TextareaRenderable,
	VideoRenderable,
	VideoRenderableOptions
} from '@opentui/core';
import type { ClassValue } from 'svelte/elements';

/** The element an attachment receives (an `OpenTUIElement`), with the type of its renderable */
export interface RenderableElement<TRenderable extends BaseRenderable = BaseRenderable> {
	readonly type: 'element';
	/** The element's name, like `box` */
	readonly name: string;
	/** The attributes, as Svelte set them */
	readonly attributes: ReadonlyMap<string, unknown>;
	readonly renderable: TRenderable;
}

/** An attachment (`{@attach fn}`) on an OpenTUI element */
export type RenderableAttachment<TRenderable extends BaseRenderable = BaseRenderable> = (
	element: RenderableElement<TRenderable>
) => void | (() => void);

/** Attributes every element accepts */
export interface CommonAttributes<TRenderable extends BaseRenderable = BaseRenderable> {
	/** Not supported: set props as attributes (`flexDirection="row"`) instead */
	style?: never;
	/** Ignored by OpenTUI */
	class?: ClassValue | null;
	id?: string | null;
	/** Focuses or blurs the renderable */
	focused?: boolean | null;
	/** The renderable gained focus */
	onfocused?: (() => void) | null;
	/** The renderable lost focus */
	onblurred?: (() => void) | null;
	/** The renderable was destroyed */
	ondestroyed?: (() => void) | null;
	/** The size of the renderable changed */
	onresized?: ((size: { width: number; height: number }) => void) | null;
	[key: symbol]: RenderableAttachment<TRenderable> | false | null | undefined;
}

type Nullable<T> = { [K in keyof T]?: T[K] | null };

/** Event attributes also work in lowercase (`onmousedown`) */
type LowercaseEvents<T> = {
	[K in keyof T as K extends `on${string}` ? Lowercase<K & string> : never]?: T[K];
};

/**
 * Attribute names are camelCase or all lowercase (`borderstyle` sets `borderStyle`), and svelte-check
 * lowercases the attribute names of elements without a dash in their name before checking them, so every
 * camelCase attribute has a lowercase alias. Event attributes keep their case
 */
type WithLowercase<T> = T & {
	[K in keyof T as K extends `on${string}`
		? never
		: K extends string
			? Lowercase<K> extends K
				? never
				: Lowercase<K>
			: never]?: T[K];
};

type Attributes<TOptions, TRenderable extends BaseRenderable, TExtra = {}> = WithLowercase<
	Nullable<Omit<TOptions, keyof TExtra>> & Nullable<TExtra>
> &
	CommonAttributes<TRenderable>;

/** Attributes of an element whose name doesn't exist in HTML/SVG, with lowercase event aliases */
type ElementAttributes<TOptions, TRenderable extends BaseRenderable, TExtra = {}> = Attributes<
	TOptions,
	TRenderable,
	TExtra
> &
	LowercaseEvents<Attributes<TOptions, TRenderable, TExtra>>;

/**
 * Attributes for a custom renderable registered with `extend`:
 *
 * ```ts
 * import type { ExtendedAttributes } from 'opentui-svelte/elements';
 *
 * declare module 'svelte/elements' {
 * 	interface SvelteHTMLElements {
 * 		'console-button': ExtendedAttributes<typeof ConsoleButtonRenderable>;
 * 	}
 * }
 * ```
 */
export type ExtendedAttributes<
	TConstructor extends new (ctx: RenderContext, options: any) => BaseRenderable
> = TConstructor extends new (ctx: RenderContext, options: infer TOptions) => infer TRenderable
	? TRenderable extends BaseRenderable
		? ElementAttributes<TOptions, TRenderable>
		: never
	: never;

// --- elements ---

export interface InputEvents {
	/** Called on every change, with the current value */
	onInput: (value: string) => void;
	/** Called when the value changed and the input lost focus or was submitted */
	onChange: (value: string) => void;
	/** Called when enter is pressed */
	onSubmit: (value: string) => void;
}

export interface SelectEvents<TOption> {
	/** Called when the highlighted option changes */
	onChange: (index: number, option: TOption | null) => void;
	/** Called when an option is chosen (enter) */
	onSelect: (index: number, option: TOption | null) => void;
}

export type BoxAttributes = ElementAttributes<BoxOptions, BoxRenderable>;
export type ScrollBoxAttributes = ElementAttributes<ScrollBoxOptions, ScrollBoxRenderable>;
export type AsciiFontAttributes = ElementAttributes<ASCIIFontOptions, ASCIIFontRenderable>;
export type TabSelectAttributes = ElementAttributes<
	TabSelectRenderableOptions,
	TabSelectRenderable,
	SelectEvents<TabSelectOption>
>;
export type LineNumberAttributes = ElementAttributes<LineNumberOptions, LineNumberRenderable>;
export type DiffAttributes = ElementAttributes<DiffRenderableOptions, DiffRenderable>;
export type MarkdownAttributes = ElementAttributes<MarkdownOptions, MarkdownRenderable>;

export interface TextExtras {
	/**
	 * Like CSS `white-space`: by default (`normal`), runs of whitespace in the text are collapsed to a single space,
	 * as in HTML, so that the indentation of the markup isn't printed. `pre` keeps newlines and spaces as they are
	 */
	whiteSpace: 'normal' | 'pre';
}

export type TextAttributes = Attributes<TextOptions, TextRenderable, TextExtras>;
export type InputAttributes = Attributes<InputRenderableOptions, InputRenderable, InputEvents>;
export type SelectAttributes = Attributes<
	SelectRenderableOptions,
	SelectRenderable,
	SelectEvents<SelectOption>
>;
export type TextareaAttributes = Attributes<TextareaOptions, TextareaRenderable>;
export type CodeAttributes = Attributes<CodeOptions, CodeRenderable>;
export type ImageAttributes = Attributes<ImageRenderableOptions, ImageRenderable>;
export type VideoAttributes = Attributes<VideoRenderableOptions, VideoRenderable>;

/** Attributes of the inline elements: `span`, `b`, `strong`, `i`, `em`, `u`, `a` and `br` */
export interface SpanAttributes {
	fg?: string | RGBA | null;
	bg?: string | RGBA | null;
	/** A bitmask of `TextAttributes` */
	attributes?: number | null;
	bold?: boolean | null;
	italic?: boolean | null;
	underline?: boolean | null;
	dim?: boolean | null;
	blink?: boolean | null;
	inverse?: boolean | null;
	hidden?: boolean | null;
	strikethrough?: boolean | null;
}

export interface LinkAttributes extends SpanAttributes {
	href?: string | null;
}

/** OpenTUI's attributes, minus the ones the HTML/SVG type of the element already defines */
type Additions<T, TExisting extends PropertyKey> = Omit<T, TExisting | 'style' | 'id' | 'class' | symbol>;

/**
 * Added to the attributes of every HTML element, for the inline elements (`span`, `b`...) and `<code>`, which
 * use the generic HTML types. `width`, `height` and `content` are also defined by more specific HTML elements
 * (`<img>`, `<meta>`...), so they get types that are compatible with those
 */
interface InlineAdditions
	extends Additions<
		SpanAttributes & Omit<CodeAttributes, keyof RenderableOptions>,
		'hidden' | 'content'
	> {
	content?: string | null;
	width?: number | string | null;
	height?: number | string | null;
}

/** For the elements with more specific HTML types, which already get the inline additions */
type ElementAdditions<T, TExisting extends PropertyKey> = Additions<
	T,
	TExisting | keyof InlineAdditions
>;

interface InputAdditions extends ElementAdditions<InputAttributes, 'placeholder' | 'value'> {}
interface SelectAdditions extends ElementAdditions<SelectAttributes, never> {}
interface TextareaAdditions extends ElementAdditions<TextareaAttributes, 'placeholder'> {}
interface VideoAdditions
	extends ElementAdditions<VideoAttributes, 'autoplay' | 'loop' | 'muted' | 'volume'> {}
interface LinkAdditions extends ElementAdditions<LinkAttributes, 'href' | 'hidden'> {}
interface SvgAdditions
	extends Additions<
		TextAttributes & ImageAttributes,
		'height' | 'width' | 'overflow' | 'opacity'
	> {}

declare module 'svelte/elements' {
	export interface SvelteHTMLElements {
		box: BoxAttributes;
		scrollbox: ScrollBoxAttributes;
		'ascii-font': AsciiFontAttributes;
		'tab-select': TabSelectAttributes;
		'line-number': LineNumberAttributes;
		diff: DiffAttributes;
		markdown: MarkdownAttributes;
	}

	// <span>, <b>, <strong>, <i>, <em>, <u>, <br> and <code>
	export interface HTMLAttributes<T extends EventTarget> extends InlineAdditions {}
	// <input>
	export interface HTMLInputAttributes extends InputAdditions {}
	// <select>
	export interface HTMLSelectAttributes extends SelectAdditions {}
	// <textarea>
	export interface HTMLTextareaAttributes extends TextareaAdditions {}
	// <video>
	export interface HTMLVideoAttributes extends VideoAdditions {}
	// <a>
	export interface HTMLAnchorAttributes extends LinkAdditions {}
	// <text> and <image>
	export interface SVGAttributes<T extends EventTarget> extends SvgAdditions {}
}

// Attachments on elements that share their name with an HTML/SVG element receive the DOM type of that element,
// so give those a typed `renderable` (there's no DOM in a terminal app)
declare global {
	interface HTMLElement {
		readonly renderable: BaseRenderable;
	}
	interface HTMLInputElement {
		readonly renderable: InputRenderable;
	}
	interface HTMLSelectElement {
		readonly renderable: SelectRenderable;
	}
	interface HTMLTextAreaElement {
		readonly renderable: TextareaRenderable;
	}
	interface HTMLVideoElement {
		readonly renderable: VideoRenderable;
	}
	interface HTMLSpanElement {
		readonly renderable: TextNodeRenderable;
	}
	interface HTMLAnchorElement {
		readonly renderable: TextNodeRenderable;
	}
	interface HTMLBRElement {
		readonly renderable: TextNodeRenderable;
	}
	interface SVGTextElement {
		readonly renderable: TextRenderable;
	}
	interface SVGImageElement {
		readonly renderable: ImageRenderable;
	}
}
