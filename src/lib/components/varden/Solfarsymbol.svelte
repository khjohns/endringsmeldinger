<!-- Symbolet i Solfar (#2688, «Merket er Solfar» i `.interface-design/system.md`). -->
<script lang="ts">
  let { storrelse }: { storrelse: number } = $props();
</script>

<svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width={storrelse} height={storrelse}>
  <path
    d="M1.65 11.7Q3.4 6.6 7.25 5.6"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
  />
  <circle cx="12.35" cy="5.4" r="2.65" fill="currentColor" />
</svg>

<style>
  svg {
    flex: none;
  }
</style>
