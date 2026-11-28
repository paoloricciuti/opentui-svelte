import { createContext } from 'svelte';
import { RGBA, SyntaxStyle } from 'opentui-svelte/core';

export const theme = {
	bg: '#0d1117',
	panel: '#161b22',
	border: '#30363d',
	focus: '#58a6ff',
	text: '#c9d1d9',
	muted: '#8b949e',
	accent: '#f78166',
	green: '#3fb950',
	yellow: '#d29922',
	purple: '#bc8cff',
	error: '#f85149'
};

/**
 * Syntax highlighting for `<code>` and `<markdown>`, shared by every component through context
 * @type {ReturnType<typeof createContext<SyntaxStyle>>}
 */
export const [get_syntax_style, set_syntax_style] = createContext();

/**
 * @param {import('opentui-svelte/core').CliRenderer} renderer
 */
export function create_syntax_style(renderer) {
	const color = (/** @type {string} */ hex) => RGBA.fromHex(hex);

	// the style belongs to the renderer's native scene, and is released with it
	return SyntaxStyle.fromStyles(
		{
			default: { fg: color(theme.text) },
			keyword: { fg: color('#ff7b72') },
			'keyword.import': { fg: color('#ff7b72') },
			string: { fg: color('#a5d6ff') },
			comment: { fg: color(theme.muted), italic: true },
			number: { fg: color('#79c0ff') },
			boolean: { fg: color('#79c0ff') },
			constant: { fg: color('#79c0ff') },
			function: { fg: color('#d2a8ff') },
			'function.method': { fg: color('#d2a8ff') },
			type: { fg: color('#ffa657') },
			property: { fg: color('#79c0ff') },
			operator: { fg: color('#ff7b72') },
			punctuation: { fg: color(theme.text) },
			variable: { fg: color(theme.text) },
			tag: { fg: color('#7ee787') },
			'markup.heading': { fg: color(theme.focus), bold: true },
			'markup.strong': { bold: true },
			'markup.italic': { italic: true },
			'markup.strikethrough': { fg: color(theme.muted) },
			'markup.link': { fg: color(theme.focus), underline: true },
			'markup.link.label': { fg: color(theme.focus) },
			'markup.link.url': { fg: color(theme.muted), underline: true },
			'markup.raw': { fg: color('#a5d6ff') },
			'markup.list': { fg: color(theme.accent) },
			'markup.quote': { fg: color(theme.muted), italic: true }
		},
		renderer.nativeScene
	);
}
