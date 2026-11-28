<script>
	import { format_count } from './github.js';
	import { theme } from './theme.js';

	/** @type {{ repository: import('./github.js').Repository }} */
	let { repository } = $props();

	const info = $derived(repository.info);
</script>

<box flexDirection="row" gap={2} paddingLeft={1} paddingRight={1} flexShrink={0}>
	<text>
		<b fg={theme.text}>{info.full_name}</b>
		{#if info.description}<span fg={theme.muted}> — {info.description}</span>{/if}
	</text>
	<box flexGrow={1} />
	<text fg={theme.muted} flexShrink={0}>
		<span fg={theme.yellow}>★ {format_count(info.stargazers_count)}</span>
		<span> ⑂ {format_count(info.forks_count)}</span>
		{#if info.language}<span fg={theme.purple}> ● {info.language}</span>{/if}
		{#if info.license}<span> ⚖ {info.license.spdx_id}</span>{/if}
		<span fg={theme.green}> ⎇ {info.default_branch}</span>
	</text>
</box>
