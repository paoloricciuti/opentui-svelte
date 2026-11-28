<script>
	import { getAbortSignal } from 'svelte';
	import ItemDetail from './ItemDetail.svelte';
	import ItemList from './ItemList.svelte';
	import { Items } from './items.svelte.js';

	/**
	 * The issues or the pull requests of a repository: a list, and the open one with its comments
	 * @type {{
	 * 	repository: import('./github.js').Repository;
	 * 	kind: 'issues' | 'pulls';
	 * 	focus: 'input' | 'list' | 'detail' | null;
	 * 	onfocus: (focus: 'list' | 'detail') => void;
	 * }}
	 */
	let { repository, kind, focus, onfocus } = $props();

	// suspends the <svelte:boundary> around this (in RepoView.svelte) until the list is loaded
	const items = $derived(
		new Items(
			await (kind === 'issues' ? repository.issues(getAbortSignal()) : repository.pulls(getAbortSignal()))
		)
	);

	const empty = $derived(
		kind === 'issues'
			? repository.info.has_issues
				? 'No open issues'
				: 'Issues are disabled for this repository'
			: 'No open pull requests'
	);
</script>

<ItemList
	{items}
	title={kind === 'issues' ? 'open issues' : 'open pull requests'}
	{empty}
	focused={focus === 'list'}
	onfocus={() => onfocus('list')}
	onopen={() => onfocus('detail')}
/>
<ItemDetail
	{repository}
	{items}
	noun={kind === 'issues' ? 'an issue' : 'a pull request'}
	focused={focus === 'detail'}
	onfocus={() => onfocus('detail')}
	onback={() => onfocus('list')}
/>
