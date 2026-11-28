import { createContext } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';

/**
 * @typedef {'code' | 'issues' | 'pulls'} Tab
 */

/** The tabs of a repository, in order: they're switched with the number keys */
export const tabs = /** @type {const} */ ([
	{ id: 'code', label: 'Code' },
	{ id: 'issues', label: 'Issues' },
	{ id: 'pulls', label: 'Pull requests' }
]);

/**
 * The current tab, and the tabs shown since the repository was opened. A tab is only mounted (and its list
 * requested) the first time it's shown, then it's hidden instead of destroyed, so that switching back keeps the
 * highlight, the open item and the scroll position
 */
export class TabState {
	/** @type {Tab} */
	current = $state('code');

	/** @type {SvelteSet<Tab>} */
	shown = new SvelteSet(['code']);

	/** @param {Tab} tab */
	select(tab) {
		this.current = tab;
		this.shown.add(tab);
	}

	/** Another repository was opened: only the current tab is mounted again */
	reset() {
		this.shown.clear();
		this.shown.add(this.current);
	}
}

/**
 * Created by App.svelte, which switches tabs (with the keyboard, the tab bar and new repositories), and read by
 * RepoView.svelte, which mounts them
 * @type {ReturnType<typeof createContext<TabState>>}
 */
export const [get_tab_state, set_tab_state] = createContext();
