<script>
	import { readFile } from 'node:fs/promises';
	import { basename } from 'node:path';
	import { fileURLToPath } from 'node:url';
	import { getRenderer, onKeyPress, TerminalDimensions } from 'opentui-svelte';
	import { RGBA, SyntaxStyle } from 'opentui-svelte/core';

	const renderer = getRenderer();
	const terminal = new TerminalDimensions();

	// this component's own file, shown on the right
	const path = fileURLToPath(import.meta.url);

	// OpenTUI doesn't ship a Svelte grammar, so `<code>` shows the source with the default style
	const syntax_style = SyntaxStyle.fromStyles(
		{ default: { fg: RGBA.fromHex('#c0caf5') } },
		renderer.nativeScene
	);

	const muted = '#565f89';

	// tab moves the focus between the input, the select and the source
	const focusables = /** @type {const} */ (['input', 'select', 'source']);
	let focus = $state(/** @type {(typeof focusables)[number]} */ ('input'));

	onKeyPress((key) => {
		if (key.name === 'escape') renderer.destroy();
		if (key.name === 'tab') {
			key.preventDefault();
			focus = focusables[(focusables.indexOf(focus) + 1) % focusables.length];
		}
	});

	// 2 · $state, $derived and $effect
	let ticks = $state(0);
	let running = $state(true);
	const bar = $derived('█'.repeat(ticks % 30).padEnd(30, '░'));

	$effect(() => {
		if (!running) return;
		const interval = setInterval(() => ticks++, 100);
		return () => clearInterval(interval);
	});

	// 3 · <input> and {#each}
	let draft = $state('');
	let items = $state([
		{ id: 1, text: 'Svelte components' },
		{ id: 2, text: 'rendered by OpenTUI' }
	]);
	let next_id = 3;

	function add() {
		if (draft.trim() === '') return;
		items.push({ id: next_id++, text: draft.trim() });
		draft = '';
	}

	// 4 · await
	/**
	 * @template T
	 * @param {T} value
	 * @param {number} ms
	 * @returns {Promise<T>}
	 */
	function later(value, ms) {
		return new Promise((resolve) => setTimeout(() => resolve(value), ms));
	}

	// 5 · <select>
	const colors = [
		{ name: 'Svelte orange', description: '', value: '#ff3e00' },
		{ name: 'Blue', description: '', value: '#7aa2f7' },
		{ name: 'Green', description: '', value: '#9ece6a' },
		{ name: 'Purple', description: '', value: '#bb9af7' }
	];
	let accent = $state(colors[0].value);
</script>

<box flexDirection="row" width="100%" height="100%" gap={1}>
	<box flexDirection="column" width={46} flexShrink={0}>
		<!-- 1 · Styled text, and ascii-font -->
		<ascii-font text="svelte" font="tiny" color={accent} />
		<text fg={muted}>{terminal.width}×{terminal.height} · tab: focus · esc: quit</text>
		<box border borderStyle="rounded" borderColor={muted} title=" 1 · Styled text " paddingLeft={1}>
			<text>
				<b>bold</b> <i>italic</i> <u>underline</u> <span fg={accent}>color</span>
				<span bg={accent} fg="#000000"> background </span>
			</text>
		</box>

		<!-- 2 · $state, $derived and $effect, and mouse events -->
		<box
			border
			borderStyle="rounded"
			borderColor={muted}
			title=" 2 · $state + $effect "
			bottomTitle=" click to {running ? 'pause' : 'resume'} "
			paddingLeft={1}
			onMouseDown={() => (running = !running)}
		>
			<text>{(ticks / 10).toFixed(1)}s <span fg={accent}>{bar}</span></text>
		</box>

		<!-- 3 · <input> and {#each}. `draft` also feeds the await in 4, and Svelte holds an update until its
		awaits settle: $state.eager reads the latest `draft` right away, so the input never gets an old value -->
		<box
			border
			borderStyle="rounded"
			borderColor={focus === 'input' ? accent : muted}
			title=" 3 · <input> + {'{#each}'} "
			bottomTitle=" {items.length} {items.length === 1 ? 'item' : 'items'} · click to remove "
			paddingLeft={1}
			paddingRight={1}
		>
			<input
				focused={focus === 'input'}
				placeholder="Type, then press enter"
				value={$state.eager(draft)}
				onInput={(value) => (draft = value)}
				onSubmit={add}
				onMouseDown={() => (focus = 'input')}
			/>
			{#each items as item, index (item.id)}
				<text onMouseDown={() => items.splice(index, 1)}><span fg={accent}>•</span> {item.text}</text>
			{/each}
		</box>

		<!-- 4 · await, with a boundary for the first load -->
		<box border borderStyle="rounded" borderColor={muted} title=" 4 · await " paddingLeft={1}>
			<svelte:boundary>
				<text>
					{await later(draft.toUpperCase() || 'type something above', 400)}
					{#if $effect.pending()}
						<span fg={muted}> …</span>
					{/if}
				</text>

				{#snippet pending()}
					<text fg={muted}>Loading…</text>
				{/snippet}
			</svelte:boundary>
		</box>

		<!-- 5 · <select> -->
		<box
			border
			borderStyle="rounded"
			borderColor={focus === 'select' ? accent : muted}
			title=" 5 · <select> "
			bottomTitle=" ↑/↓ to pick the accent "
		>
			<select
				focused={focus === 'select'}
				height={4}
				showDescription={false}
				options={colors}
				onChange={(index) => (accent = colors[index].value)}
				onMouseDown={() => (focus = 'select')}
			/>
		</box>
	</box>

	<!-- 6 · <scrollbox>, <line-number> and <code>, showing this file -->
	<box
		border
		borderStyle="rounded"
		borderColor={focus === 'source' ? accent : muted}
		title=" {basename(path)} "
		bottomTitle=" ↑/↓ to scroll "
		flexGrow={1}
		onMouseDown={() => (focus = 'source')}
	>
		<svelte:boundary>
			<scrollbox focused={focus === 'source'} flexGrow={1} paddingLeft={1} paddingRight={1}>
				<line-number fg={muted} minWidth={4} paddingRight={1}>
					<code content={await readFile(path, 'utf-8')} filetype="svelte" syntaxStyle={syntax_style} />
				</line-number>
			</scrollbox>

			{#snippet pending()}
				<text fg={muted} paddingLeft={1}>Reading {basename(path)}…</text>
			{/snippet}

			{#snippet failed(error)}
				<text fg="#f7768e" paddingLeft={1}>{/** @type {Error} */ (error).message}</text>
			{/snippet}
		</svelte:boundary>
	</box>
</box>
