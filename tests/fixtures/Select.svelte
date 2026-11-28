<script>
	let { onchange } = $props();
	const options = [
		{ name: 'One', description: 'first' },
		{ name: 'Two', description: 'second' },
		{ name: 'Three', description: 'third' }
	];
</script>

<select focused width={20} height={6} {options} onChange={(index, option) => onchange?.(index, option)} />
