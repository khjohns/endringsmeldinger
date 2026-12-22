<!--
  Søket, filtrene, sorteringen og grupperingen over sakene i rapporten (U-5 og U-12 i BF-53). Under
  800 px står søket på én rad med «Filter og visning», som åpner resten. Der har lista ingen
  kolonnehoder, så sorteringen er en nedtrekksliste.
-->
<script lang="ts">
  import { ChevronRight, Search } from 'lucide-svelte';
  import Filterbrikker from './Filterbrikker.svelte';
  import type { Filter, Rapportvalg, Sortering, Sorteringsfelt } from './rapportvalg';
  import { FILTRENE, SORTERINGSFELTENE } from './rapportvalg';
  import { RAPPORTEN as T } from './tekster';

  let {
    valg,
    antallMed,
    smal,
    onsoek,
    onfilter,
    onsorter,
    ongrupper,
  }: {
    valg: Rapportvalg;
    /** Antallet saker hvert filter tar med. */
    antallMed: Record<Filter, number>;
    smal: boolean;
    onsoek: (finn: string) => void;
    onfilter: (filter: Filter | null) => void;
    onsorter: (sortering: Sortering) => void;
    ongrupper: (gruppert: boolean) => void;
  } = $props();

  const uid = $props.id();
  let aapen = $state(false);
</script>

<div class="verktoy">
  <div class="rad">
    <label class="soek"
      ><span class="navn">{T.finnSak}</span>
      <span class="feltet">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          autocomplete="off"
          value={valg.finn}
          oninput={(e) => onsoek(e.currentTarget.value)}
        />
      </span></label
    >
    {#if smal}
      <button
        type="button"
        class="mer"
        aria-expanded={aapen}
        aria-controls="{uid}-valg"
        onclick={() => (aapen = !aapen)}
        ><ChevronRight size={16} aria-hidden="true" />{T.filterOgVisning(
          valg.filter ? 1 : 0
        )}</button
      >
    {/if}
  </div>
  <div class="valg" id="{uid}-valg" hidden={smal && !aapen}>
    <Filterbrikker
      navn={T.visBare}
      valg={FILTRENE.map((f) => ({ verdi: f, tekst: T.filternavn[f], antall: antallMed[f] }))}
      verdi={valg.filter}
      onvelg={onfilter}
    />
    {#if smal}
      <label class="sorter"
        ><span class="navn">{T.sorterEtter}</span>
        <select
          value={valg.sortering.etter}
          onchange={(e) => {
            const etter = e.currentTarget.value as Sorteringsfelt;
            onsorter({ etter, synkende: etter !== 'sak' });
          }}
        >
          {#each SORTERINGSFELTENE as s (s)}<option value={s}>{T.sorteringsnavn[s]}</option>{/each}
        </select></label
      >
    {/if}
    <label class="kryss"
      ><input
        type="checkbox"
        checked={valg.gruppert}
        onchange={(e) => ongrupper(e.currentTarget.checked)}
      />{T.grupperEtterForhold}</label
    >
  </div>
</div>

<style>
  .verktoy,
  .valg {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-3) var(--spacing-5);
  }
  .valg[hidden] {
    display: none;
  }
  .rad {
    display: flex;
    align-items: center;
    gap: var(--spacing-4);
  }
  .soek,
  .sorter {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-3);
  }
  .navn {
    font-weight: 600;
    white-space: nowrap;
  }
  .feltet {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-2);
    width: 220px;
    padding: 0 var(--spacing-3);
    border: var(--control-border);
    border-radius: var(--r-felt);
    background: var(--surface);
    color: var(--ink-3);
  }
  .feltet:hover {
    border-color: var(--ink-3);
  }
  .feltet:focus-within {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .soek input {
    flex: 1;
    min-width: 0;
    height: 42px;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    outline: none;
  }
  .kryss {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-2);
    min-height: 44px;
    cursor: pointer;
  }
  select {
    flex: 1;
    min-width: 0;
    height: 44px;
    padding: 0 var(--spacing-3);
    border: var(--control-border);
    border-radius: var(--r-felt);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
  }
  .mer {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-1);
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--brand);
    font: inherit;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
  }
  .mer[aria-expanded='true'] :global(svg) {
    rotate: 90deg;
  }
  :is(select, .mer):focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  @media (max-width: 799px) {
    /* Etiketten står over feltet, så feltet og «Filter og visning» får plass på én rad (U-12). */
    .rad {
      align-items: flex-end;
    }
    .soek {
      flex: 1;
      flex-direction: column;
      align-items: stretch;
      gap: var(--spacing-1);
      min-width: 0;
    }
    .rad,
    .sorter,
    .valg {
      width: 100%;
    }
    .feltet {
      width: auto;
    }
  }
</style>
