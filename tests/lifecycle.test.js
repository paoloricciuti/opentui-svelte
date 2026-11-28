import { describe, expect, spyOn, test } from 'bun:test';
import { createTestRenderer } from '@opentui/core/testing';
import { BoxRenderable } from 'opentui-svelte/core';
import { render, testRender } from 'opentui-svelte';
import DestroyOnMount from './fixtures/DestroyOnMount.svelte';
import ThrowOnMount from './fixtures/ThrowOnMount.svelte';
import Counter from './fixtures/Counter.svelte';

const microtasks = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('lifecycle', () => {
	test('destroying the renderer while mounting unmounts the component', async () => {
		let destroyed = false;
		await testRender(DestroyOnMount, { props: { ondestroy: () => (destroyed = true) } });
		await microtasks();
		expect(destroyed).toBe(true);
	});

	test('a component that fails to mount rejects, and a renderer it created is destroyed', async () => {
		await expect(testRender(ThrowOnMount)).rejects.toThrow('boom');
	});

	test('a cleanup that fails after a failed mount is logged, and the mount error is thrown', async () => {
		const setup = await createTestRenderer({ width: 20, height: 4 });
		const error = spyOn(console, 'error').mockImplementation(() => {});

		try {
			const ondestroy = () => {
				throw new Error('cleanup failed');
			};
			await expect(render(ThrowOnMount, { renderer: setup.renderer, props: { ondestroy } })).rejects.toThrow('boom');
			await microtasks();

			expect(error).toHaveBeenCalledTimes(1);
			expect(String(error.mock.calls[0][1])).toContain('cleanup failed');
		} finally {
			error.mockRestore();
			setup.renderer.destroy();
		}
	});

	test('a cleanup that fails when the renderer is destroyed is logged', async () => {
		const error = spyOn(console, 'error').mockImplementation(() => {});

		try {
			const ondestroy = () => {
				throw new Error('cleanup failed');
			};
			await testRender(DestroyOnMount, { props: { ondestroy } });
			await microtasks();

			expect(error).toHaveBeenCalledTimes(1);
			expect(String(error.mock.calls[0][1])).toContain('cleanup failed');
		} finally {
			error.mockRestore();
		}
	});

	test("a renderer that's passed in is left alive and empty if the component fails to mount", async () => {
		const setup = await createTestRenderer({ width: 20, height: 4 });

		await expect(render(ThrowOnMount, { renderer: setup.renderer })).rejects.toThrow('boom');
		await microtasks();

		expect(setup.renderer.isDestroyed).toBe(false);
		expect(setup.renderer.root.getChildren()).toEqual([]);
		setup.renderer.destroy();
	});

	test("the target must belong to the renderer", async () => {
		const one = await createTestRenderer({ width: 20, height: 4 });
		const two = await createTestRenderer({ width: 20, height: 4 });

		await expect(render(Counter, { renderer: one.renderer, target: two.renderer.root })).rejects.toThrow(
			'`target` must be a renderable of the renderer'
		);

		one.renderer.destroy();
		two.renderer.destroy();
	});

	test('options can come from getters', async () => {
		const setup = await createTestRenderer({ width: 40, height: 6 });

		class Options {
			get renderer() {
				return setup.renderer;
			}
			get props() {
				return { name: 'getters' };
			}
		}

		try {
			await render(Counter, /** @type {any} */ (new Options()));
			await setup.renderOnce();
			expect(setup.captureCharFrame()).toContain('Hello getters!');
		} finally {
			setup.renderer.destroy();
		}
	});

	test("a destroyed target can't be rendered into", async () => {
		const setup = await createTestRenderer({ width: 20, height: 4 });
		const target = new BoxRenderable(setup.renderer, {});
		setup.renderer.root.add(target);
		target.destroy();

		await expect(render(Counter, { renderer: setup.renderer, target })).rejects.toThrow(
			'`target` has been destroyed'
		);
		setup.renderer.destroy();
	});

	test("a destroyed renderer can't be rendered into", async () => {
		const setup = await createTestRenderer({ width: 20, height: 4 });
		setup.renderer.destroy();
		await expect(render(Counter, { renderer: setup.renderer })).rejects.toThrow('has been destroyed');
	});
});
