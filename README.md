# opentui-svelte

A [Svelte 5 custom renderer](https://svelte.dev/docs/svelte/custom-renderers) for [OpenTUI](https://github.com/anomalyco/opentui): build terminal user interfaces with ordinary Svelte components.

See [`packages/opentui-svelte`](packages/opentui-svelte#readme) for installation and usage.

## Packages

| Package | Description |
| --- | --- |
| [`opentui-svelte`](packages/opentui-svelte) | The Svelte renderer, the Bun plugin and the Node hooks |

[`examples`](examples) is a private workspace package with example apps that use the packages above.

## Development

This is a [pnpm workspace](https://pnpm.io/workspaces). Tests run with [Bun](https://bun.sh).

```bash
pnpm install
pnpm check   # svelte-check in every package
pnpm test    # tests in every package
pnpm build   # build the publishable packages
```

Run the examples:

```bash
pnpm example
pnpm example:github sveltejs/svelte
pnpm example:quine
```

### Releasing

Releases are managed with [Changesets](https://changesets.dev). Add a changeset to any PR that changes a published package:

```bash
pnpm changeset
```

When it's merged, the Publish workflow opens a "Version Packages" PR, and merging that publishes the new versions to npm.
