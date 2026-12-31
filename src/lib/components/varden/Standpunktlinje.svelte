<!--
  Et standpunkt i panelet ved skjemaet, slik kjernen forhåndsviser brevet: vilkåret over
  standpunktet når det har et, og beløpene i tabelltall (#1465, A4). Vilkåret står én gang for
  standpunktene med samme vilkår (#2182). Brukes av `Hovedlinjer` og `Kravpunkter`.
-->
<script lang="ts">
  import type { Skjemalinje } from './svarskjema';
  import { VEDERLAGET } from './tekster';

  let { linje, forrige }: { linje: Skjemalinje; forrige?: Pick<Skjemalinje, 'vilkaar'> } = $props();

  /** Beløpene slik `kroner()` i kjernen skriver dem. */
  const BELOEP = /(−?\d{1,3}(?:\u00a0\d{3})*(?:,\d{2})?\u00a0kr)/;
  const deler = $derived(linje.tekst.split(BELOEP).map((del, i) => ({ del, beloep: i % 2 === 1 })));
</script>

{#if linje.vilkaar?.length && linje.vilkaar !== forrige?.vilkaar}<span class="vilkaar"
    >{VEDERLAGET.lagetVilkaar(linje.vilkaar, linje.heller)}</span
  >{/if}
<span
  >{#each deler as d, j (j)}{#if d.beloep}<span class="num">{d.del}</span
      >{:else}{d.del}{/if}{/each}</span
>

<style>
  .num {
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .vilkaar {
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 500;
  }
</style>
