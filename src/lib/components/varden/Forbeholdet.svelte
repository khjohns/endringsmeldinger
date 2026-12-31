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
    onforholdet,
  }: {
    svarbrev: Brevet;
    forholdssvar: Brevet | null;
    onforholdet?: () => void;
  } = $props();
</script>

<div class="forbehold">
  <Melding art="info" levende={false}>
    {VEDERLAGET.forbehold(svarbrev, forholdssvar)}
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
