// A component that shows its own source code, read with `await` in its markup.
// Run it with `bun examples/quine/index.js`
import { render } from 'opentui-svelte';
import App from './App.svelte';

await render(App, {
	renderer: { exitOnCtrlC: true }
});
