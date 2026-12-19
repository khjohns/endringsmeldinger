<!--
  Arket mens brevet skrives. Hodet har brevnummeret, tittelen uten saksnummeret og linja som sier
  hvilket brev utkastet gjelder (#3020, skissen `brevhodet-i-skjemaet.html`). Stempelet står i
  panelet, og brevkontrollen viser hele brevhodet når avsenderen har fylt ut skjemaet.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Part } from '#kjerne/typer.ts';
  import { PARTEN } from '#kjerne/frosset/brevdeler.ts';
  import { HODET } from './tekster';

  let {
    id,
    tittel,
    avsender,
    nummer = null,
    nivaa = 2,
    novalidate = false,
    sendes = true,
    onsubmit,
    gjelder,
    handling,
    children,
  }: {
    id: string;
    tittel: string;
    avsender: Part;
    /** Nummeret brevet får. Linja står bare når brevet sendes herfra og har et nummer. */
    nummer?: number | null;
    nivaa?: 1 | 2;
    novalidate?: boolean;
    sendes?: boolean;
    onsubmit?: () => void;
    /** Linja under tittelen, som fortsetter den: «i brev 3 av 1. oktober 2026». */
    gjelder?: Snippet;
    /** En dempet lenkeknapp høyrestilt ved tittelen (#3141). */
    handling?: Snippet;
    children: Snippet;
  } = $props();
  const mottaker = $derived(PARTEN[avsender === 'TE' ? 'BH' : 'TE']);
  const nummerlinje = $derived(sendes && nummer !== null ? HODET.brevnummer(nummer) : null);
</script>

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
    {#if nummerlinje}
      <p class="nummer">
        {nummerlinje}<span class="visually-hidden">{` ${HODET.tilMottaker(mottaker)}`}</span>
      </p>
    {:else if sendes}
      <p class="visually-hidden">{HODET.tilMottaker(mottaker)}</p>
    {/if}
    <svelte:element this={`h${nivaa}`} class="tittel" {id} tabindex="-1">{tittel}</svelte:element>
    {#if gjelder}<p class="gjelder">{@render gjelder()}</p>{/if}
    {#if handling}<p class="handling">{@render handling()}</p>{/if}
  </header>
  {@render children()}
</form>

<style>
  .utkast {
    background: var(--surface);
  }
  /* Med seksjonens 24 px over overskriften står den første 32 px under hodet (#3142). */
  .utkasthode {
    display: flex;
    flex-direction: column;
    padding: 0 0 var(--spacing-2);
  }
  .nummer {
    margin: 0 0 2px;
    color: var(--ink-3);
    font: 500 14px / 1.4 var(--font-sans);
    font-variant-numeric: tabular-nums;
  }
  .tittel {
    margin: 0;
    font: 700 24px / 1.25 var(--font-sans);
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
  @media (min-width: 1181px) {
    .tittel {
      font-size: 27px;
    }
  }
  /* Handlingen står til høyre for tittelen, og på smal skjerm under linjene i hodet. */
  .utkasthode:has(.handling) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-auto-flow: row dense;
    column-gap: var(--spacing-3);
    align-items: baseline;
  }
  .utkasthode:has(.handling) > :not(.tittel, .handling) {
    grid-column: 1 / -1;
  }
  /* Tettpakkingen legger handlingen i den ledige cellen ved tittelen. */
  .handling {
    grid-column: 2;
    margin: 0;
  }
  @media (max-width: 600px) {
    .handling {
      grid-column: 1 / -1;
      margin-top: var(--spacing-2);
    }
  }
  .tittel:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .gjelder {
    margin: var(--spacing-1) 0 0;
    color: var(--ink-2);
    font-size: 16px;
    overflow-wrap: anywhere;
  }
</style>
