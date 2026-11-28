import { expect, test } from 'bun:test';
import { join } from 'node:path';

const root = join(import.meta.dir, '..');

test('element types (svelte-check)', async () => {
	const process = Bun.spawn(
		[
			'bun',
			'x',
			'svelte-check',
			'--tsconfig',
			'tests/types/tsconfig.json',
			'--output',
			'machine'
		],
		{ cwd: root, stdout: 'pipe', stderr: 'pipe' }
	);
	const output = await new Response(process.stdout).text();
	await process.exited;

	expect(output).toContain(' 0 WARNINGS ');

	const errors = output
		.split('\n')
		.filter((line) => line.includes(' ERROR '))
		.map((line) => {
			const [, file, position] = /ERROR "([^"]+)" (\d+:\d+)/.exec(line) ?? [];
			return `${file} ${position?.split(':')[0]}`;
		});

	// every usage in Valid.svelte type checks, and each line of Invalid.svelte with a mistake has one error
	expect(errors).toEqual([
		'tests/types/Invalid.svelte 6',
		'tests/types/Invalid.svelte 8',
		'tests/types/Invalid.svelte 10',
		'tests/types/Invalid.svelte 12',
		'tests/types/Invalid.svelte 14',
		'tests/types/Invalid.svelte 16',
		'tests/types/Invalid.svelte 18'
	]);
}, 60_000);
