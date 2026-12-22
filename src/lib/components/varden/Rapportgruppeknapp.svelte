<!--
  Knappen som åpner og lukker en gruppe i rapporten (U-2 i BF-53). Radene har ID-en
  `gruppe-<gruppen>`. Forelderen gir knappen bredden og treffflaten.
-->
<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import type { Rapportgruppe } from '#kjerne/utledning/rapport.ts';
  import { GRUPPENES_NAVN } from '#lib/kontroll/rapport.ts';

  let {
    gruppe,
    aapen,
    veksle,
  }: {
    gruppe: Rapportgruppe;
    aapen: boolean;
    veksle: (gruppe: Rapportgruppe) => void;
  } = $props();
</script>

<button
  type="button"
  aria-expanded={aapen}
  aria-controls="gruppe-{gruppe}"
  onclick={() => veksle(gruppe)}
  ><ChevronRight size={16} aria-hidden="true" />{GRUPPENES_NAVN[gruppe]}</button
>

<style>
  button {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-2);
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }
  button:hover {
    color: var(--brand);
  }
  button :global(svg) {
    flex: none;
    transition: rotate 140ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  button[aria-expanded='true'] :global(svg) {
    rotate: 90deg;
  }
  button:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    button :global(svg) {
      transition: none;
    }
  }
</style>
