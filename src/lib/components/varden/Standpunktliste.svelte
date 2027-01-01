<!--
  Standpunktene i kortet «Kravet og svaret» (BF-44 U-2 og BF-45 U-3).
-->
<script lang="ts">
  import { fordelSvarene, type SvarISkjemaet } from './innsigelser';
  import Svarutfelling from './Svarutfelling.svelte';
  import type { Standpunktliste } from './svarvilkaar';
  import type { Posten } from './vederlagsoversikt';
  import { BYGGHERRENS_STANDPUNKT, standpunktlisten } from './tekster/standpunktliste';

  let {
    liste,
    nivaa,
    poster = [],
    leder = false,
    tidligere = [],
    overskrift = BYGGHERRENS_STANDPUNKT,
  }: {
    liste: Standpunktliste;
    nivaa: 'h3' | 'h4';
    poster?: readonly Posten[];
    /** Hovedlisten står i fullt blekk (skissen standpunktlisten.html). */
    leder?: boolean;
    /** Byggherrens svar om varslene før svaret i lista (VS-U178). */
    tidligere?: readonly SvarISkjemaet[];
    /** `null` når kortet har overskriften foran. */
    overskrift?: string | null;
  } = $props();

  const rader = $derived(standpunktlisten(liste, poster));
  const svarene = $derived(
    fordelSvarene(
      rader.map((r) => r.varselet),
      tidligere
    )
  );
</script>

{#if overskrift}<svelte:element this={nivaa} class="vilkaar">{overskrift}</svelte:element>{/if}
{#if rader.length}
  <dl class:leder>
    {#each rader as rad, i (i)}
      <div>
        <dt>{rad.tema}</dt>
        <dd>
          {#if rad.vilkaar}<span class="merknad">{rad.vilkaar}</span>{/if}
          <strong>{rad.standpunkt}</strong>
        </dd>
        {#if rad.merknad}<dd class="merknad">{rad.merknad}</dd>{/if}
        {#if svarene.ved[i]!.length}
          <dd class="svarene"><Svarutfelling svar={svarene.ved[i]!} vedStandpunktet /></dd>
        {/if}
      </div>
    {/each}
  </dl>
{/if}
{#each svarene.resten as svar (svar[0]!.standpunkt.id)}
  <Svarutfelling {svar} />
{/each}

<style>
  .vilkaar {
    margin-bottom: var(--spacing-2);
    font-size: 14px;
    font-weight: 600;
    color: var(--ink-3);
  }
  dt,
  dd {
    color: var(--ink-2);
  }
  .leder dt,
  .leder dd:not(.merknad) {
    color: var(--ink);
  }
  dl {
    margin-bottom: var(--spacing-2);
    font-size: 14px;
  }
  dl > div {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, max-content);
    gap: var(--spacing-1) var(--spacing-3);
    padding-block: var(--spacing-2);
    border-top: var(--rule-subtle);
    overflow-wrap: anywhere;
  }
  dd {
    margin: 0;
    max-width: 26ch;
    justify-self: end;
    text-align: end;
    font-variant-numeric: tabular-nums;
  }
  strong {
    font-weight: 600;
  }
  .merknad {
    display: block;
    font-size: 12px;
    color: var(--ink-3);
  }
  dd.merknad {
    grid-column: 1 / -1;
    max-width: none;
    justify-self: start;
    text-align: start;
  }
  dl .svarene {
    grid-column: 1 / -1;
    max-width: none;
    justify-self: stretch;
    text-align: start;
  }
  @media (max-width: 560px) {
    dl > div {
      grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    }
  }
</style>
