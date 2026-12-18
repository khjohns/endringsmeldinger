<!--
  Varselet sendes i brevet som normalsvar, og lenken «Legg til et varsel du har sendt før» åpner
  feltene for korrespondansen. «Send varselet nå» lukker dem igjen (`system.md`, «Normalsvaret er
  en setning, unntaket en lenke», #3082). Lenken står over feltene, så Tab går fra lenken inn i
  dem (WCAG 2.4.3). Brukes i fristkravet og varselet om vederlagsjustering.
-->
<script lang="ts">
  import Knapp from './Knapp.svelte';
  import { FRISTKRAV } from './tekster';

  let {
    sendtFoer,
    normalsvar,
    onbytt,
  }: {
    /** Feltene for et varsel sendt før er åpne. */
    sendtFoer: boolean;
    /** Setningen som sier normalsvaret, når skjemaet ikke sier det fra før. */
    normalsvar?: string;
    onbytt: () => void;
  } = $props();
</script>

{#if normalsvar && !sendtFoer}<p class="status">{normalsvar}</p>{/if}
<div>
  <Knapp variant="lenke" iFlukt onclick={onbytt}
    >{sendtFoer ? FRISTKRAV.varselmaate.send : FRISTKRAV.varselmaate.registrer}</Knapp
  >
</div>

<style>
  .status {
    margin: 0;
    padding: var(--spacing-3) var(--spacing-4);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
  }
</style>
