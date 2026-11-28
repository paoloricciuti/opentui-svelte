<script>
	let { pre = false, value = 'a\nb' } = $props();
</script>

<box flexDirection="column">
	<!-- the indentation and newline of the markup must not be printed -->
	<text>
		hello
		world <b>x</b>
	</text>
	<text whiteSpace={pre ? 'pre' : 'normal'}>{value}</text>
</box>
