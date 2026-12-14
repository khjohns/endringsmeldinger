<!--
  «Sendt …» med dato og klokkeslett, utenfor arket: i verktøylinja over brevet i brevpanelet og
  over brevet i kvitteringen (LV-U102). Tidspunktet er når brevet ble registrert, ikke levert.
-->
<script lang="ts">
  import { MOTTATT } from './tekster';

  let { sendt }: { sendt: string } = $props();
</script>

<span data-testid="stempel">{MOTTATT.sendtMerke(sendt)}</span>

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
</style>
