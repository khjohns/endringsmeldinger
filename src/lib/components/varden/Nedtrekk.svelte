<!--
  En nedtrekksliste, når alternativene er for mange til å vises (system.md, «Label og hjelpetekst»):
  brevet et innlegg viser til, og hva et punkt i et dokument er og svarer på.
-->
<script lang="ts">
  import Felt, { beskrevetAv } from './Felt.svelte';

  let {
    id,
    etikett,
    hjelp = null,
    feil = null,
    valgfri = false,
    paakrevd = false,
    valg,
    tomt,
    verdi = $bindable(),
  }: {
    id: string;
    etikett: string;
    hjelp?: string | null;
    feil?: string | null;
    valgfri?: boolean;
    paakrevd?: boolean;
    valg: { verdi: string; tekst: string }[];
    /** Teksten når ingenting er valgt. Uten den kan ikke lista stå uten et valg. */
    tomt?: string;
    /** Det valgte, eller `''` når ingenting er valgt. */
    verdi: string;
  } = $props();
</script>

<Felt {id} {etikett} {hjelp} {feil} {valgfri}>
  <span class="velger feltramme" data-feltfeil={feil ? '' : undefined}>
    <select
      {id}
      bind:value={verdi}
      required={paakrevd}
      aria-invalid={feil ? 'true' : undefined}
      aria-describedby={beskrevetAv(id, hjelp, feil)}
    >
      {#if tomt !== undefined}<option value="">{tomt}</option>{/if}
      {#each valg as v (v.verdi)}
        <option value={v.verdi}>{v.tekst}</option>
      {/each}
    </select>
  </span>
</Felt>

<style>
  .velger {
    position: relative;
    display: flex;
    border: var(--control-border);
    border-radius: var(--r-felt);
    background: var(--surface);
  }
  .velger:hover {
    border-color: var(--ink-3);
  }
  .velger:focus-within {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  select {
    flex: 1;
    /* Uten bredden gir det lengste alternativet vannrett rulling på smal skjerm. */
    width: 0;
    min-width: 0;
    min-height: 44px;
    padding: 0 var(--spacing-3);
    border: 0;
    font: 16px var(--font-sans);
    color: var(--ink);
    background: transparent;
    outline: none;
    text-overflow: ellipsis;
  }
  .velger[data-feltfeil]::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: calc(var(--r-felt) - 1px);
    box-shadow: var(--felt-feilskygge);
    pointer-events: none;
  }
</style>
