<script>
	import { onKeyPress } from 'opentui-svelte';
	import { format_ago } from './github.js';
	import { status } from './items.svelte.js';
	import { theme } from './theme.js';

	/**
	 * @type {{
	 * 	items: import('./items.svelte.js').Items;
	 * 	title: string;
	 * 	empty: string;
	 * 	focused: boolean;
	 * 	onopen: () => void;
	 * 	onfocus: () => void;
	 * }}
	 */
	let { items, title, empty, focused, onopen, onfocus } = $props();

	/** @type {import('opentui-svelte/core').ScrollBoxRenderable | undefined} */
	let scrollbox;

	/** @type {import('./github.js').Item | null} */
	let hovered = $state.raw(null);

	/** Attached to the highlighted row only, so that it's scrolled into view whenever the highlight moves */
	const scroll_into_view = (/** @type {{ renderable: import('opentui-svelte/core').BaseRenderable }} */ row) => {
		scrollbox?.scrollChildIntoView(/** @type {any} */ (row.renderable));
	};

	/** @param {import('./github.js').Item} item */
	function details(item) {
		var parts = [`#${item.number} by ${item.author}`, format_ago(item.created_at)];
		if (item.comments) parts.push(`${item.comments} ${item.comments === 1 ? 'comment' : 'comments'}`);
		return parts.join(' · ');
	}

	/** @param {import('./github.js').Item} item */
	function open(item) {
		items.open(item);
		onopen();
	}

	onKeyPress((key) => {
		if (!focused) return;

		switch (key.name) {
			case 'up':
			case 'k':
				items.move(-1);
				break;
			case 'down':
			case 'j':
				items.move(1);
				break;
			case 'pageup':
				items.move(-10);
				break;
			case 'pagedown':
				items.move(10);
				break;
			case 'home':
				items.move(-items.list.length);
				break;
			case 'end':
				items.move(items.list.length);
				break;
			case 'return':
			case 'space':
				if (items.highlighted) open(items.highlighted);
				break;
			default:
				return;
		}

		key.preventDefault();
	});
</script>

<box
	border
	borderStyle="rounded"
	borderColor={focused ? theme.focus : theme.border}
	title=" {title} "
	bottomTitle={items.list.length > 0 ? ` ${items.list.length}${items.more ? '+' : ''} open ` : undefined}
	width="40%"
	minWidth={30}
	flexShrink={0}
	onMouseDown={onfocus}
>
	{#if items.list.length === 0}
		<text fg={theme.muted} paddingLeft={1}>{empty}</text>
	{:else}
		<scrollbox flexGrow={1} {@attach (element) => (scrollbox = /** @type {any} */ (element.renderable))}>
			{#each items.list as item (item.number)}
				{@const highlighted = item === items.highlighted}
				{@const { icon, color } = status(item)}
				<box
					flexDirection="column"
					flexShrink={0}
					paddingLeft={1}
					paddingRight={1}
					backgroundColor={highlighted
						? focused
							? '#1f6feb'
							: theme.border
						: item === hovered
							? theme.panel
							: 'transparent'}
					onMouseDown={(event) => {
						if (event.button === 0) open(item);
					}}
					onMouseOver={() => (hovered = item)}
					onMouseOut={() => {
						if (hovered === item) hovered = null;
					}}
					{@attach highlighted && scroll_into_view}
				>
					<text fg={highlighted ? '#ffffff' : theme.text} wrapMode="none">
						<span fg={highlighted ? '#ffffff' : color}>{icon}</span>
						{#if item === items.selected}<b>{item.title}</b>{:else}{item.title}{/if}
					</text>
					<text fg={highlighted ? theme.text : theme.muted} wrapMode="none" paddingLeft={2}>
						{details(item)}
					</text>
				</box>
			{/each}
		</scrollbox>
	{/if}
</box>
