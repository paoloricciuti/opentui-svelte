<script>
	import { theme } from './theme.js';

	/** @type {{ onpick: (repo: string) => void }} */
	let { onpick } = $props();

	const suggestions = ['sveltejs/svelte', 'anomalyco/opentui', 'oven-sh/bun', 'sveltejs/kit'];
</script>

<box flexGrow={1} alignItems="center" justifyContent="center" flexDirection="column" gap={1}>
	<ascii-font text="GitHub" font="block" color={theme.accent} />
	<text fg={theme.muted}>Type a repository above (<b>owner/repo</b> or a GitHub URL) and press <b>enter</b></text>

	<box flexDirection="row" gap={2}>
		<text fg={theme.muted}>or click one:</text>
		{#each suggestions as repo (repo)}
			<box onMouseDown={() => onpick(repo)}>
				<text fg={theme.focus}><u>{repo}</u></text>
			</box>
		{/each}
	</box>
</box>
