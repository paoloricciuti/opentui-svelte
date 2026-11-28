/** @import { Item, ItemPage } from './github.js' */
import { theme } from './theme.js';

/**
 * The state of a list of issues or pull requests: which one is highlighted, and which one is open
 */
export class Items {
	/**
	 * `$state.raw`, like the highlighted node of the file tree: items are never mutated
	 * @type {Item | null}
	 */
	highlighted = $state.raw(null);

	/**
	 * The item shown in the detail pane. Opening one is explicit (and not following the highlight), because
	 * loading its comments takes a request
	 * @type {Item | null}
	 */
	selected = $state.raw(null);

	/** The index of the highlighted item */
	index = $derived(this.list.findIndex((item) => item === this.highlighted));

	/**
	 * @param {ItemPage} page
	 */
	constructor(page) {
		this.list = page.items;
		/** Whether GitHub has more open items than the ones listed */
		this.more = page.more;
		this.highlighted = page.items[0] ?? null;
	}

	/**
	 * Moves the highlight by `delta` items
	 * @param {number} delta
	 */
	move(delta) {
		var index = Math.min(this.list.length - 1, Math.max(0, this.index + delta));
		this.highlighted = this.list[index] ?? null;
	}

	/**
	 * @param {Item} item
	 */
	open(item) {
		this.highlighted = item;
		this.selected = item;
	}
}

/**
 * How the state of an item is shown
 * @param {Item} item
 */
export function status(item) {
	if (item.state === 'merged') return { icon: '⇄', color: theme.purple, label: 'merged' };
	if (item.state === 'closed') return { icon: '●', color: item.pull ? theme.error : theme.purple, label: 'closed' };
	if (item.draft) return { icon: '◌', color: theme.muted, label: 'draft' };
	return { icon: item.pull ? '⇄' : '●', color: theme.green, label: 'open' };
}
