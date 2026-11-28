<script>
	import { onKeyPress, TerminalDimensions, getRenderer } from 'opentui-svelte';

	/** @type {string[]} */
	let keys = $state([]);
	const terminal = new TerminalDimensions();
	const renderer = getRenderer();
	export { renderer };

	onKeyPress((key) => {
		keys.push(key.name);
	});
</script>

<text>keys: {keys.join(',')} size: {terminal.width}x{terminal.height}</text>
