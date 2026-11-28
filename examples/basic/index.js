// Run with `pnpm example` from the repository root (examples/bunfig.toml preloads the Svelte plugin)
import { render } from 'opentui-svelte';
import App from './App.svelte';

await render(App, {
	props: { title: 'OpenTUI + Svelte' },
	renderer: { exitOnCtrlC: true, targetFps: 60 }
});
