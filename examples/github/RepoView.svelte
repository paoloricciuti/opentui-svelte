<script>
	import { getAbortSignal } from 'svelte';
	import FileTree from './FileTree.svelte';
	import Viewer from './Viewer.svelte';
	import RepoBar from './RepoBar.svelte';
	import Spinner from './Spinner.svelte';
	import Tabs from './Tabs.svelte';
	import Tracker from './Tracker.svelte';
	import { Explorer } from './explorer.svelte.js';
	import { Repository } from './github.js';
	import { get_tab_state } from './tabs.svelte.js';
	import { theme } from './theme.js';

	/**
	 * @type {{
	 * 	owner: string;
	 * 	name: string;
	 * 	focus: 'input' | 'list' | 'detail';
	 * 	ontab: (tab: import('./tabs.svelte.js').Tab) => void;
	 * 	onfocus: (focus: 'list' | 'detail') => void;
	 * }}
	 */
	let { owner, name, focus, ontab, onfocus } = $props();

	const tab_state = get_tab_state();
	const tab = $derived(tab_state.current);

	// suspends the nearest <svelte:boundary> (in App.svelte) until the repository is loaded. The signal aborts the
	// requests if this is destroyed first (another repository was opened)
	const explorer = $derived(new Explorer(await Repository.load(owner, name, getAbortSignal())));

	/** @type {Array<'issues' | 'pulls'>} */
	const trackers = ['issues', 'pulls'];
</script>

<box flexDirection="column" flexGrow={1} gap={1}>
	<RepoBar repository={explorer.repository} />

	<Tabs {tab} onselect={ontab} />

	<box visible={tab === 'code'} flexDirection="column" flexGrow={1} gap={1}>
		{#if explorer.repository.truncated}
			<text fg={theme.yellow} paddingLeft={1}>This repository is very large: GitHub only returned part of its files</text>
		{/if}

		<box flexDirection="row" flexGrow={1} gap={1}>
			<FileTree
				{explorer}
				focused={tab === 'code' && focus === 'list'}
				onfocus={() => onfocus('list')}
				onopenfile={() => onfocus('detail')}
			/>
			<Viewer {explorer} focused={tab === 'code' && focus === 'detail'} onfocus={() => onfocus('detail')} />
		</box>
	</box>

	{#each trackers as kind (kind)}
		<!-- mounted the first time the tab is shown, then only hidden: see TabState -->
		{#if tab_state.shown.has(kind)}
			<box visible={tab === kind} flexDirection="row" flexGrow={1} gap={1}>
				<svelte:boundary>
					<Tracker repository={explorer.repository} {kind} focus={tab === kind ? focus : null} {onfocus} />

					{#snippet pending()}
						<box flexGrow={1} alignItems="center" justifyContent="center">
							<Spinner label={kind === 'issues' ? 'Loading issues…' : 'Loading pull requests…'} />
						</box>
					{/snippet}

					{#snippet failed(error, retry)}
						<box flexGrow={1} alignItems="center" justifyContent="center" flexDirection="column" gap={1}>
							<text fg={theme.error}>✗ {/** @type {Error} */ (error).message}</text>
							<box onMouseDown={retry}>
								<text fg={theme.focus}><u>retry</u></text>
							</box>
						</box>
					{/snippet}
				</svelte:boundary>
			</box>
		{/if}
	{/each}
</box>
