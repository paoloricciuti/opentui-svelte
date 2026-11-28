<script>
	let { name = 'world' } = $props();
	let count = $state(0);
	let show = $state(true);

	export function increment() {
		count++;
	}

	export function toggle() {
		show = !show;
	}
</script>

<box border padding={1} flexDirection="column">
	<text fg="#00ff00">Hello {name}! Count: <b>{count}</b></text>
	{#if show}
		<text>Visible</text>
	{:else}
		<text>Hidden</text>
	{/if}
	<text>end</text>
</box>
