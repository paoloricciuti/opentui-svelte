<script>
	import Child from './Child.svelte';
	let { which = 'box' } = $props();
</script>

{#snippet row(/** @type {string} */ label)}
	<text>row {label}</text>
{/snippet}

<box flexDirection="column">
	<Child label="one">
		{@render row('a')}
	</Child>
	<svelte:element this={which}>
		<text>dynamic element</text>
	</svelte:element>
	{#key which}
		<text>keyed {which}</text>
	{/key}
</box>
