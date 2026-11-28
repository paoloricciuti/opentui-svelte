// Read by svelte-check and the Svelte language server, and by the Bun plugin and the Node hooks (which compile
// components with these `compilerOptions`), so that components are checked the way they're compiled
export default {
	compilerOptions: {
		experimental: {
			customRenderer: 'opentui-svelte/renderer',
			// `await` in components, used by the GitHub and quine examples
			async: true
		}
	}
};
