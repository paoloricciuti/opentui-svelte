<script>
	let { onrenderable } = $props();
</script>

<box>
	<input width={10} {@attach (element) => onrenderable(element.renderable)} />
</box>
