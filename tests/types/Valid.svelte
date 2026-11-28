<script lang="ts">
	import { getRenderer } from 'opentui-svelte';

	const renderer = getRenderer();
	let value = $state('');
	let index = $state(0);
	const options = [{ name: 'One', description: 'first' }];
</script>

<box
	border
	borderStyle="rounded"
	flexDirection="row"
	padding={1}
	width="50%"
	gap={1}
	onMouseDown={(event) => console.log(event.x, event.y)}
	onmousedown={(event) => console.log(event.button)}
	{@attach (element) => element.renderable.requestRender()}
>
	<text fg="#ff0000" content="hi" wrapMode="word" selectable>
		plain <b>bold</b> <span fg="red" bg="#000" bold>span</span> <a href="https://svelte.dev">link</a><br />
	</text>
	<input
		focused
		placeholder="type"
		width={20}
		{value}
		maxLength={10}
		onInput={(v) => (value = v.toUpperCase())}
		onSubmit={(v) => console.log(v.length)}
		{@attach (element) => element.renderable.focus()}
	/>
	<select {options} onChange={(i, option) => (index = i + (option?.name.length ?? 0))} showDescription />
	<tab-select options={[{ name: 'a', description: 'b' }]} tabWidth={10} onSelect={(i) => (index = i)} />
	<scrollbox stickyScroll stickyStart="bottom" flexGrow={1}>
		<ascii-font text="hi" font="tiny" />
	</scrollbox>
	<textarea initialValue="x" onSubmit={() => renderer.destroy()} />
	<code content="const x = 1" filetype="typescript" />
	<markdown content="# title" />
</box>
