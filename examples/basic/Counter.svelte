<script>
	let count = $state(0);
	let running = $state(true);

	$effect(() => {
		if (!running) return;
		const interval = setInterval(() => count++, 100);
		return () => clearInterval(interval);
	});

	const bar = $derived('█'.repeat(count % 40).padEnd(40, '░'));
</script>

<box flexDirection="column" gap={1}>
	<ascii-font text={String(count)} font="tiny" color="#ff3e00" />
	<text fg="#7aa2f7">{bar}</text>
	<box
		border
		borderStyle="rounded"
		width={20}
		paddingLeft={1}
		backgroundColor={running ? '#1a1b26' : '#3b4261'}
		onMouseDown={() => (running = !running)}
	>
		<text>{running ? 'Pause' : 'Resume'} (click)</text>
	</box>
</box>
