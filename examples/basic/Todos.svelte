<script>
	let { focused = true } = $props();
	let todos = $state([
		{ id: 1, text: 'Write a custom renderer', done: true },
		{ id: 2, text: 'Render Svelte in the terminal', done: true },
		{ id: 3, text: 'Ship it', done: false }
	]);
	let next_id = 4;
	let draft = $state('');

	const remaining = $derived(todos.filter((todo) => !todo.done).length);

	function add() {
		if (draft.trim() === '') return;
		todos.push({ id: next_id++, text: draft.trim(), done: false });
		draft = '';
	}
</script>

<box flexDirection="column" gap={1} width="100%">
	<text>
		<b>{remaining}</b> of {todos.length} left <span fg="#565f89">(click a todo to toggle it)</span>
	</text>

	<box border title=" New todo " height={3}>
		<input
			{focused}
			placeholder="What needs to be done? (enter to add)"
			value={draft}
			onInput={(value) => (draft = value)}
			onSubmit={add}
		/>
	</box>

	<scrollbox flexGrow={1}>
		{#each todos as todo (todo.id)}
			<box flexDirection="row" gap={1} onMouseDown={() => (todo.done = !todo.done)}>
				<text fg={todo.done ? '#9ece6a' : '#e0af68'}>{todo.done ? '✔' : '○'}</text>
				<text fg={todo.done ? '#565f89' : '#c0caf5'}>{todo.text}</text>
			</box>
		{/each}
	</scrollbox>
</box>
