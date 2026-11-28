<script>
	import { onDestroy, onMount } from 'svelte';
	import { getRenderer } from 'opentui-svelte';

	/** @type {{ ondestroy: () => void }} */
	let { ondestroy } = $props();
	const renderer = getRenderer();

	onMount(() => renderer.destroy());
	onDestroy(() => ondestroy());
</script>

<text>bye</text>
