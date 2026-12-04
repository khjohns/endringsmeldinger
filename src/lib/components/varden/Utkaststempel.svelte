<!-- Stempelet i brevhodet mens brevet skrives og kontrolleres, og ved TEs utkast i sakslisten (system.md, #2178, #1508). -->
<script lang="ts">
  import { BREVKONTROLL } from './tekster';

  let { tekst = BREVKONTROLL.utkast }: { tekst?: string } = $props();
</script>

<span>{tekst}</span>

<style>
  span {
    display: inline-block;
    justify-self: end;
    padding: 1px var(--spacing-2);
    border: 1px dashed var(--draft);
    border-radius: var(--r-merke);
    background: var(--draft-bg);
    color: var(--draft);
    font: 500 12px / 20px var(--font-sans);
    white-space: nowrap;
  }
</style>
