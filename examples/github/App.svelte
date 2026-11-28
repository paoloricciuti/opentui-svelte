<script>
	import { Portal, getRenderer, onKeyPress } from 'opentui-svelte';
	import Help from './Help.svelte';
	import RepoView from './RepoView.svelte';
	import Spinner from './Spinner.svelte';
	import StatusBar from './StatusBar.svelte';
	import Welcome from './Welcome.svelte';
	import { parse_repo } from './github.js';
	import { TabState, set_tab_state, tabs } from './tabs.svelte.js';
	import { create_syntax_style, set_syntax_style, theme } from './theme.js';

	/** @type {{ initial?: string }} */
	let { initial = '' } = $props();

	const renderer = getRenderer();
	set_syntax_style(create_syntax_style(renderer));

	// `initial` only seeds the state (from the command line), so it's fine to only read it once
	// svelte-ignore state_referenced_locally
	const initial_query = initial;
	const initial_repo = parse_repo(initial_query);

	let query = $state(initial_query);

	/**
	 * The repository being explored. A new object for each submission, so that submitting the same
	 * repository again reloads it
	 * @type {{ owner: string; name: string } | null}
	 */
	let repo = $state.raw(initial_repo);
	let invalid = $state(false);

	/** @type {'input' | 'list' | 'detail'} */
	let focus = $state(initial_repo ? 'list' : 'input');
	let help = $state(false);

	const tab_state = new TabState();
	set_tab_state(tab_state);

	const label = $derived(repo ? `${repo.owner}/${repo.name}` : '');

	/** @param {'help' | 'repository' | 'switch' | 'quit'} action */
	function run(action) {
		if (action === 'help') help = !help;
		else if (action === 'repository') focus = 'input';
		else if (action === 'switch') focus = focus === 'list' ? 'detail' : 'list';
		else renderer.destroy();
	}

	/** @param {import('./tabs.svelte.js').Tab} tab */
	function select_tab(tab) {
		tab_state.select(tab);
		focus = 'list';
	}

	/** @param {string} value */
	function submit(value) {
		const parsed = parse_repo(value);
		invalid = parsed === null;
		if (!parsed) return;

		repo = parsed;
		tab_state.reset();
		focus = 'list';
	}

	onKeyPress((key) => {
		if (help) {
			if (key.name === 'escape' || key.sequence === '?') help = false;
			key.preventDefault();
			return;
		}

		if (focus === 'input') {
			if (key.name === 'escape' && repo) focus = 'list';
			return;
		}

		if (key.sequence === '?') {
			run('help');
		} else if (key.sequence === '/') {
			key.preventDefault();
			run('repository');
		} else if (key.name === 'tab') {
			key.preventDefault();
			run('switch');
		} else if (key.name === 'q') {
			run('quit');
		} else if (repo && /^[1-9]$/.test(key.sequence)) {
			const selected = tabs[Number(key.sequence) - 1];
			if (selected) select_tab(selected.id);
		}
	});
</script>

<box flexDirection="column" width="100%" height="100%" backgroundColor={theme.bg} padding={1} gap={1}>
	<box
		border
		borderStyle="rounded"
		borderColor={focus === 'input' ? theme.focus : theme.border}
		title=" GitHub explorer "
		height={3}
		flexShrink={0}
		flexDirection="row"
		paddingLeft={1}
		paddingRight={1}
		onMouseDown={() => (focus = 'input')}
	>
		<text fg={theme.accent} flexShrink={0} marginRight={1}>❯</text>
		<input
			flexGrow={1}
			focused={focus === 'input'}
			value={query}
			placeholder="owner/repo or https://github.com/owner/repo"
			placeholderColor={theme.muted}
			textColor={theme.text}
			focusedTextColor={theme.text}
			backgroundColor="transparent"
			focusedBackgroundColor="transparent"
			onInput={(value) => {
				query = value;
				invalid = false;
			}}
			onSubmit={submit}
		/>
		{#if invalid}
			<text fg={theme.error} flexShrink={0}>use owner/repo or a GitHub URL</text>
		{/if}
	</box>

	{#if repo}
		<!-- a new boundary for each repository: the pending snippet shows while it loads, and errors are cleared -->
		{#key repo}
			<svelte:boundary>
				<RepoView
					owner={repo.owner}
					name={repo.name}
					focus={help ? 'input' : focus}
					ontab={select_tab}
					onfocus={(value) => (focus = value)}
				/>

				{#snippet pending()}
					<box flexGrow={1} alignItems="center" justifyContent="center">
						<Spinner label="Loading {label}…" />
					</box>
				{/snippet}

				{#snippet failed(error, retry)}
					<box flexGrow={1} alignItems="center" justifyContent="center" flexDirection="column" gap={1}>
						<text fg={theme.error}>✗ {/** @type {Error} */ (error).message}</text>
						<box onMouseDown={retry}>
							<text fg={theme.focus}><u>retry</u></text>
						</box>
						<text fg={theme.muted}>or press <b>/</b> to try another repository</text>
					</box>
				{/snippet}
			</svelte:boundary>
		{/key}
	{:else}
		<Welcome
			onpick={(value) => {
				query = value;
				submit(value);
			}}
		/>
	{/if}

	<StatusBar {focus} tab={tab_state.current} loaded={repo !== null} onaction={run} />
</box>

{#if help}
	<Portal>
		<Help onclose={() => (help = false)} />
	</Portal>
{/if}
