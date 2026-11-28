<script>
	import { onKeyPress } from 'opentui-svelte';
	import { theme } from './theme.js';

	/**
	 * @type {{
	 * 	explorer: import('./explorer.svelte.js').Explorer;
	 * 	focused: boolean;
	 * 	onopenfile: () => void;
	 * 	onfocus: () => void;
	 * }}
	 */
	let { explorer, focused, onopenfile, onfocus } = $props();

	/** @type {import('opentui-svelte/core').ScrollBoxRenderable | undefined} */
	let scrollbox;

	/** @type {import('./github.js').TreeNode | null} */
	let hovered = $state.raw(null);

	/** Attached to the highlighted row only, so that it's scrolled into view whenever the highlight moves */
	const scroll_into_view = (/** @type {{ renderable: import('opentui-svelte/core').BaseRenderable }} */ row) => {
		scrollbox?.scrollChildIntoView(/** @type {any} */ (row.renderable));
	};

	/** @param {import('./github.js').TreeNode} node */
	function open(node) {
		explorer.open(node);
		if (node.type === 'file') onopenfile();
	}

	onKeyPress((key) => {
		if (!focused) return;

		switch (key.name) {
			case 'up':
			case 'k':
				explorer.move(-1);
				break;
			case 'down':
			case 'j':
				explorer.move(1);
				break;
			case 'pageup':
				explorer.move(-10);
				break;
			case 'pagedown':
				explorer.move(10);
				break;
			case 'home':
				explorer.move(-explorer.rows.length);
				break;
			case 'end':
				explorer.move(explorer.rows.length);
				break;
			case 'right':
			case 'l':
				explorer.right();
				break;
			case 'left':
			case 'h':
			case 'backspace':
				explorer.left();
				break;
			case 'return':
			case 'space':
				if (explorer.highlighted) open(explorer.highlighted);
				break;
			default:
				return;
		}

		// don't let the focused renderable (like the scrollbox, which autofocuses on click) handle it too
		key.preventDefault();
	});
</script>

<box
	border
	borderStyle="rounded"
	borderColor={focused ? theme.focus : theme.border}
	title=" files "
	width="32%"
	minWidth={24}
	flexShrink={0}
	onMouseDown={onfocus}
>
	<scrollbox flexGrow={1} {@attach (element) => (scrollbox = /** @type {any} */ (element.renderable))}>
		{#each explorer.rows as row (row.node.path)}
			{@const node = row.node}
			{@const highlighted = node === explorer.highlighted}
			{@const open_file = node === explorer.file}
			<box
				flexDirection="row"
				flexShrink={0}
				paddingLeft={1 + row.depth * 2}
				paddingRight={1}
				backgroundColor={highlighted
					? focused
						? '#1f6feb'
						: theme.border
					: node === hovered
						? theme.panel
						: 'transparent'}
				onMouseDown={(event) => {
					if (event.button === 0) open(node);
				}}
				onMouseOver={() => (hovered = node)}
				onMouseOut={() => {
					if (hovered === node) hovered = null;
				}}
				{@attach highlighted && scroll_into_view}
			>
				<text fg={highlighted ? '#ffffff' : theme.focus} width={2} flexShrink={0}>
					{node.type === 'dir' ? (explorer.expanded.has(node.path) ? '▾' : '▸') : ''}
				</text>
				<text
					fg={highlighted ? '#ffffff' : node.type === 'dir' ? theme.focus : open_file ? theme.accent : theme.text}
					wrapMode="none"
				>
					{#if open_file}<b>{node.name}</b>{:else}{node.name}{/if}
				</text>
			</box>
		{/each}
	</scrollbox>
</box>
