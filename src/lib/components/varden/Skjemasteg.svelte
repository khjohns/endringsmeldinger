<!--
  Stegviseren i et skjema som blir et brev: i panelet, eller over arket under 1181 px (#2696). I
  hodet på panelet i drakten står den uten egen ramme, ved stempelet (`Panelramme`).
-->
<script lang="ts">
  import Brevsteg from './Brevsteg.svelte';

  let { iHodet = false }: { iHodet?: boolean } = $props();
</script>

<div class="steg" class:i-hodet={iHodet}><Brevsteg /></div>

<style>
  .steg {
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
    margin-bottom: var(--spacing-2);
  }
  .steg.i-hodet {
    border: 0;
    margin: 0;
  }
  .steg.i-hodet :global(ol) {
    padding: 0;
    gap: var(--spacing-3);
    font-size: 12px;
  }
</style>
