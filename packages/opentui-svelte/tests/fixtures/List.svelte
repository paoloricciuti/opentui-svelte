<script>
	let { items = [] } = $props();
</script>

<box flexDirection="column">
	<text>start</text>
	{#each items as item (item.id)}
		<text>{item.label}</text>
	{/each}
	<text>end</text>
</box>
