<!-- Symbolet i Solfar (#2688, «Merket er Solfar» i `.interface-design/system.md`). -->
<script lang="ts">
  import { SOLFARSYMBOL } from './solfarsymbol';

  let { storrelse }: { storrelse: number } = $props();
</script>

<svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width={storrelse} height={storrelse}>
  <path
    d={SOLFARSYMBOL.bue}
    fill="none"
    stroke="currentColor"
    stroke-width={SOLFARSYMBOL.strek}
    stroke-linecap="round"
  />
  <circle {...SOLFARSYMBOL.sol} fill="currentColor" />
</svg>

<style>
  svg {
    flex: none;
  }
</style>
