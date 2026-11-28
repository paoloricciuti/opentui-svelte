/**
 * Creates a deeply reactive object, to pass as props to `render`/`testRender` and update later
 * @template {Record<string, any>} T
 * @param {T} initial
 * @returns {T}
 */
export function reactive(initial) {
	const state = $state(initial);
	return state;
}
