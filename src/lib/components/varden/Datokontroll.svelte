<!--
  Påminnelsen om å kontrollere datoene når varselet er eldre enn dagen pålegget ble mottatt eller
  forholdet ble kjent (VS-U146 punkt 17). Den stopper ikke brevet. Den levende regionen står fra
  start, så teksten leses opp når den kommer.
-->
<script lang="ts">
  import Melding from './Melding.svelte';

  let { tekst }: { tekst: string | null } = $props();
</script>

<div class="datokontroll" role="status">
  {#if tekst}<Melding art="info" ikon levende={false} {tekst} />{/if}
</div>

<style>
  /* Luften over påminnelsen står bare når den vises. */
  .datokontroll:not(:empty) {
    margin-top: var(--spacing-3);
  }
</style>
