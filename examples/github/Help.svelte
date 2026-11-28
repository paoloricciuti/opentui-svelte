<script>
	import { TerminalDimensions } from 'opentui-svelte';
	import { theme } from './theme.js';

	/** @type {{ onclose: () => void }} */
	let { onclose } = $props();

	const terminal = new TerminalDimensions();

	const sections = [
		{
			title: 'Anywhere',
			keys: [
				['/', 'type another repository'],
				['1 2 3', 'code · issues · pull requests'],
				['tab', 'switch between list and details'],
				['?', 'toggle this help'],
				['q · ctrl+c', 'quit']
			]
		},
		{
			title: 'Files',
			keys: [
				['↑ ↓ · j k', 'move'],
				['enter · space', 'open file, expand or collapse'],
				['→ · ←', 'expand · collapse or go to parent']
			]
		},
		{
			title: 'Viewer',
			keys: [
				['↑ ↓ · pgup pgdn', 'scroll'],
				['esc', 'back to the README']
			]
		},
		{
			title: 'Issues · pull requests',
			keys: [
				['↑ ↓ · j k', 'move · scroll'],
				['enter · space', 'read with its comments'],
				['esc', 'back to the list']
			]
		},
		{
			title: 'Mouse',
			keys: [
				['click', 'open items and tabs, focus panes'],
				['wheel', 'scroll lists and details'],
				['click a hint', 'run it (in the status bar)']
			]
		}
	];

	const width = 60;
	// borders and padding, then a title and the keys of each section, with a line between sections
	const height = 4 + sections.reduce((lines, section) => lines + 1 + section.keys.length, 0) + sections.length - 1;
</script>

<box
	position="absolute"
	left={Math.max(0, Math.floor((terminal.width - width) / 2))}
	top={Math.max(0, Math.floor((terminal.height - height) / 2))}
	{width}
	{height}
	zIndex={10}
	border
	borderStyle="double"
	borderColor={theme.focus}
	backgroundColor={theme.panel}
	title=" Keyboard shortcuts "
	bottomTitle=" ? · esc · click to close "
	padding={1}
	onMouseDown={onclose}
	flexDirection="column"
	gap={1}
>
	{#each sections as section (section.title)}
		<box flexDirection="column">
			<text fg={theme.accent}><b>{section.title}</b></text>
			{#each section.keys as [key, label] (key)}
				<box flexDirection="row">
					<text fg={theme.focus} width={18} flexShrink={0}>{key}</text>
					<text fg={theme.text}>{label}</text>
				</box>
			{/each}
		</box>
	{/each}
</box>
