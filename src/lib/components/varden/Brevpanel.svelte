<!--
  Brevet slik det ble sendt, ved siden av brevtråden (U-16 i BF-44, prototypen
  `vederlagsoversikt.html` i oppsett B). I høyre kolonne står rammen fast og slutter i vinduet,
  så brevet ruller i den over linja «Sendt herfra …». Under 1181 px står brevet i raden.
-->
<script lang="ts">
  import Brev from './Brev.svelte';
  import type { Journalrad } from '#kjerne/typer.ts';
  import { sendtBrevhode, type Brevet } from './lesing';
  import { MOTTATT, TRAADEN, brevtittel, dato } from './tekster';

  let {
    brev,
    journal,
    iRaden = false,
  }: {
    /** Brevet med teksten slik den ble frosset. Et registrert brev har ingen, og vises ikke. */
    brev: Brevet;
    journal: Journalrad[];
    /** Brevet står i raden i tråden, under 1181 px. */
    iRaden?: boolean;
  } = $props();
  const uid = $props.id();
</script>

{#if brev.avsnitt}
  <!-- Rammen i høyre kolonne kan rulles, så den kan få fokus med tastaturet (WCAG 2.1.1). I raden
       ruller den ikke. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <section
    class="brevpanel"
    class:iRaden
    tabindex={iRaden ? undefined : 0}
    aria-labelledby={iRaden ? undefined : `${uid}-tittel`}
    aria-label={iRaden ? TRAADEN.brevetSomSendt(brev) : undefined}
    data-brevpanel={brev.id}
  >
    {#if !iRaden}
      <div class="hode">
        <h2 id={`${uid}-tittel`}>{TRAADEN.brevet}</h2>
        {#if brev.nummer !== null}<span>{TRAADEN.nummer(brev.nummer)}</span>{/if}
      </div>
    {/if}
    <Brev
      avsender={brev.avsender}
      brevhode={sendtBrevhode(brev, journal)}
      rammetekst={brev.rammetekst}
      merking={brev.merking}
      deresRef={brev.deresRef}
      dato={dato(brev.registrert)}
      tittel={brevtittel(brev)}
      avsnitt={brev.avsnitt}
      sendt={brev.registrert}
      ramme={iRaden ? 'rad' : 'rullende'}
    >
      {#snippet fot()}{MOTTATT.sendt(brev.registrert)}{/snippet}
    </Brev>
  </section>
{/if}

<style>
  .brevpanel {
    position: sticky;
    top: var(--spacing-6);
    max-height: calc(100dvh - 2 * var(--spacing-6));
    overflow: auto;
    background: var(--surface);
    border: var(--rule);
    box-shadow: var(--overlay-shadow-sm);
  }
  .brevpanel:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .hode {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--spacing-1) var(--spacing-4);
    padding: var(--spacing-4) var(--spacing-6) 0;
    font-size: 12px;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }
  h2 {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  /* I raden står brevet innfelt i tråden, uten egen ramme, og ruller med siden. */
  .brevpanel.iRaden {
    position: static;
    max-height: none;
    overflow: visible;
    background: var(--surface-inset);
    border: 0;
    border-radius: var(--r-innfelt);
  }
  @media (min-width: 1181px) {
    :global(.sporlesing) .brevpanel:not(.iRaden) {
      border: 0;
      background: transparent;
      box-shadow: none;
    }
    :global(.sporlesing) .hode {
      padding: 0 0 18px;
    }
  }
</style>
