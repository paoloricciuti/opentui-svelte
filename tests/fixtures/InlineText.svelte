<script>
	let { flag = true, word = 'dynamic' } = $props();
</script>

<text>a <b>bold</b> <i>it</i> <u>under</u> <span fg="red">{word}</span> {#if flag}yes{:else}no{/if}<br />line two <a href="https://svelte.dev">link</a></text>
