<script>
	let { focused = true } = $props();
	const colors = [
		{ name: 'Svelte orange', description: '#ff3e00', value: '#ff3e00' },
		{ name: 'Blue', description: '#7aa2f7', value: '#7aa2f7' },
		{ name: 'Green', description: '#9ece6a', value: '#9ece6a' },
		{ name: 'Purple', description: '#bb9af7', value: '#bb9af7' }
	];
	let selected = $state(colors[0]);
</script>

<box flexDirection="row" gap={2} width="100%">
	<select
		{focused}
		width={30}
		height={10}
		options={colors}
		onChange={(index) => (selected = colors[index])}
	/>
	<box border borderColor={selected.value} padding={1} flexGrow={1}>
		<text fg={selected.value}>
			<b>{selected.name}</b><br />
			<u>underlined</u> <i>italic</i> <span bg={selected.value} fg="#000000"> background </span>
		</text>
	</box>
</box>
