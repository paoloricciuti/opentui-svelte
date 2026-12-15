<script>
	import { getRenderer, TerminalDimensions } from "opentui-svelte";

	export const baseline = getRenderer().listenerCount("resize");
	const terminals = Array.from({ length: 15 }, () => new TerminalDimensions());
	let count = $state(0);

	/** @param {number} n */
	export function show(n) {
		count = n;
	}
</script>

<box flexDirection="column">
	{#each terminals.slice(0, count) as terminal (terminal)}
		<text>{terminal.width}x{terminal.height}</text>
	{/each}
</box>
