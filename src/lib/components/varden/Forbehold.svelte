<!--
  Forbeholdet sist i kravskjemaene og svarskjemaene (LV-U74, LV-U95, #2720): en egen valgfri
  seksjon med et felt som vokser med teksten. Har brevet flere svar, står ett felt per svar under
  overskriften (`children`, LV-U81).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Valgfri from './Valgfri.svelte';

  let {
    id,
    tittel,
    hjelp,
    verdi = $bindable(''),
    children,
  }: {
    /** ID-en til seksjonen, som panelet lenker til. */
    id: string;
    tittel: string;
    hjelp: string;
    verdi?: string;
    /** Feltene når brevet har ett forbehold per svar, med ID-en til hjelpeteksten over dem. */
    children?: Snippet<[hjelpId: string]>;
  } = $props();
</script>

<section class="forbehold" {id} aria-labelledby={`${id}-tittel`}>
  <h3 id={`${id}-tittel`}><Valgfri>{tittel}</Valgfri></h3>
  {#if children}
    <p class="hjelp" id={`${id}-hjelp`}>{hjelp}</p>
    {@render children(`${id}-hjelp`)}
  {:else}
    <Tekstomraade id={`${id}-felt`} merketAv={`${id}-tittel`} {hjelp} rader={2} vokser bind:verdi />
  {/if}
</section>

<style>
  .forbehold {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
    padding: var(--spacing-5) var(--spacing-6);
    border-bottom: var(--rule);
  }
  h3 {
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }
  .hjelp {
    color: var(--ink-3);
    font-size: 14px;
  }
</style>
