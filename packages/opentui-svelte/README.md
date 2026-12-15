# opentui-svelte

A [Svelte 5 custom renderer](https://svelte.dev/docs/svelte/custom-renderers) for [OpenTUI](https://github.com/anomalyco/opentui): build terminal user interfaces with ordinary Svelte components, including runes, props, snippets, `{#if}`, `{#each}`, `{#await}`, context and attachments.

```svelte
<script>
	let count = $state(0);
</script>

<box border borderStyle="rounded" padding={1} onMouseDown={() => count++}>
	<text>Clicked <b fg="#ff3e00">{count}</b> times</text>
</box>
```

> [!NOTE]
> Custom renderers are experimental in Svelte (5.59+), so this package is experimental too.

## Installation

```bash
bun add opentui-svelte svelte
```

`svelte` is a peer dependency, and `@opentui/core` comes with opentui-svelte. To use OpenTUI's APIs directly (renderable classes, `RGBA`, `TextAttributes`, types like `KeyEvent`...), import them from `opentui-svelte/core`, which re-exports the copy of `@opentui/core` that opentui-svelte renders with. That works with every package manager (with pnpm, dependencies of dependencies can't be imported), and avoids mixing two copies. That matters: custom renderables that extend the classes of another copy fail the `instanceof` checks that map `onChange`, `onSubmit` and `onSelect` to the events of `input`, `select` and `tab-select`, so those handlers would silently listen to the wrong events:

```js
import { BoxRenderable, RGBA } from 'opentui-svelte/core';
```

OpenTUI runs on Bun and on Node 26.4+. Both are supported: the steps below use Bun, see [Node](#node) for the differences.

## Usage

1. Preload the Svelte plugin in `bunfig.toml`. It compiles `.svelte` files (and `.svelte.js`/`.svelte.ts` modules) to render with OpenTUI, and makes `svelte` resolve to the implementation that runs components, which is what the `svelte-custom-renderer` resolve condition does:

   ```toml
   preload = ["opentui-svelte/preload"]

   [test]
   preload = ["opentui-svelte/preload"]
   ```

2. Write a component:

   ```svelte
   <!-- App.svelte -->
   <script>
   	import { onKeyPress, getRenderer } from 'opentui-svelte';

   	let { name } = $props();
   	const renderer = getRenderer();

   	onKeyPress((key) => {
   		if (key.name === 'escape') renderer.destroy();
   	});
   </script>

   <box border padding={1}>
   	<text>Hello, <b>{name}</b>!</text>
   </box>
   ```

3. Render it:

   ```js
   // index.js
   import { render } from 'opentui-svelte';
   import App from './App.svelte';

   await render(App, { props: { name: 'world' } });
   ```

4. Run it with `bun index.js`.

### Node

On Node (26.4 or later), register the module hooks instead of the Bun preload. They do the same thing: compile `.svelte`, `.svelte.js` and `.svelte.ts` files, and resolve imports with the `svelte-custom-renderer` condition.

OpenTUI calls its native core through `node:ffi`, which needs the `--experimental-ffi` flag (newer Node versions enable it by default, so the flag is harmless there). With the [permission model](https://nodejs.org/api/permissions.html), also pass `--allow-ffi`.

```bash
node --experimental-ffi --import opentui-svelte/register index.js
```

`register` throws an error explaining this if `node:ffi` isn't available.

For custom options, register the hooks yourself and pass that file to `--import` (`resolveOptions` merges in your [`svelte.config.js`](#svelteconfigjs), like `opentui-svelte/register` does):

```js
// register.js
import { resolveOptions } from 'opentui-svelte/compile';
import { register } from 'opentui-svelte/node-hooks';

register(await resolveOptions({ dev: true }));
```

`createSvelteHooks(options)` returns the hooks without registering them, for use with `module.registerHooks`. On Node, OpenTUI uses the experimental `node:ffi` module, so Node reports an experimental warning on startup. See [TypeScript](#typescript) for what TypeScript syntax works where.

### Bundling and compiling to an executable

Use the same plugin with [`Bun.build`](https://bun.com/docs/bundler):

```js
import svelte from 'opentui-svelte/bun-plugin';

await Bun.build({
	entrypoints: ['./index.js'],
	target: 'bun',
	outdir: './build',
	plugins: [svelte],
	compile: { target: 'bun-darwin-arm64', outfile: 'app', autoloadBunfig: false }
});
```

Bundle with `compile` (for a single target, like above): OpenTUI ships its native core in a package per platform, and only the one for your platform is installed, so a plain bundle (without `compile`) can't resolve the others. `autoloadBunfig: false` stops the executable from reading the `bunfig.toml` of the directory it's started in: the components are already compiled, and the `opentui-svelte/preload` it lists can't be found from inside the executable, so starting it from your project's directory would fail.

`createSveltePlugin({ renderer, dev, compilerOptions, configFile })` from `opentui-svelte/bun-plugin` creates a plugin with custom options. `dev` defaults to `NODE_ENV === 'development'`.

### `svelte.config.js`

The Bun plugin and the Node hooks compile components with the `compilerOptions` of the project's Svelte config, merged with the options passed to them (which take precedence). The config is found with [`@sveltejs/load-config`](https://www.npmjs.com/package/@sveltejs/load-config), like svelte-check and the Svelte language server do, so components are checked the way they're compiled: starting from the current directory and going up through its parents, the first directory with a config is used. In each directory, a `vite.config` (if Vite is installed) is tried first, and the options `vite-plugin-svelte` (or SvelteKit) resolves from it are used. Otherwise it's a `svelte.config.js` (or `.mjs`, `.cjs`, and `.ts` where the runtime can load TypeScript). Only `compilerOptions` are used: `preprocess` isn't run. The config is loaded once per process, so changes to it apply after a restart. For example, to use [`await` in components](https://svelte.dev/docs/svelte/await-expressions):

```js
// svelte.config.js
export default {
	compilerOptions: {
		experimental: {
			customRenderer: 'opentui-svelte/renderer',
			async: true
		}
	}
};
```

Pass `configFile: false` to ignore it, or a path: the path of a config file uses that file (a `svelte.config.*` file is used as it is, without looking at `vite.config`), and the path of a directory looks for the config from there instead of the current directory. With the Node hooks, `register(await resolveOptions(options))` does the same (`resolveOptions` is exported by `opentui-svelte/compile`).

### TypeScript

Preprocessors don't run, so TypeScript works without one, with some limits:

- **`<script lang="ts">`** in components is handled by the Svelte compiler, which only removes type annotations and declarations. Syntax that generates code, like `enum`, `namespace`, decorators and constructor parameter properties (`constructor(private name: string)`), is a compile error.
- **`.svelte.ts` modules** are transpiled by Bun with the Bun plugin, so any TypeScript works there. The Node hooks strip their types with `module.stripTypeScriptTypes`, which has the same limits as `<script lang="ts">`.
- **Plain `.ts` files** are run by the runtime itself: Bun supports all of TypeScript, and Node only strips types, with the same limits.

### Other tools

Any setup that compiles Svelte components works, as long as:

- components are compiled with `experimental: { customRenderer: 'opentui-svelte/renderer' }`, and `generate: 'client'`
- `svelte` is resolved with the `svelte-custom-renderer` condition (`bun --conditions=svelte-custom-renderer`, `node --conditions=svelte-custom-renderer`, or your bundler's resolve conditions)

`compileComponent`, `compileSvelteModule` and `getCustomRendererEntry` from `opentui-svelte/compile` are the building blocks the Bun plugin and the Node hooks use.

## Elements

Elements map to OpenTUI renderables. Every attribute is set on the renderable, so all of a renderable's options can be used as attributes (`<box flexDirection="row" padding={1} borderColor="#fff">`).

| Element       | Renderable              |
| ------------- | ----------------------- |
| `box`         | `BoxRenderable`         |
| `text`        | `TextRenderable`        |
| `scrollbox`   | `ScrollBoxRenderable`   |
| `ascii-font`  | `ASCIIFontRenderable`   |
| `input`       | `InputRenderable`       |
| `textarea`    | `TextareaRenderable`    |
| `select`      | `SelectRenderable`      |
| `tab-select`  | `TabSelectRenderable`   |
| `code`        | `CodeRenderable`        |
| `line-number` | `LineNumberRenderable`  |
| `diff`        | `DiffRenderable`        |
| `markdown`    | `MarkdownRenderable`    |
| `image`       | `ImageRenderable`       |
| `video`       | `VideoRenderable`       |

Svelte doesn't allow underscores in tag names, so the elements that are called `ascii_font`, `tab_select` and `line_number` in `@opentui/solid` and `@opentui/react` use kebab-case here.

Inside `<text>`, use these inline elements: `span`, `b`/`strong` (bold), `i`/`em` (italic), `u` (underline), `a` (link, with `href`) and `br`. They accept `fg`, `bg`, `attributes`, and the `bold`, `italic`, `underline`, `dim`, `blink`, `inverse`, `hidden` and `strikethrough` boolean attributes.

Text placed directly inside a layout element is wrapped in a `<text>` for you, so `<box>Count: {count}</box>` works. Whitespace between elements is ignored.

Whitespace in text works like in HTML: runs of spaces, tabs and newlines are collapsed to a single space, so the way you format your markup doesn't end up in the terminal. Use `<br>` to break lines, or `<text whiteSpace="pre">` to keep newlines and spaces as they are (like CSS `white-space: pre`), for example to print a multiline string: `<text whiteSpace="pre">{log}</text>`. Note that the Svelte compiler already trims the whitespace of static markup around elements, so to keep that too, also set [`preserveWhitespace`](https://svelte.dev/docs/svelte/svelte-options) on the component.

### Attributes

- **Boolean attributes**: `<box border>` is the same as `<box border={true}>`.
- **`style`** isn't supported, and neither are `style:` directives: set props as attributes (`flexDirection="row" gap={1}`), which are type-checked. To pass a group of props around, spread an object: `<box {...layout}>`.
- **`class`** is ignored, as are the styles in `<style>` blocks.
- **`focused`** focuses or blurs the renderable.
- **`content`** on `<text>` takes precedence over its children, and accepts the styled text that OpenTUI's `t` template creates (``content={t`${bold('Hello')} world`}``, with `t` and `bold` from `opentui-svelte/core`). When it's removed, the text shows its children again.
- **`buffered`** and **`enableLayout`** are only read when the renderable is created, so changing them afterwards is ignored (with a warning). Use `{#key}` to recreate the element.

### Events

Event attributes set the renderable's callback, or listen to the event it emits. Both casings work: `onMouseDown` and `onmousedown` are the same. `onfocused`, `onblurred`, `onresized` and `ondestroyed` listen to the renderable's own events.

```svelte
<input onInput={(value) => (text = value)} onSubmit={(value) => send(value)} />
<select {options} onChange={(index, option) => (selected = option)} />
<box onMouseDown={(event) => console.log(event.x, event.y)} />
<textarea onContentChange={() => {}} onKeyDown={(key) => {}} />
```

`onChange`, `onInput`, `onSubmit` and `onSelect` map to the events of `input`, `select` and `tab-select` (like in `@opentui/solid` and `@opentui/react`). Other callbacks, such as `onMouseDown`, `onMouseUp`, `onMouseMove`, `onMouseScroll`, `onKeyDown`, `onPaste`, `onSizeChange`, `onContentChange` and `onCursorChange`, set the renderable's callback property. Any other `on*` attribute listens to the renderable's event with that name, starting with a lowercase letter (OpenTUI's events are lowercase): on a custom renderable, `onChange` and `onchange` both listen to its `change` event.

### Accessing the renderable

`bind:this` can't be used on elements with custom renderers. Use an [attachment](https://svelte.dev/docs/svelte/@attach) instead: it receives the element, whose `renderable` property is the OpenTUI renderable.

```svelte
<input {@attach (element) => element.renderable.focus()} />
```

### Type checking and autocompletion

Elements and their attributes are typed for `svelte-check` and the Svelte language server (autocompletion, hover docs, errors), using the option types of the OpenTUI renderables. The types load when any file in your project imports `opentui-svelte`. To load them explicitly, add this to a `.d.ts` file in your project:

```ts
/// <reference types="opentui-svelte/elements" />
```

Also add a [`svelte.config.js`](#svelteconfigjs) that sets `experimental.customRenderer` to `'opentui-svelte/renderer'`, so that svelte-check checks your components the way the plugin compiles them (without it, it reports DOM-only warnings, and errors on components that use `<svelte:options customRenderer>`).

Some details:

- `box`, `scrollbox`, `ascii-font`, `tab-select`, `line-number`, `diff` and `markdown` are fully typed. Elements that share their name with an HTML or SVG element (`text`, `input`, `select`, `textarea`, `code`, `span`, `b`, `a`...) can't be redefined, so OpenTUI's attributes are added to the HTML types instead. The few attributes that both define (like `width` on `<input>`) keep their HTML type. Use camelCase event attributes (`onChange`) on those elements: lowercase ones (`onchange`) are typed as DOM events there.
- Write attribute names in camelCase, like OpenTUI's props (`borderStyle`), or all in lowercase (`borderstyle`). svelte-check lowercases the attribute names of elements without a dash in their name, so the types include lowercase aliases. The attributes of inline elements (`fg`, `bg`, `bold`, `href`...) are lowercase.
- In attachments, `element.renderable` is typed with the element's renderable (`InputRenderable` for `<input>`...).
- For custom renderables registered with `extend`, use `ExtendedAttributes`:

  ```ts
  import type { ExtendedAttributes } from 'opentui-svelte/elements';

  declare module 'svelte/elements' {
  	interface SvelteHTMLElements {
  		'console-button': ExtendedAttributes<typeof ConsoleButtonRenderable>;
  	}
  }
  ```

### Custom renderables

Register your own renderables with `extend`. They are constructed with `(ctx, { id, buffered?, enableLayout? })`, then each attribute is set on the instance, so other options that are only read in the constructor have to be handled by a setter.

```js
import { extend } from 'opentui-svelte';

extend({ 'console-button': ConsoleButtonRenderable });
```

```svelte
<console-button label="Click me" />
```

## API

### `render(Component, options?)`

Renders a component with a `CliRenderer`, and resolves once it's mounted (and its effects have run).

- `props`: the component's props
- `renderer`: a `CliRenderer`, or the config to create one with (`createCliRenderer(config)`)
- `context`: a `Map` of context, like `mount`'s
- `target`: a renderable to render into (defaults to `renderer.root`)

Returns `{ renderer, component, unmount }`, where `component` holds the component's exports. Destroying the renderer unmounts the component.

### `testRender(Component, options?)`

Like `render`, but with a test renderer from `@opentui/core/testing`. Takes the same options as `createTestRenderer` (like `width` and `height`), plus `props` and `context`, and returns what `createTestRenderer` returns (`renderOnce`, `captureCharFrame`, `mockInput`, `mockMouse`, `resize`...) plus `component` and `unmount`.

```js
import { test, expect } from 'bun:test';
import { flushSync } from 'svelte';
import { testRender } from 'opentui-svelte';
import Counter from './Counter.svelte';

test('counter', async () => {
	const { renderOnce, captureCharFrame, mockMouse } = await testRender(Counter, { width: 40, height: 10 });

	await mockMouse.click(1, 1);
	flushSync();
	await renderOnce();

	expect(captureCharFrame()).toContain('Clicked 1 times');
});
```

### Renderer, events and reactive values

Like `getContext` and `onMount`, these must be called during component initialisation. Listeners are removed when the component is destroyed.

- `getRenderer()`: the `CliRenderer` the component is rendered with
- `onKeyPress(callback)`: key presses, including repeats (`key.repeated`)
- `onKeyRelease(callback)`: key releases, in terminals that report them
- `onPaste(callback)`
- `onResize(callback)`, `onFocus(callback)`, `onBlur(callback)`
- `onSelection(callback)`: the text selection changed
- `onAnimationTick(fps, callback, options?)`: `fps` can be a function, which makes it reactive (return `undefined` to pause)
- `createTimeline(options?)`: a `Timeline` that's registered with the renderer's animation engine while the component is mounted

Like `@opentui/solid`'s, `render()` and `testRender()` attach OpenTUI's global animation engine (which drives timelines created with `createTimeline` from `@opentui/core`) to their renderer. With several renderers in one process, it follows the last one rendered. The `createTimeline` above uses the renderer's own engine instead, so it isn't affected.

`terminal`, from `opentui-svelte/terminal` (also exported from `opentui-svelte`), has reactive `width` and `height` properties. It's one instance shared by the whole app, like `innerWidth` from `svelte/reactivity/window`. Import it wherever you need it: in components, `.svelte.js` modules or event handlers. It only listens to resizes while it's read in an effect or the template, and there's never more than one listener. It assumes a single renderer per process and follows the one of the last `render()` or `testRender()` call (like the global animation engine). Once that renderer is destroyed, it falls back to the size of `process.stdout`.

```svelte
<script>
	import { onKeyPress, getRenderer } from 'opentui-svelte';
	import { terminal } from 'opentui-svelte/terminal';

	const renderer = getRenderer();

	onKeyPress((key) => {
		if (key.name === 'q') renderer.destroy();
	});
</script>

<text>{terminal.width}×{terminal.height}</text>
```

If several renderers are alive at the same time, `new TerminalDimensions(renderer)` gives you the dimensions of one specific renderer. Without an argument, it uses the component's renderer, so you have to create it during component initialisation.

### `<Portal>`

Renders its children into another renderable, by default the renderer's root. Useful for overlays and dialogs.

```svelte
<script>
	import { Portal } from 'opentui-svelte';
</script>

<Portal>
	<box position="absolute" top={2} left={4} border>
		<text>Overlay</text>
	</box>
</Portal>
```

## Unsupported

These are compile errors for any custom renderer: `bind:` on elements, transitions and animations, `{@html}`, `<svelte:window>`, `<svelte:document>`, `<svelte:body>` and `<svelte:head>`. For keyboard input use `onKeyPress`, and read values through events like `onInput`.

## Examples

- [`examples/basic`](https://github.com/paoloricciuti/opentui-svelte/tree/main/examples/basic): tabs, inputs, lists, timers and styled text
- [`examples/github`](https://github.com/paoloricciuti/opentui-svelte/tree/main/examples/github): a GitHub repository explorer. Type `owner/repo` (or a GitHub URL), browse the file tree and read files with syntax highlighting, and READMEs rendered as markdown, or switch to the issues and pull requests tabs to read the open ones with their comments. It works with the keyboard and the mouse (click, hover and wheel). It uses [`await` in components](https://svelte.dev/docs/svelte/await-expressions) and `<svelte:boundary>` for loading and error states, a `.svelte.js` class with `SvelteSet` for the expandable file tree, context, `<Portal>` and attachments. Set `GITHUB_TOKEN` to raise GitHub's rate limit (60 requests an hour without it: opening a repository takes 4, each of the issues and pull requests tabs 1 more, and reading an issue or a pull request with comments 1 more)
- [`examples/quine`](https://github.com/paoloricciuti/opentui-svelte/tree/main/examples/quine): a single component with small numbered demos on the left (styled text and `<ascii-font>`, `$state`/`$derived`/`$effect` with mouse events, `<input>` with `{#each}`, `await` with `<svelte:boundary>` and `$effect.pending()`, and `<select>`), and its own source on the right, read with [`await` in its markup](https://svelte.dev/docs/svelte/await-expressions) and shown in a scrollable `<code>` with line numbers, so each demo can be matched with the code that renders it. Tab moves the focus between the input, the select and the source

From a clone of the repository, after `pnpm install`:

```bash
pnpm example
pnpm example:github sveltejs/svelte
pnpm example:quine
# or, with Node 26.4+
pnpm example:node
```

## How it works

Svelte manipulates a lightweight tree of its own nodes (fragments, elements, text and comments). It's mirrored into OpenTUI lazily: since OpenTUI renderables need the render context of their renderer when they're constructed, the renderables of a subtree are only created once it's inserted into the tree of a running renderer. Until then, attributes and listeners are recorded. Comments (which Svelte uses as block markers) and whitespace never become renderables. Removed renderables are destroyed once Svelte is done with the current update, unless they were inserted again.
