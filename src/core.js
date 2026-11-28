// The copy of @opentui/core that opentui-svelte renders with, for apps that don't install it themselves
// (with pnpm, dependencies of dependencies can't be imported). Use it for renderable classes, RGBA,
// TextAttributes, key event types and so on:
//
//   import { BoxRenderable, RGBA } from 'opentui-svelte/core';
export * from '@opentui/core';
