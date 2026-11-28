<script>
	let { ondown } = $props();
	let clicks = $state(0);
</script>

<box
	width={10}
	height={3}
	onMouseDown={(event) => {
		clicks++;
		ondown?.(event);
	}}
>
	<text>clicks {clicks}</text>
</box>
