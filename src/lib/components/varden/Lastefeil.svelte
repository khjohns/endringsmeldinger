<!--
  Innholdet kunne ikke hentes: tittelen, forklaringen, «Prøv igjen» og klokkeslettet for siste forsøk
  (system.md, «Meldingene har tre former»). Meldingen er hele siden eller hele listen, så handlingen er en knapp.
-->
<script lang="ts">
  import Knapp from './Knapp.svelte';
  import { SAKEN } from './tekster';

  let {
    tittel,
    forklaring,
    onproevIgjen,
    lenke,
    nivaa = 2,
    ramme = true,
  }: {
    tittel: string;
    forklaring: string;
    /** Uten den hjelper det ikke å prøve igjen, og klokkeslettet står ikke. */
    onproevIgjen?: () => unknown;
    lenke?: { tekst: string; href: string };
    /** Nivået på overskriften. 1 når meldingen er hele siden. */
    nivaa?: 1 | 2;
    /** `false` når meldingen står i et kort som har rammen fra før. */
    ramme?: boolean;
  } = $props();

  let proever = $state(false);
  let sistForsoekt = $state(new Date().toISOString());

  async function proev() {
    proever = true;
    try {
      await onproevIgjen?.();
    } finally {
      proever = false;
      sistForsoekt = new Date().toISOString();
    }
  }
</script>

<div class="lastefeil" class:ramme role="alert">
  <svelte:element this={`h${nivaa}`} class="tittel">{tittel}</svelte:element>
  <p>{forklaring}</p>
  {#if onproevIgjen || lenke}
    <div class="handlinger">
      {#if onproevIgjen}<Knapp opptatt={proever} onclick={proev}
          >{proever ? SAKEN.proever : SAKEN.proevIgjen}</Knapp
        >{/if}
      {#if lenke}<Knapp variant="lenke" iFlukt href={lenke.href}>{lenke.tekst}</Knapp>{/if}
    </div>
  {/if}
  {#if onproevIgjen && !proever}
    <p class="sist-forsoekt">{SAKEN.sistForsoekt(sistForsoekt)}</p>
  {/if}
</div>

<style>
  /* `--lastefeil-luft` settes av et kort med egen luft. */
  .lastefeil {
    padding: var(--lastefeil-luft, var(--spacing-6) var(--spacing-8));
  }
  .ramme {
    border: var(--rule);
    border-radius: var(--r-kort);
    background: var(--surface);
  }
  .tittel {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: var(--sperring-20);
  }
  p {
    max-width: 56ch;
    margin-top: var(--spacing-2);
    color: var(--ink-2);
  }
  .handlinger {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-4);
    margin-top: var(--spacing-4);
  }
  .sist-forsoekt {
    max-width: none;
    margin-top: var(--spacing-4);
    padding-top: var(--spacing-3);
    border-top: var(--rule);
    color: var(--ink-3);
    font-size: 12px;
  }
  @media (max-width: 560px) {
    .lastefeil {
      padding: var(--lastefeil-luft, var(--spacing-5));
    }
  }
</style>
