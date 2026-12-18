<!--
  Datoene under et brev i tråden på siden for et krav: linjene fra siden, som datoen etter § 34.1.3,
  og akseptfristen over handlingene ved byggherrens svar (U-11, HF-U23 punkt 4). Datoen TE ble klar
  over forholdet står ikke i tråden (#3108).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Brevet } from './lesing';
  import { TRAADEN } from './tekster';

  let {
    b,
    akseptfrist,
    foerFristen,
  }: {
    b: Brevet;
    /** Akseptfristen i svaret, med brevet (`akseptfristen`). */
    akseptfrist: { brev: string; dato: string } | null;
    /** Linjene over akseptfristen, som datoen etter § 34.1.3. */
    foerFristen?: Snippet;
  } = $props();
</script>

{@render foerFristen?.()}
{#if akseptfrist?.brev === b.id}
  <p class="akseptfrist">{TRAADEN.akseptfrist(akseptfrist.dato)}</p>
{/if}

<style>
  .akseptfrist {
    padding-top: var(--spacing-1);
    font-size: 14px;
    font-weight: 500;
    color: var(--ink);
  }
</style>
