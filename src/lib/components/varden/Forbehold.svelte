<!--
  Forbeholdet sist i kravskjemaene og svarskjemaene (LV-U74, LV-U95, #2720): en egen valgfri
  seksjon med et felt som vokser med teksten. Har brevet flere svar, står ett felt per svar under
  overskriften (`children`, LV-U81). Med `foldet` kan seksjonen foldes, og den viser om
  forbeholdet er skrevet.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Fold from './Fold.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Valgfri from './Valgfri.svelte';

  let {
    id,
    tittel,
    hjelp,
    verdi = $bindable(''),
    foldet = false,
    aapen = $bindable(false),
    skrevet = '',
    ikkeSkrevet = '',
    children,
  }: {
    /** ID-en til seksjonen, som panelet lenker til. */
    id: string;
    tittel: string;
    hjelp: string;
    verdi?: string;
    foldet?: boolean;
    aapen?: boolean;
    /** Statusen i hodet når seksjonen er foldet. */
    skrevet?: string;
    ikkeSkrevet?: string;
    /** Feltene når brevet har ett forbehold per svar, med ID-en til hjelpeteksten over dem. */
    children?: Snippet<[hjelpId: string]>;
  } = $props();
</script>

{#snippet overskrift()}<Valgfri>{tittel}</Valgfri>{/snippet}

{#if foldet}
  <section class="forbehold foldet" {id} aria-labelledby={`${id}-tittel`}>
    <Fold id={`${id}-tittel`} bind:aapen status={verdi.trim() ? skrevet : ikkeSkrevet}>
      {#snippet tittel()}{@render overskrift()}{/snippet}
      <Tekstomraade
        id={`${id}-felt`}
        merketAv={`${id}-tittel`}
        {hjelp}
        rader={2}
        vokser
        bind:verdi
      />
    </Fold>
  </section>
{:else}
  <section class="forbehold" {id} aria-labelledby={`${id}-tittel`}>
    <h3 id={`${id}-tittel`}>{@render overskrift()}</h3>
    {#if children}
      <p class="hjelp" id={`${id}-hjelp`}>{hjelp}</p>
      {@render children(`${id}-hjelp`)}
    {:else}
      <Tekstomraade
        id={`${id}-felt`}
        merketAv={`${id}-tittel`}
        {hjelp}
        rader={2}
        vokser
        bind:verdi
      />
    {/if}
  </section>
{/if}

<style>
  .forbehold {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
    padding: var(--seksjon-luft, var(--spacing-5) var(--spacing-6));
    border-bottom: var(--rule);
  }
  .foldet {
    gap: 0;
    padding: 0;
  }
  .foldet > :global(.foldhode) {
    padding: var(--spacing-4) 0;
  }
  .foldet :global(.foldtittel) {
    font-weight: 700;
  }
  .foldet > :global([id$='-innhold']:not([hidden])) {
    padding-bottom: var(--spacing-4);
  }
  h3 {
    font-size: var(--seksjon-tittel, 16px);
    font-weight: var(--seksjon-vekt, 600);
    color: var(--ink);
  }
  .hjelp {
    color: var(--ink-3);
    font-size: 14px;
  }
</style>
