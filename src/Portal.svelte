<svelte:options customRenderer="./renderer.js" />

<!--
	@component
	Renders its children into a different renderable (by default the renderer's root), for overlays,
	dialogs and tooltips. Context is preserved.

	```svelte
	<Portal>
		<box position="absolute" top={2} left={2} border>
			<text>Overlay</text>
		</box>
	</Portal>
	```
-->
<script>
	import { getAllContexts, mount, unmount } from 'svelte';
	import renderer from './renderer.js';
	import { check_target, report_unmount_error } from './lifecycle.js';
	import { create_root } from './nodes.js';
	import { getRenderer } from './context.js';
	import PortalContent from './PortalContent.svelte';

	/** @type {{ mount?: import('@opentui/core').BaseRenderable; children?: import('svelte').Snippet }} */
	let { mount: target, children } = $props();

	const cli_renderer = getRenderer();
	const context = getAllContexts();

	$effect(() => {
		const renderable = target ?? cli_renderer.root;
		check_target(cli_renderer, renderable, '<Portal mount>');

		const root = create_root(renderable);
		const instance = mount(PortalContent, {
			target: root,
			renderer,
			context,
			props: {
				get children() {
					return children;
				}
			}
		});

		return () => {
			unmount(instance).catch(report_unmount_error);
		};
	});
</script>
