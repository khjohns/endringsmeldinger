<!--
  Forbeholdet etter GR-U34 i kortet «Kravet og svaret», én gang: det svaret ble sendt med, og
  stillingen i forholdet nå (U-3 og D-3 i BF-44, D-11 i BF-45), med lenke til forholdet.
-->
<script lang="ts">
  import Knapp from './Knapp.svelte';
  import Melding from './Melding.svelte';
  import type { Brevet } from './lesing';
  import { VEDERLAGET } from './tekster';

  let {
    svarbrev,
    forholdssvar,
    avklartVedEndringsordren,
    tidligere = false,
    onforholdet,
  }: {
    svarbrev: Brevet;
    forholdssvar: Brevet | null;
    /** Endringsordren er svaret på forholdet (EO-U49 punkt 15). */
    avklartVedEndringsordren: boolean;
    /** Endringsordren er byggherrens siste svar på kravet (#3728). */
    tidligere?: boolean;
    onforholdet?: () => void;
  } = $props();
</script>

<div class="forbehold">
  <Melding art="info" levende={false}>
    {VEDERLAGET.forbehold(svarbrev, forholdssvar, avklartVedEndringsordren, tidligere)}
    {#if onforholdet}<Knapp variant="lenke" kompakt onclick={onforholdet}
        >{VEDERLAGET.tilForholdet}</Knapp
      >{/if}
  </Melding>
</div>

<style>
  .forbehold {
    margin-top: var(--spacing-5);
  }
</style>
