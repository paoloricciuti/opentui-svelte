<script>
	let { oninput, onsubmit } = $props();
	let value = $state('');
</script>

<box flexDirection="column">
	<input
		focused
		width={20}
		onInput={(v) => {
			value = v;
			oninput?.(v);
		}}
		onsubmit={(v) => onsubmit?.(v)}
	/>
	<text>Value: {value}</text>
</box>
