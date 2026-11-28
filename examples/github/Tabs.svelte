<script>
	import { tabs } from './tabs.svelte.js';
	import { theme } from './theme.js';

	/** @type {{ tab: import('./tabs.svelte.js').Tab; onselect: (tab: import('./tabs.svelte.js').Tab) => void }} */
	let { tab, onselect } = $props();

	/** @type {import('./tabs.svelte.js').Tab | null} */
	let hovered = $state(null);
</script>

<box flexDirection="row" flexShrink={0} gap={1}>
	{#each tabs as { id, label }, index (id)}
		{@const active = id === tab}
		<box
			paddingLeft={1}
			paddingRight={1}
			backgroundColor={active ? theme.panel : 'transparent'}
			onMouseDown={() => onselect(id)}
			onMouseOver={() => (hovered = id)}
			onMouseOut={() => {
				if (hovered === id) hovered = null;
			}}
		>
			<text fg={active ? theme.accent : hovered === id ? theme.text : theme.muted}>
				<span fg={theme.focus}>{index + 1}</span>
				{#if active}<b>{label}</b>{:else if hovered === id}<u>{label}</u>{:else}{label}{/if}
			</text>
		</box>
	{/each}
</box>
