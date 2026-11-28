// A GitHub repository explorer. Run it with `pnpm example:github [owner/repo]` from the repository root.
// Set GITHUB_TOKEN to raise GitHub's rate limit (60 requests an hour without it; each repository takes 4, the
// issues and pull requests tabs one more each, and reading an issue or a pull request with comments one more).
import { render } from 'opentui-svelte';
import App from './App.svelte';

await render(App, {
	props: { initial: process.argv[2] ?? '' },
	renderer: { exitOnCtrlC: true }
});
