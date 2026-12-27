<!--
  Merket ved byggherrens svar når totalentreprenøren har byttet varselet eller rettet datoen for det etter
  svaret (VS-U146 punkt 11): det som er endret, og hva svaret gjelder. Det står i brevtråden og i
  kortet «Påberopelsen og svaret», for begge parter.
-->
<script lang="ts">
  import Melding from './Melding.svelte';
  import { VARSELENDRINGEN } from './tekster';
  import type { Varselendringen } from './varselbrevet';

  let { endringen }: { endringen: Varselendringen } = $props();
</script>

<Melding art="info" levende={false} data-varselendring>
  {#if endringen.byttet}
    <p>{VARSELENDRINGEN.byttet(endringen.byttet.fra, endringen.byttet.til)}</p>
  {/if}
  {#each endringen.rettet?.datoer ?? [] as d, i (i)}
    <p>{VARSELENDRINGEN.rettet(d.fra, d.til)}</p>
  {/each}
  <p>{VARSELENDRINGEN.gjelder(endringen.gammelt, endringen.lukket)}</p>
</Melding>
