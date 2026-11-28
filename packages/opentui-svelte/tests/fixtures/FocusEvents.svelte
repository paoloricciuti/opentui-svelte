<script>
	let { events } = $props();
</script>

<box>
	<input width={10} onfocused={() => events.push('focused')} onblurred={() => events.push('blurred')} />
</box>
