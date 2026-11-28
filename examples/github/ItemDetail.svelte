<script>
	import { getAbortSignal } from 'svelte';
	import { onKeyPress } from 'opentui-svelte';
	import Spinner from './Spinner.svelte';
	import { format_ago } from './github.js';
	import { status } from './items.svelte.js';
	import { get_syntax_style, theme } from './theme.js';

	/**
	 * @type {{
	 * 	repository: import('./github.js').Repository;
	 * 	items: import('./items.svelte.js').Items;
	 * 	noun: string;
	 * 	focused: boolean;
	 * 	onfocus: () => void;
	 * 	onback: () => void;
	 * }}
	 */
	let { repository, items, noun, focused, onfocus, onback } = $props();

	const syntax_style = get_syntax_style();

	const item = $derived(items.selected);

	onKeyPress((key) => {
		if (focused && key.name === 'escape') {
			key.preventDefault();
			onback();
		}
	});
</script>

<box
	border
	borderStyle="rounded"
	borderColor={focused ? theme.focus : theme.border}
	title={item ? ` #${item.number} ` : ' details '}
	bottomTitle={item ? ` ${item.url} ` : undefined}
	flexGrow={1}
	onMouseDown={onfocus}
>
	{#if item === null}
		<box flexGrow={1} alignItems="center" justifyContent="center">
			<text fg={theme.muted}>Press <b>enter</b> on {noun} to read it</text>
		</box>
	{:else}
		{@const { icon, color, label } = status(item)}
		<!-- a fresh scroll position (and comments boundary) for each item -->
		{#key item}
			<scrollbox {focused} flexGrow={1} paddingLeft={1} paddingRight={1}>
				<text flexShrink={0}><b fg={theme.text}>{item.title}</b> <span fg={theme.muted}>#{item.number}</span></text>
				<text flexShrink={0} fg={theme.muted}>
					<span fg={color}>{icon} {label}</span> · <b fg={theme.text}>{item.author}</b> opened {format_ago(
						item.created_at
					)}{#if item.pull}{' · '}<span fg={theme.green}>{item.pull.head}</span> → <span fg={theme.green}
							>{item.pull.base}</span
						>{/if}
				</text>
				{#if item.labels.length > 0}
					<text flexShrink={0}>
						{#each item.labels as { name, color } (name)}<span fg="#{color}">{`● ${name}  `}</span>{/each}
					</text>
				{/if}

				<box
					border
					borderStyle="rounded"
					borderColor={theme.border}
					title=" {item.author} "
					flexShrink={0}
					marginTop={1}
					paddingLeft={1}
					paddingRight={1}
				>
					<markdown content={item.body || '_No description provided._'} syntaxStyle={syntax_style} conceal />
				</box>

				{#if item.comments !== 0}
					<svelte:boundary>
						{#each await repository.comments(item, getAbortSignal()) as comment (comment.id)}
							<box
								border
								borderStyle="rounded"
								borderColor={comment.author === item.author ? theme.focus : theme.border}
								title=" {comment.author} · {format_ago(comment.created_at)} "
								flexShrink={0}
								marginTop={1}
								paddingLeft={1}
								paddingRight={1}
							>
								<markdown content={comment.body || '_No content._'} syntaxStyle={syntax_style} conceal />
							</box>
						{/each}

						{#snippet pending()}
							<box marginTop={1} flexShrink={0}>
								<Spinner label="Loading comments…" />
							</box>
						{/snippet}

						{#snippet failed(error, retry)}
							<box marginTop={1} flexShrink={0} flexDirection="row" gap={2}>
								<text fg={theme.error}>✗ {/** @type {Error} */ (error).message}</text>
								<box onMouseDown={retry}>
									<text fg={theme.focus}><u>retry</u></text>
								</box>
							</box>
						{/snippet}
					</svelte:boundary>
				{/if}
			</scrollbox>
		{/key}
	{/if}
</box>
