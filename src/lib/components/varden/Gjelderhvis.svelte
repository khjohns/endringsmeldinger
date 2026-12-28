<!--
  «Subsidiært» over et spørsmål i svaret, som dempet tekst (#3024). Ordet åpner det i et
  foregående lag som rammer standpunktet, én forutsetning per linje i brevets rekkefølge
  (#1391, #1400). Skjemaet skiller ikke lagene. Hva en forutsetning er, og hvordan den skrives,
  er sporets eget (`Utkastlag<F>`, #1778).
-->
<script lang="ts" generics="F">
  import type { Snippet } from 'svelte';
  import { ChevronRight } from 'lucide-svelte';
  import { SKJEMA } from './tekster';

  let {
    id,
    liste,
    punkt,
    tekst = SKJEMA.subsidiaert,
  }: {
    /** Spørsmålet viser til lista med `aria-describedby`, også når den er lukket. */
    id: string;
    tekst?: string;
    liste: F[];
    punkt: Snippet<[F]>;
  } = $props();

  let aapen = $state(false);
</script>

{#if liste.length}
  <div class="subsidiaert">
    <button
      type="button"
      class="ordet"
      class:aapen
      aria-expanded={aapen}
      aria-controls={id}
      onclick={() => (aapen = !aapen)}
      >{tekst}<span class="pil" aria-hidden="true"><ChevronRight size={14} /></span></button
    >
    <div class="forutsetninger" {id} hidden={!aapen}>
      <p>{SKJEMA.gjelderHvis}</p>
      <ul>
        {#each liste as f, i (i)}
          <li>{@render punkt(f)} {SKJEMA.ikkeFoererFrem}</li>
        {/each}
      </ul>
    </div>
  </div>
{/if}

<style>
  /* Subsidiært har ingen farge og ingen flate: dempet tekst som «Valgfri» og henvisningen (#197,
     #3024). Ordet står nærmere spørsmålet under enn det som står over (U-8). */
  .subsidiaert {
    margin-bottom: calc(-1 * var(--spacing-1));
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-1);
    font-size: 14px;
    color: var(--ink-3);
  }
  .ordet {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-1);
    min-height: 28px;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  /* Treffflaten er 40 px høy og når ikke spørsmålet under (`.betinget` har 4 px mellomrom). */
  .ordet::after {
    content: '';
    position: absolute;
    inset: -8px -4px -4px;
  }
  .ordet:hover {
    color: var(--ink);
  }
  .ordet:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .pil {
    display: inline-flex;
    transition: transform 0.12s ease-out;
  }
  .aapen .pil {
    transform: rotate(90deg);
  }
  @media (prefers-reduced-motion: reduce) {
    .pil {
      transition: none;
    }
  }
  .forutsetninger {
    padding: var(--spacing-1) 0 var(--spacing-1) var(--spacing-3);
    border-left: 1px solid var(--rule-strong-color);
    color: var(--ink-2);
  }
  .forutsetninger p {
    font-weight: 600;
    color: var(--ink);
  }
  .forutsetninger ul {
    margin: var(--spacing-1) 0 0;
    padding-left: var(--spacing-5);
    list-style: disc;
  }
  .forutsetninger :global(a) {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
