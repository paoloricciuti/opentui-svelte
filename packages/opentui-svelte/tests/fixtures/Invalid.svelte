<script>
	let { kind = 'span' } = $props();
</script>

<box>
	{#if kind === 'span'}
		<b>bold outside of text</b>
	{:else if kind === 'unknown'}
		<nope />
	{:else}
		<text><box /></text>
	{/if}
</box>
