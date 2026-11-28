<script>
	let { value = '' } = $props();
</script>

<box flexDirection="column">
	<text>before</text>
	{value}
	<text>after</text>
</box>
