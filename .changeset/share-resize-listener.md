---
"opentui-svelte": patch
---

Share one resize listener across `TerminalDimensions` instances on the same renderer to avoid `MaxListenersExceededWarning`.
