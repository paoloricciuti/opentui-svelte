/** @import { Repository, TreeNode } from './github.js' */
import { SvelteSet } from 'svelte/reactivity';

/**
 * @typedef {{ node: TreeNode; depth: number }} Row
 */

/**
 * The state of the file tree (which directories are expanded, which row is highlighted) and the open file
 */
export class Explorer {
	/** The paths of the expanded directories */
	expanded = new SvelteSet();

	/**
	 * The highlighted node. `$state.raw`, because tree nodes are never mutated, and a deep proxy of the whole
	 * tree would be wasted work
	 * @type {TreeNode | null}
	 */
	highlighted = $state.raw(null);

	/**
	 * The open file, or `null` to show the README
	 * @type {TreeNode | null}
	 */
	file = $state.raw(null);

	/**
	 * The visible rows: the children of the root and, recursively, of every expanded directory
	 * @type {Row[]}
	 */
	rows = $derived.by(() => {
		/** @type {Row[]} */
		var rows = [];

		/**
		 * @param {TreeNode} dir
		 * @param {number} depth
		 */
		var add = (dir, depth) => {
			for (var node of dir.children) {
				rows.push({ node, depth });
				if (node.type === 'dir' && this.expanded.has(node.path)) add(node, depth + 1);
			}
		};

		add(this.repository.root, 0);
		return rows;
	});

	/** The index of the highlighted row */
	index = $derived(this.rows.findIndex((row) => row.node === this.highlighted));

	/**
	 * @param {Repository} repository
	 */
	constructor(repository) {
		this.repository = repository;
		this.highlighted = repository.root.children[0] ?? null;
	}

	/**
	 * Highlights a node, and opens it: files are shown in the viewer, directories are expanded or collapsed
	 * @param {TreeNode} node
	 */
	open(node) {
		this.highlighted = node;

		if (node.type === 'dir') this.toggle(node);
		else this.file = node;
	}

	/**
	 * @param {TreeNode} dir
	 * @param {boolean} [expand]
	 */
	toggle(dir, expand = !this.expanded.has(dir.path)) {
		if (expand) {
			this.expanded.add(dir.path);
		} else {
			this.expanded.delete(dir.path);
			// collapsing a directory that contains the highlighted row highlights the directory instead
			if (this.highlighted?.path.startsWith(dir.path + '/')) this.highlighted = dir;
		}
	}

	/**
	 * Moves the highlight by `delta` rows
	 * @param {number} delta
	 */
	move(delta) {
		var index = Math.min(this.rows.length - 1, Math.max(0, this.index + delta));
		this.highlighted = this.rows[index]?.node ?? null;
	}

	/** → expands the highlighted directory, or goes to its first child if it's already expanded */
	right() {
		var node = this.highlighted;
		if (node?.type !== 'dir') return;

		if (!this.expanded.has(node.path)) this.toggle(node, true);
		else if (node.children[0]) this.highlighted = node.children[0];
	}

	/** ← collapses the highlighted directory, or goes to the parent directory */
	left() {
		var node = this.highlighted;
		if (!node) return;

		if (node.type === 'dir' && this.expanded.has(node.path)) this.toggle(node, false);
		else if (node.parent?.parent) this.highlighted = node.parent;
	}

	/** Shows the README again */
	close() {
		this.file = null;
	}
}
