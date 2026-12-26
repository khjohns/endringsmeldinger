<!--
  Datoene ved spørsmålet om varselet i svarskjemaene, som rader med
  navn, dato og kilde, og summen i kalenderdager (`system.md`, «Datoene ved varselet står som
  rader», #3016, #3018).
  Byggherren vurderer selv om varselet kom i tide.
-->
<script lang="ts" module>
  export interface Datorad {
    navn: string;
    /** Datoen skrevet ut, eller summen i kalenderdager når `sum` er satt. */
    verdi: string;
    kilde?: string;
    sum?: boolean;
    /** Raden står bare når støttekortet ved siden av skjemaet ikke vises (U-9 i BF-48). */
    bareSmal?: boolean;
  }
</script>

<script lang="ts">
  let { rader, id }: { rader: readonly Datorad[]; id?: string } = $props();
</script>

<dl
  class="datorader"
  class:med-kilde={rader.some((r) => r.kilde)}
  class:bare-smal={rader.every((r) => r.bareSmal)}
  {id}
>
  <!-- To varsler kan ha like rader. -->
  {#each rader as r, i (i)}
    <div class="rad" class:bare-smal={r.bareSmal}>
      <dt>{r.navn}</dt>
      <dd class:sum={r.sum}>{r.verdi}</dd>
      {#if r.kilde}<dd class="kilde">{r.kilde}</dd>{/if}
    </div>
  {/each}
</dl>

<style>
  .datorader {
    display: grid;
    grid-template-columns: minmax(min-content, max-content) minmax(min-content, 1fr);
    gap: var(--spacing-1) var(--spacing-5);
    margin: 0;
    padding: var(--spacing-3) var(--spacing-4);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
    font-size: 14px;
  }
  .med-kilde {
    grid-template-columns: minmax(min-content, max-content) max-content minmax(min-content, 1fr);
  }
  .rad {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
  }
  dt {
    color: var(--ink-3);
  }
  dd {
    margin: 0;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .kilde {
    white-space: normal;
    color: var(--ink-4);
  }
  .sum {
    font-weight: 600;
    color: var(--ink);
  }
  .bare-smal {
    display: none;
  }
  @media (max-width: 1180px) {
    .bare-smal {
      display: grid;
    }
  }
  /* På smal skjerm står kilden under datoen. */
  @media (max-width: 480px) {
    .med-kilde {
      grid-template-columns: minmax(min-content, max-content) minmax(min-content, 1fr);
    }
    dt {
      grid-row: span 2;
    }
    .kilde {
      grid-column: 2;
    }
  }
</style>
