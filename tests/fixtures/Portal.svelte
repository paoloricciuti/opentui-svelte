<script>
	import { Portal } from 'opentui-svelte';
	let { show = true, label = 'overlay' } = $props();
</script>

<box>
	<text>main</text>
	{#if show}
		<Portal>
			<box position="absolute" top={3} left={0}>
				<text>{label}</text>
			</box>
		</Portal>
	{/if}
</box>
