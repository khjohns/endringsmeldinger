<!--
  Et dempet ord med pil som åpner innholdet under, med streken til venstre (#3024). Brukes for
  «Subsidiært» over et spørsmål og for de tidligere svarene ved et standpunkt.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ChevronRight } from 'lucide-svelte';

  let {
    id,
    tekst,
    skjultTillegg,
    children,
  }: {
    /** ID-en til innholdet, som også står i DOM-en når det er lukket. */
    id: string;
    tekst: string;
    /** Det knappen trenger i tillegg til `tekst`, bare for skjermleseren. */
    skjultTillegg?: string;
    children: Snippet;
  } = $props();

  let aapen = $state(false);
</script>

<div class="utfelling">
  <button
    type="button"
    class="ordet"
    class:aapen
    aria-expanded={aapen}
    aria-controls={id}
    onclick={() => (aapen = !aapen)}
    >{tekst}{#if skjultTillegg}<span class="visually-hidden">{skjultTillegg}</span>{/if}<span
      class="pil"
      aria-hidden="true"><ChevronRight size={14} /></span
    ></button
  >
  <div class="innhold" {id} hidden={!aapen}>{@render children()}</div>
</div>

<style>
  .utfelling {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-1);
    font-size: 14px;
    color: var(--ink-3);
  }
  /* Treffflatene til to utfellinger under hverandre skal ikke overlappe. */
  .utfelling + :global(.utfelling) {
    margin-top: var(--spacing-3);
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
  .innhold {
    align-self: stretch;
    padding: var(--spacing-1) 0 var(--spacing-1) var(--spacing-3);
    border-left: 1px solid var(--rule-strong-color);
    color: var(--ink-2);
  }
</style>
