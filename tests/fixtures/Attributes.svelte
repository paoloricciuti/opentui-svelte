<script>
	let { attrs = {}, gap = 0, width = 10 } = $props();
</script>

<box id="outer" flexDirection="row" paddingLeft={2} {gap} {width} {...attrs}>
	<text>a</text>
	<text>b</text>
</box>
