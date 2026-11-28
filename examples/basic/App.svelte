<script>
	import {
		onKeyPress,
		getRenderer,
		TerminalDimensions,
	} from 'opentui-svelte';
	import Todos from './Todos.svelte';
	import Counter from './Counter.svelte';
	import Palette from './Palette.svelte';

	let { title } = $props();

	const renderer = getRenderer();
	const terminal = new TerminalDimensions();

	const tabs = [
		{ name: 'Todos', description: 'Inputs and lists' },
		{ name: 'Counter', description: 'State and timers' },
		{ name: 'Palette', description: 'Select and styled text' },
	];
	const TAB_WIDTH = 14;

	let tab = $state(0);
	let tabs_focused = $state(false);

	onKeyPress((key) => {
		if (key.name === 'escape') renderer.destroy();
		if (key.name === 'tab') tabs_focused = !tabs_focused;
	});

	/**
	 * `tab-select` only handles the keyboard, so select the clicked tab ourselves
	 * @param {import('opentui-svelte/core').MouseEvent} event
	 */
	function select_clicked_tab(event) {
		const tab_select = /** @type {import('opentui-svelte/core').TabSelectRenderable} */ (event.target);
		tab_select.setSelectedIndex(Math.floor((event.x - tab_select.x) / TAB_WIDTH));
	}
</script>

<box
	flexDirection="column"
	padding={1}
	gap={1}
	width="100%"
	height="100%"
>
	<box
		border
		borderStyle="rounded"
		borderColor="#7aa2f7"
		paddingLeft={1}
		paddingRight={1}
		flexShrink={0}
		title=" {title} "
	>
		<text>
			<b fg="#ff3e00">Svelte</b> rendering to the terminal with
			<i>OpenTUI</i>
			<span fg="#565f89">
				· {terminal.width}×{terminal.height} · click a tab, or press tab and use ←/→ ·
				esc to quit</span
			>
		</text>
	</box>

	<tab-select
		options={tabs}
		tabWidth={TAB_WIDTH}
		flexShrink={0}
		focused={tabs_focused}
		onChange={(index) => (tab = index)}
		onMouseDown={select_clicked_tab}
		onfocused={() => (tabs_focused = true)}
		onblurred={() => (tabs_focused = false)}
	></tab-select>

	<box
		flexGrow={1}
		border
		borderStyle="single"
		borderColor="#3b4261"
		padding={1}
	>
		{#if tab === 0}
			<Todos focused={!tabs_focused} />
		{:else if tab === 1}
			<Counter />
		{:else}
			<Palette focused={!tabs_focused} />
		{/if}
	</box>
</box>
