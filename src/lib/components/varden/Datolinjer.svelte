<!--
  Datoene under et brev i tråden på siden for et krav: datoen TE oppgir og avstanden til varselet
  under brevet med varselet (U-8 i BF-44 og BF-45, uten vurdering av fristen, MM-U50), og
  akseptfristen over handlingene ved byggherrens svar (U-11, HF-U23 punkt 4).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Brevet, OppgittDato } from './lesing';
  import { TRAADEN, kalenderdager } from './tekster';

  let {
    b,
    klar,
    varselbrev,
    akseptfrist,
    etterKlar,
    aapen = true,
  }: {
    b: Brevet;
    /** Datoen TE oppgir for når TE ble klar over forholdet (`klarOverForholdet`). */
    klar: OppgittDato | null;
    /** Brevet med varselet, som datoen står under. */
    varselbrev: string | null;
    /** Akseptfristen i svaret, med brevet (`akseptfristen`). */
    akseptfrist: { brev: string; dato: string } | null;
    /** Linjene under datoen for forholdet og over akseptfristen, som datoen etter § 34.1.3. */
    etterKlar?: Snippet;
    /** Brevet er åpent i tråden. En lukket rad viser bare akseptfristen og handlingene. */
    aapen?: boolean;
  } = $props();
</script>

{#if aapen && klar && varselbrev === b.id}
  <p class="datolinje">
    {TRAADEN.klarOver(klar.dato, klar.brev, kalenderdager(klar.dato, b.sendt ?? b.registrert))}
  </p>
{/if}
{@render etterKlar?.()}
{#if akseptfrist?.brev === b.id}
  <p class="akseptfrist">{TRAADEN.akseptfrist(akseptfrist.dato)}</p>
{/if}

<style>
  .datolinje {
    font-size: 14px;
    color: var(--ink-2);
  }
  .akseptfrist {
    padding-top: var(--spacing-1);
    font-size: 14px;
    font-weight: 500;
    color: var(--ink);
  }
</style>
