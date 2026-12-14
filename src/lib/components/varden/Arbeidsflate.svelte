<!--
  Arbeidet i sporet (Varden, prinsipp 8): hovedkolonnen med det brukeren gjør nå, og høyre
  kolonne med det som støtter arbeidet. Visningen er handlingsorientert, så den har ingen
  egen overskrift over arbeidet (oppdragsgiver 29.10, #1391). Kolonnene er de to arkene i
  rammen (system.md, «Sidene i saken har én ramme», U-16 i BF-44): høyre kolonne har brevet
  som leses, eller kortet øverst til venstre. En arbeidsrad over begge kolonnene følger
  rullingen, unntatt på 640 px og smalere. På 1180 px og smalere legger høyre kolonne seg
  under arbeidet.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    leser = false,
    sporlesing = false,
    rad,
    hoved,
    hoeyre,
  }: {
    /** Et brev leses i høyre kolonne. */
    leser?: boolean;
    /** Egen luft rundt brevtråden og arket ved lesing av et spor. */
    sporlesing?: boolean;
    /** Arbeidsraden over begge kolonnene, med status og primærhandling. */
    rad?: Snippet;
    hoved: Snippet;
    hoeyre?: Snippet;
  } = $props();

  // Høyden på arbeidsraden, så høyre kolonne kan følge rullingen rett under den.
  let radEl = $state<HTMLElement | null>(null);
  let radhoeyde = $state(0);
  $effect(() => {
    if (!radEl) return;
    const el = radEl;
    radhoeyde = el.offsetHeight;
    if (typeof ResizeObserver !== 'function') return;
    const maal = new ResizeObserver(() => (radhoeyde = el.offsetHeight));
    maal.observe(el);
    return () => maal.disconnect();
  });
</script>

<div
  class="flate"
  class:tospaltet={!!hoeyre}
  class:sporlesing
  class:leser
  style:--radhoeyde={rad ? `${radhoeyde}px` : undefined}
>
  {#if rad}<div class="rad" bind:this={radEl}>{@render rad()}</div>{/if}
  <div class="hoved">{@render hoved()}</div>
  {#if hoeyre}
    <div class="hoeyre">{@render hoeyre()}</div>
  {/if}
</div>

<style>
  .flate {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, var(--varden-ark)));
    justify-content: center;
    gap: var(--spacing-6);
    align-items: start;
  }
  /* Raden står over begge kolonnene og følger rullingen, med flaten bak seg. */
  .rad {
    grid-column: 1 / -1;
    position: sticky;
    top: 0;
    z-index: 2;
    margin: calc(-1 * var(--spacing-3)) 0;
    padding: var(--spacing-3) 0;
    background: var(--canvas);
  }
  .hoved {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
  }
  /* Høyre kolonne er like høy som arbeidet, så panelet i den kan følge rullingen. */
  .hoeyre {
    align-self: stretch;
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
    min-width: 0;
  }
  /* Kortet står øverst til venstre i det høyre arket, og plassen til høyre for det står tom. */
  @media (min-width: 1181px) {
    .tospaltet {
      column-gap: var(--spacing-12);
    }
    .sporlesing {
      column-gap: var(--varden-sporrom);
    }
  }
  .sporlesing .hoved > :global(.kort:not(:first-child)) {
    border: 0;
    border-top: var(--rule);
    border-radius: 0;
  }
  /* Uten ramme følger innholdet i seksjonen samme akse som overskriften over den. */
  .sporlesing .hoved > :global(.kort:not(:first-child) > *) {
    padding-inline: 0;
  }
  @media (min-width: 1181px) {
    .flate:not(.leser) > .hoeyre {
      justify-self: start;
      width: min(100%, var(--varden-skjemapanel));
    }
  }
  /* På smal skjerm ville raden dekket nesten en tredjedel av skjermen, så den ligger fast
     (oppdragsgiver 07.11, PR 1650). */
  @media (max-width: 640px) {
    .rad {
      position: static;
    }
  }
  @media (max-width: 1180px) {
    .flate {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  /* `kolonnegruppe`: et element i høyre kolonne som samler kort, som tidslinja som følger
     rullingen i skjemaet for ny sak. Kortene i det står som kortene rett i kolonnen. */
  :global(.formdrakt) > .flate:not(.leser) > .hoeyre > :global(.kort),
  :global(.formdrakt) > .flate:not(.leser) > .hoeyre > :global(.kolonnegruppe) > :global(.kort) {
    border: 0;
    background: transparent;
    border-top: var(--rule);
    border-radius: 0;
  }
  @media (min-width: 1181px) {
    :global(.formdrakt) > .flate:not(.leser) {
      grid-template-columns: minmax(0, 1fr) var(--varden-kravpanel);
      column-gap: var(--varden-sporrom);
    }
  }
</style>
