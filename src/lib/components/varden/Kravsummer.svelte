<!--
  Summene, anslaget og fordelingen på PNS under punktene i TEs krav om vederlagsjustering
  (U-5 i BF-14, #2698). Står bare i vederlaget (U-2 i BF-45), i `etterPunktene` i `Kravpunkter`.
-->
<script lang="ts">
  import { kroner } from '#kjerne/frosset/tekst.ts';
  import { KRAVSKJEMA } from './tekster';
  import { PNS_GRENSE } from './vederlagskrav';

  let {
    faste,
    anslag,
    pns,
    pnsOver,
    forklaringer,
  }: {
    /** Summen av de faste beløpene, eller `null` når ingen post har fast sum (#2698). */
    faste: number | null;
    anslag: number;
    pns: { pns: string; faste: number; anslag: number }[];
    pnsOver: string[];
    forklaringer: { tilbud: string | null; regel: string | null; trekk: string | null };
  } = $props();
</script>

<!-- Lista står også uten rader, så den leses opp når den første summen kommer. -->
<dl class="summer" class:tom={faste === null} aria-live="polite">
  {#if faste !== null}
    <div class="faste">
      <dt>{KRAVSKJEMA.fasteBeloep}</dt>
      <dd>{kroner(faste)}</dd>
    </div>
  {/if}
</dl>
{#if forklaringer.tilbud}<p class="virkning">{forklaringer.tilbud}</p>{/if}
<dl class="summer anslag" class:tom={!anslag} aria-live="polite">
  {#if anslag}
    <div>
      <dt>{KRAVSKJEMA.anslagIkkeKrevd}</dt>
      <dd>{kroner(anslag)}</dd>
    </div>
  {/if}
</dl>
{#if forklaringer.regel}<p class="virkning">{forklaringer.regel}</p>{/if}
{#if forklaringer.trekk}<p class="virkning">{forklaringer.trekk}</p>{/if}
{#if pns.length}
  <div class="pns">
    <h3>{KRAVSKJEMA.fordelingPns}</h3>
    <dl>
      {#each pns as r (r.pns)}
        <div>
          <dt>{KRAVSKJEMA.pns} {r.pns}</dt>
          <dd>{KRAVSKJEMA.pnsRad(r.faste, r.anslag)}</dd>
        </div>
      {/each}
    </dl>
    {#if pnsOver.length}<p class="dempet">{KRAVSKJEMA.pnsOver(pnsOver, PNS_GRENSE)}</p>{/if}
  </div>
{/if}

<style>
  .summer,
  .pns {
    padding: var(--spacing-4) var(--spacing-5);
    border-top: var(--rule);
  }
  h3 {
    font-size: 14px;
    font-weight: 600;
    margin-bottom: var(--spacing-2);
  }
  .dempet {
    color: var(--ink-3);
    font-size: 12px;
  }
  dd {
    font-variant-numeric: tabular-nums;
  }
  .summer {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
    margin: 0;
  }
  .summer div,
  .pns dl div {
    display: flex;
    justify-content: space-between;
    gap: var(--spacing-3);
    font-size: 14px;
  }
  .summer.tom {
    padding: 0;
    border-top: 0;
  }
  .summer .faste {
    align-items: baseline;
    flex-wrap: wrap;
    font-weight: 600;
  }
  .faste dd {
    font-size: 20px;
    letter-spacing: var(--sperring-20);
  }
  .summer dd,
  .pns dd {
    margin: 0;
    white-space: nowrap;
  }
  .pns dl {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
    margin: 0 0 var(--spacing-2);
  }

  :global(.formdrakt) :is(.summer, .pns) {
    padding-inline: 0;
  }
  :global(.formdrakt) h3 {
    font-size: 16px;
  }
  :global(.formdrakt) .dempet {
    font-size: 14px;
  }
  :global(.formdrakt) .summer:not(.tom) {
    padding: var(--spacing-4) 0 var(--spacing-2);
  }
  :global(.formdrakt) .summer div,
  :global(.formdrakt) .pns dl div {
    align-items: baseline;
    flex-wrap: wrap;
    row-gap: var(--spacing-1);
  }
  :global(.formdrakt) dd {
    margin-left: auto;
    text-align: right;
    white-space: normal;
    overflow-wrap: anywhere;
    font-weight: 600;
  }
  :global(.formdrakt) .faste {
    font-size: 16px;
  }
  :global(.formdrakt) .faste dd {
    font-size: 24px;
    font-weight: 700;
    letter-spacing: var(--sperring-24);
  }
  :global(.formdrakt) .anslag dt {
    font-weight: 600;
  }
  :global(.formdrakt) .anslag dd {
    font-size: 16px;
  }
  .virkning {
    font-size: 14px;
    color: var(--ink-2);
    margin: 0 0 var(--spacing-4);
  }
</style>
