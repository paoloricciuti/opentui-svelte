<script>
	let { label, children } = $props();
</script>

<box border title={label}>
	{@render children?.()}
</box>
