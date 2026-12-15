<!--
  Hovedlinjene i brevet (Varden, skjerm B): standpunktene og beløpene slik kjernen
  forhåndsviser brevet, i brevets rekkefølge og med laget. Alternative beløp summeres ikke.
  Lista er en `aria-live`-region, så en endret linje leses opp. Skjemaet for ny sak og datobrevene
  bruker panelet med egen tittel (BF-05, F-1). Et panel med punkter som lenker til skjemaet, er
  `Kravpunkter` (#2947).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Skjemalinje } from './svarskjema';
  import Standpunktlinje from './Standpunktlinje.svelte';
  import { HOVEDLINJER } from './tekster';

  let {
    linjer,
    alternativer,
    handling,
    tittel = HOVEDLINJER.tittel,
    tom = HOVEDLINJER.tom,
  }: {
    linjer: readonly Skjemalinje[];
    /** Svaret har beløp i mer enn ett lag. */
    alternativer: boolean;
    /** Primærhandlingen. Uten den har panelet ingen bunn. */
    handling?: Snippet;
    tittel?: string;
    /** Teksten før det finnes en linje. */
    tom?: string;
  } = $props();
  const uid = $props.id();
</script>

<section class="kort" aria-labelledby={`${uid}-hovedlinjer-tittel`}>
  <h2 class="hode" id={`${uid}-hovedlinjer-tittel`}>{tittel}</h2>
  <div class="linjer" aria-live="polite">
    {#if linjer.length}
      <ul>
        {#each linjer as l, i (i)}
          <li>
            <Standpunktlinje linje={l} forrige={linjer[i - 1]} />
          </li>
        {/each}
      </ul>
      {#if alternativer}<p class="merknad">{HOVEDLINJER.alternativer}</p>{/if}
    {:else}
      <p class="merknad">{tom}</p>
    {/if}
  </div>
  {#if handling}<div class="bunn">{@render handling()}</div>{/if}
</section>

<style>
  .kort {
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
  }
  .hode {
    padding: var(--spacing-4) var(--spacing-5);
    border-bottom: var(--rule);
    font-size: 16px;
    font-weight: 600;
  }
  .linjer {
    padding: var(--spacing-4) var(--spacing-5);
  }
  ul {
    display: flex;
    flex-direction: column;
  }
  li {
    display: flex;
    flex-direction: column;
    padding: var(--spacing-2) 0;
    border-bottom: var(--rule-subtle);
    font-size: 14px;
  }
  li:last-child {
    border-bottom: 0;
  }
  .merknad {
    color: var(--ink-3);
    font-size: 14px;
    margin-top: var(--spacing-2);
  }
  .bunn {
    padding: var(--spacing-4) var(--spacing-5) var(--spacing-5);
    border-top: var(--rule);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }

  /* I drakten står kortet uten egen ramme i `Panelramme`, og innholdet på aksen til rammen. */
  :global(.formdrakt) :is(.hode, .linjer, .bunn) {
    padding-inline: 0;
  }
  :global(.formdrakt) .hode {
    padding-top: 0;
    font-size: 20px;
    font-weight: 700;
  }
  :global(.formdrakt) .bunn {
    padding-bottom: 0;
  }
</style>
