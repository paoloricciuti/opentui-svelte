<script lang="ts">
	let count = $state(0);
</script>

<!-- 1: unknown attribute on an OpenTUI-only element -->
<box notAProp={1} />
<!-- 2: wrong type -->
<box flexDirection="sideways" />
<!-- 3: handler parameter type -->
<input onInput={(value: number) => (count = value)} />
<!-- 4: select's onChange gets an index, not a string -->
<select onChange={(index: string) => console.log(index)} />
<!-- 5: renderable is typed per element -->
<box {@attach (element) => element.renderable.focusNonExistent()} />
<!-- 6: wrong type on a shared element -->
<text wrapMode="sometimes">x</text>
<!-- 7: style isn't supported -->
<box style="gap: 1" />
