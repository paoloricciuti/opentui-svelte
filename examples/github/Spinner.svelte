<script>
	import { onAnimationTick } from 'opentui-svelte';
	import { theme } from './theme.js';

	/** @type {{ label: string }} */
	let { label } = $props();

	const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
	let frame = $state(0);

	onAnimationTick(12, () => {
		frame = (frame + 1) % frames.length;
	});
</script>

<text fg={theme.muted}><span fg={theme.focus}>{frames[frame]}</span> {label}</text>
