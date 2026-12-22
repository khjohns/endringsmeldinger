<!--
  Verdiene i en celle i rapporten, med linjene under og stolpen (U-7, U-8 og U-13 i BF-53).
  Tabellen og lista på smal skjerm viser de samme cellene.
-->
<script lang="ts">
  import type { Verdi } from './rapporten';

  let {
    verdier,
    stolpe = true,
    merknad = null,
  }: {
    verdier: Verdi[];
    stolpe?: boolean;
    /** Hva feltet er i utvalget bak et nøkkeltall (T-3). */
    merknad?: string | null;
  } = $props();
</script>

{#each verdier as v, i (i)}
  <span class="verdi" class:dempet={v.dempet} class:liten={v.liten}>{v.tekst}</span>
  {#if stolpe && v.stolpe}
    <span class="stolpe" style:width="{v.stolpe}%" aria-hidden="true"></span>
  {/if}
  {#each v.linjer as l, j (j)}
    <span class="linje {l.art ?? ''}"><span class="tekst">{l.tekst}</span></span>
  {/each}
{/each}
{#if merknad}<span class="linje viktig">{merknad}</span>{/if}

<style>
  .verdi,
  .linje,
  .stolpe {
    display: block;
  }
  .linje + .verdi {
    margin-top: var(--spacing-2);
  }
  .dempet {
    color: var(--ink-4);
  }
  .liten {
    color: var(--ink-2);
    font-size: 12px;
    font-weight: 400;
    line-height: 1.75;
  }
  .linje {
    margin-top: 1px;
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 400;
    line-height: 1.4;
    text-wrap: pretty;
  }
  .viktig {
    color: var(--ink);
    font-weight: 500;
  }
  .merke {
    margin-top: 3px;
  }
  .merke .tekst {
    display: inline-block;
    padding: 0 4px;
    border: var(--rule-strong);
    border-radius: var(--r-merke);
    color: var(--ink-2);
    font-weight: 500;
  }
  .stolpe {
    height: 4px;
    margin: 3px 0 2px auto;
    border-radius: 1px;
    background: var(--ink-2);
  }
</style>
