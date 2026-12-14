<!--
  «Sendt …» med dato og klokkeslett, utenfor arket: i verktøylinja over brevet i brevpanelet og
  over brevet i kvitteringen (LV-U102). Tidspunktet er når brevet ble registrert, ikke levert.
  I verktøylinja er det dempet tekst uten ramme, så det ikke leses som en knapp ved ikonene.
-->
<script lang="ts">
  import { MOTTATT } from './tekster';

  let { sendt, dempet = false }: { sendt: string; dempet?: boolean } = $props();
</script>

<span class:dempet data-testid="stempel">{MOTTATT.sendtMerke(sendt)}</span>

<style>
  span {
    padding: 1px var(--spacing-2);
    border: 1px solid var(--ink-3);
    border-radius: var(--r-merke);
    color: var(--ink-2);
    font: 500 12px / 20px var(--font-sans);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .dempet {
    padding: 0;
    border: 0;
    color: var(--ink-3);
    font-weight: 400;
  }
</style>
