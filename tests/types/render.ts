// `props` (and the options) are required when the component has required props, like with Svelte's `mount`.
// Each `@ts-expect-error` fails the check if the line below it type checks
import { render, testRender } from 'opentui-svelte';
import Required from './Required.svelte';
import Valid from './Valid.svelte';

export async function check() {
	await render(Valid);
	await testRender(Valid, { width: 10 });
	await render(Required, { props: { name: 'a' } });
	await testRender(Required, { props: { name: 'a', count: 1 }, width: 10 });

	// @ts-expect-error missing the required `name`
	await render(Required);
	// @ts-expect-error missing the required `name`
	await testRender(Required, { width: 10 });
	// @ts-expect-error missing the required `name`
	await render(Required, { props: {} });
	// @ts-expect-error `name` must be a string
	await render(Required, { props: { name: 1 } });
}
