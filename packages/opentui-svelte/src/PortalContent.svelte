<svelte:options customRenderer="./renderer.js" />

<script>
	/** @type {{ children?: import('svelte').Snippet }} */
	let { children } = $props();
</script>

{@render children?.()}
