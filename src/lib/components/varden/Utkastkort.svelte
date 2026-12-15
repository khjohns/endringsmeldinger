<!--
  Arket mens brevet skrives, med sammenfoldet brevhode og utkaststempel (system.md, #2178).
  Brevkontrollen viser hele brevhodet når avsenderen har fylt ut skjemaet.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ChevronRight } from 'lucide-svelte';
  import type { Part } from '#kjerne/typer.ts';
  import { PARTEN } from '#kjerne/frosset/brevdeler.ts';
  import Utkaststempel from './Utkaststempel.svelte';
  import { SKJEMA } from './tekster';

  let {
    id,
    tittel,
    saken = null,
    avsender,
    nummer = null,
    merking = null,
    nivaa = 2,
    novalidate = false,
    visMerke = true,
    sendes = true,
    merke,
    onsubmit,
    referanse,
    leselenke,
    children,
  }: {
    id: string;
    tittel: string;
    /** Saken tittelen slutter med, som «sak KOE-17» (`utkastetsHode`). */
    saken?: string | null;
    avsender: Part;
    nummer?: number | null;
    merking?: string | null;
    nivaa?: 1 | 2;
    novalidate?: boolean;
    visMerke?: boolean;
    sendes?: boolean;
    /** Stempelet når brevet ikke sendes herfra, som «Utkast · ikke lagt til». */
    merke?: string;
    onsubmit?: () => void;
    referanse?: Snippet;
    leselenke?: Snippet;
    children: Snippet;
  } = $props();
  const mottaker = $derived(PARTEN[avsender === 'TE' ? 'BH' : 'TE']);
  // Saken («sak KOE-1») brytes ikke, heller ikke ved bindestreken (#2359).
  const tittelen = $derived(
    saken && tittel.endsWith(saken)
      ? [
          { del: tittel.slice(0, -saken.length), saksnummer: false },
          { del: saken, saksnummer: true },
        ]
      : [{ del: tittel, saksnummer: false }]
  );
</script>

{#snippet brevdata()}
  {#if merking}<span>{SKJEMA.vaarRef(merking)}</span>{/if}
  <span>{SKJEMA.datoVedSending}</span>
{/snippet}

<form
  class="utkast"
  aria-labelledby={id}
  {novalidate}
  onsubmit={(e) => {
    e.preventDefault();
    onsubmit?.();
  }}
>
  <header class="utkasthode">
    <div class="tittelrad">
      <svelte:element this={`h${nivaa}`} class="tittel" {id} tabindex="-1">
        {#each tittelen as t, i (i)}{#if t.saksnummer}<span class="saksnummer">{t.del}</span
            >{:else}{t.del}{/if}{/each}
      </svelte:element>
      {#if visMerke}<Utkaststempel tekst={merke} />{/if}
    </div>
    <div class="referanser">
      <div class="referansetekst">
        {@render referanse?.()}
      </div>
      {#if leselenke}
        <div class="leselenke">{@render leselenke()}</div>
      {/if}
    </div>
    {#if sendes}
      <details class="brevdata">
        <summary
          ><ChevronRight size={16} aria-hidden="true" />{SKJEMA.brevTil(nummer, mottaker)}</summary
        >
        <div class="referansetekst">{@render brevdata()}</div>
      </details>
    {/if}
  </header>
  {@render children()}
</form>

<style>
  .utkast {
    background: var(--surface);
  }
  .utkasthode {
    padding: 0 0 var(--spacing-4);
  }
  .tittelrad {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    column-gap: var(--spacing-4);
  }
  .tittel {
    margin: 0;
    font: 700 24px / 1.3 var(--font-sans);
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
  @media (min-width: 1181px) {
    .tittel {
      font-size: 27px;
    }
  }
  .saksnummer {
    white-space: nowrap;
  }

  .tittel:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .referanser {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--spacing-2) var(--spacing-4);
    margin-top: var(--spacing-2);
    color: var(--ink-3);
    font-size: 14px;
  }
  .referansetekst {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--spacing-1) var(--spacing-4);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .leselenke {
    flex: none;
  }
  @media (max-width: 640px) {
    .referansetekst {
      width: 100%;
    }
    .tittelrad {
      grid-template-columns: minmax(0, 1fr);
      row-gap: var(--spacing-2);
    }
    .tittel {
      grid-row: 2;
    }
  }
  .brevdata {
    font-size: 14px;
    color: var(--ink-3);
    margin-top: var(--spacing-2);
  }
  /* Utvidbart innhold har pila fra ikontabellen, ikke nettleserens merke (system.md,
     «Navigasjonsikonene», #2992). */
  .brevdata summary {
    display: flex;
    align-items: center;
    gap: var(--spacing-1);
    cursor: pointer;
    width: fit-content;
    min-height: 28px;
    color: var(--brand);
    list-style: none;
  }
  .brevdata summary::-webkit-details-marker {
    display: none;
  }
  .brevdata summary :global(svg) {
    flex: none;
    margin-left: -3px;
    transition: transform 150ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  .brevdata[open] summary :global(svg) {
    transform: rotate(90deg);
  }
  @media (prefers-reduced-motion: reduce) {
    .brevdata summary :global(svg) {
      transition: none;
    }
  }
  .brevdata summary:hover {
    text-decoration: underline;
  }
  .brevdata summary:focus-visible {
    outline: 2px solid var(--control-focus);
  }
</style>
