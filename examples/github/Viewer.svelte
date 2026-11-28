<script>
	import { getAbortSignal } from 'svelte';
	import { onKeyPress } from 'opentui-svelte';
	import { pathToFiletype } from 'opentui-svelte/core';
	import Spinner from './Spinner.svelte';
	import { format_size } from './github.js';
	import { get_syntax_style, theme } from './theme.js';

	/**
	 * @type {{
	 * 	explorer: import('./explorer.svelte.js').Explorer;
	 * 	focused: boolean;
	 * 	onfocus: () => void;
	 * }}
	 */
	let { explorer, focused, onfocus } = $props();

	const syntax_style = get_syntax_style();
	const MAX_SIZE = 512 * 1024;
	const BINARY =
		/\.(png|jpe?g|gif|webp|ico|bmp|pdf|zip|gz|tgz|tar|woff2?|ttf|otf|eot|mp[34]|mov|wasm|exe|dll|so|dylib|bin|lockb)$/i;

	const file = $derived(explorer.file);
	const filetype = $derived(file ? pathToFiletype(file.path) : 'markdown');
	const viewable = $derived(file !== null && !BINARY.test(file.name) && file.size <= MAX_SIZE);

	onKeyPress((key) => {
		if (focused && key.name === 'escape' && file) {
			key.preventDefault();
			explorer.close();
		}
	});
</script>

<box
	border
	borderStyle="rounded"
	borderColor={focused ? theme.focus : theme.border}
	title=" {file ? file.path : 'README'} "
	bottomTitle={file ? ` ${filetype ?? 'text'} · ${format_size(file.size)} · esc: README ` : undefined}
	flexGrow={1}
	onMouseDown={onfocus}
>
	<!-- a fresh boundary (and scroll position) for each file, so its pending snippet shows while it loads -->
	{#key file}
		<svelte:boundary>
			<scrollbox {focused} flexGrow={1} paddingLeft={1} paddingRight={1}>
				{#if file === null}
					{#if explorer.repository.readme === null}
						<text fg={theme.muted}>This repository has no README</text>
					{:else}
						<markdown content={explorer.repository.readme} syntaxStyle={syntax_style} conceal />
					{/if}
				{:else if !viewable}
					<text fg={theme.muted}>Binary or very large file, not shown</text>
				{:else if filetype === 'markdown'}
					<markdown content={await explorer.repository.content(file, getAbortSignal())} syntaxStyle={syntax_style} conceal />
				{:else}
					<line-number fg={theme.muted} minWidth={4} paddingRight={1}>
						<code
							content={await explorer.repository.content(file, getAbortSignal())}
							filetype={filetype ?? undefined}
							syntaxStyle={syntax_style}
						/>
					</line-number>
				{/if}
			</scrollbox>

			{#snippet pending()}
				<box paddingLeft={1}>
					<Spinner label="Loading {file?.name}…" />
				</box>
			{/snippet}

			{#snippet failed(error)}
				<box paddingLeft={1}>
					<text fg={theme.error}>{/** @type {Error} */ (error).message}</text>
				</box>
			{/snippet}
		</svelte:boundary>
	{/key}
</box>
