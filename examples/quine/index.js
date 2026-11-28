// A component that shows its own source code, read with `await` in its markup.
// Run it with `pnpm example:quine` from the repository root
import { render } from 'opentui-svelte';
import App from './App.svelte';

await render(App, {
	renderer: { exitOnCtrlC: true }
});
