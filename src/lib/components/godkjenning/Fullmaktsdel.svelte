<!-- «Du må ha fullmakt til», med det beløpet er regnet av (U-8 i BF-56). -->
<script lang="ts">
  import Endretmerke from './Endretmerke.svelte';
  import type { Fullmaktsvisning } from './fullmakten.ts';
  import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';

  let {
    visning,
    id,
    foer = null,
    avvist = false,
    nivaa = 2,
    overskrift = $bindable(null),
  }: {
    visning: Fullmaktsvisning;
    /** ID-en til overskriften. */
    id?: string;
    /** Fullmakten før endringen: den godkjenneren bekreftet, eller den fra da brevet ble lagt fram. */
    foer?: string | null;
    /** Godkjenningen ble avvist fordi fullmakten ble endret mens godkjenneren leste. */
    avvist?: boolean;
    /** Nivået på overskriften. */
    nivaa?: 2 | 3;
    overskrift?: HTMLElement | null;
  } = $props();
</script>

<svelte:element this={`h${nivaa}`} {id} class="overskrift" tabindex="-1" bind:this={overskrift}>
  {visning.overskrift}{#if foer}<Endretmerke />{/if}
</svelte:element>
{#if visning.stort}<p class="stort">{visning.stort}</p>{/if}
{#if foer}
  <p class="foer">{T.foer(foer)}</p>
  <p class="hvorfor" role={avvist ? 'alert' : undefined}>
    {avvist ? T.ikkeSendtEndret : T.endretSidenFramlegging}
  </p>
{/if}
{#each visning.forklaringer as f, i (i)}<p class="dempet">{f}</p>{/each}
{#if visning.linjer.length}
  <dl>
    {#each visning.linjer as l, i (i)}
      <div>
        <dt>{l.navn}<small>{l.under}</small></dt>
        <dd>{l.beloep}</dd>
      </div>
    {/each}
    {#if visning.linjer.length > 1}
      <div class="sum">
        <dt>{T.sum}</dt>
        <dd>{visning.stort}</dd>
      </div>
    {/if}
  </dl>
{/if}

<style>
  .overskrift {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-2);
    font-size: 16px;
    font-weight: 600;
  }
  .overskrift:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .stort {
    font-size: 24px;
    font-weight: 700;
    line-height: 1.35;
    letter-spacing: var(--sperring-24);
  }
  .dempet,
  .foer {
    color: var(--ink-2);
    font-size: 14px;
  }
  .hvorfor {
    margin-block: var(--spacing-2);
    font-size: 14px;
  }
  dl {
    margin-top: var(--spacing-3);
    font-size: 14px;
  }
  dl > div {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--spacing-4);
    padding-block: var(--spacing-2);
    border-top: var(--rule);
  }
  small {
    display: block;
    color: var(--ink-3);
    font-size: 12px;
  }
  dd {
    font-weight: 500;
    white-space: nowrap;
  }
  .sum {
    font-weight: 600;
  }
</style>
