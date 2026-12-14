<script>
	import { terminal } from 'opentui-svelte/terminal';
	import TerminalChild from './TerminalChild.svelte';
</script>

<text>parent: {terminal.width}x{terminal.height}</text>
<TerminalChild />
