<script>
	import { theme } from './theme.js';

	/**
	 * @typedef {'help' | 'repository' | 'switch' | 'quit'} Action
	 * @typedef {[key: string, label: string, action?: Action]} Hint
	 */

	/**
	 * @type {{
	 * 	focus: 'input' | 'list' | 'detail';
	 * 	tab: import('./tabs.svelte.js').Tab;
	 * 	loaded: boolean;
	 * 	onaction: (action: Action) => void;
	 * }}
	 */
	let { focus, tab, loaded, onaction } = $props();

	/** @type {Hint[]} */
	const common = [
		['1-3', 'tabs'],
		['/', 'repository', 'repository'],
		['?', 'help', 'help'],
		['q', 'quit', 'quit']
	];

	/** @type {Hint[]} */
	const hints = $derived.by(() => {
		if (focus === 'input') {
			return [['enter', 'open repository'], ...(loaded ? /** @type {Hint[]} */ ([['esc', 'back']]) : []), ['ctrl+c', 'quit', 'quit']];
		}

		if (tab === 'code') {
			return focus === 'list'
				? [['↑↓', 'move'], ['enter', 'open'], ['←→', 'collapse/expand'], ['tab', 'viewer', 'switch'], ...common]
				: [['↑↓', 'scroll'], ['pgup/pgdn', 'page'], ['esc', 'README'], ['tab', 'files', 'switch'], ...common];
		}

		return focus === 'list'
			? [['↑↓', 'move'], ['enter', 'read'], ['tab', 'details', 'switch'], ...common]
			: [['↑↓', 'scroll'], ['pgup/pgdn', 'page'], ['esc', 'list'], ['tab', 'list', 'switch'], ...common];
	});

	/** @type {string | null} */
	let hovered = $state(null);
</script>

<box flexDirection="row" gap={2} paddingLeft={1} flexShrink={0}>
	{#each hints as [key, label, action] (key)}
		<!-- hints with an action can be clicked -->
		<box
			onMouseDown={() => action && onaction(action)}
			onMouseOver={() => (hovered = key)}
			onMouseOut={() => {
				if (hovered === key) hovered = null;
			}}
		>
			<text fg={action && hovered === key ? theme.text : theme.muted}>
				<b fg={action ? theme.focus : theme.text}>{key}</b>
				{#if action && hovered === key}<u>{label}</u>{:else}{label}{/if}
			</text>
		</box>
	{/each}
</box>
