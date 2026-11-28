<script>
	import { onDestroy, onMount } from 'svelte';

	/** @type {{ ondestroy?: () => void }} */
	let { ondestroy } = $props();

	onDestroy(() => ondestroy?.());
	onMount(() => {
		throw new Error('boom');
	});
</script>

<box><text>never</text></box>
