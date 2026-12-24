<!--
  Kvitteringen etter sending (#2188 punkt 4). Brevet og tidspunktet leses fra journalen. Meldingen
  står over arket, og leveringen til Catenda står i den (U-4 og D-3 i BF-01, #3386).
-->
<script lang="ts">
  import Brev from './Brev.svelte';
  import Melding from './Melding.svelte';
  import Tilbakelenke from './Tilbakelenke.svelte';
  import Sendtstempel from './Sendtstempel.svelte';
  import Stansetlevering from './Stansetlevering.svelte';
  import type { Journalrad } from '#kjerne/typer.ts';
  import { delt } from './meldingstekst';
  import { sendtBrevhode, type Brevet, type Leveringen } from './lesing';
  import { BREVKONTROLL, LEVERINGEN, MOTTATT, dato } from './tekster';

  let {
    brev,
    levering,
    journal,
    tekst,
    ontilbake,
  }: {
    brev: Brevet;
    /** Leveringen av brevet. Mangler den, som i demoruta, står ingenting om leveringen. */
    levering?: Leveringen;
    journal: Journalrad[];
    tekst: string;
    ontilbake: () => void;
  } = $props();
  const resten = $derived(delt(tekst).resten);
</script>

<div class="kvittering">
  <div class="tilbake">
    <Tilbakelenke onclick={ontilbake}>{BREVKONTROLL.tilbake(MOTTATT.saken)}</Tilbakelenke>
    <Sendtstempel sendt={brev.registrert} />
  </div>
  <!-- Sakskonteksten henter leveringen mens brevet venter på den, og endringen leses opp (#2856). -->
  <div role="status" aria-live="polite" data-leveringen tabindex="-1">
    {#if levering?.stanset}
      <!-- Meldingen sier selv at brevet er sendt, så bare resten av kvitteringen står. -->
      <Stansetlevering
        >{#if resten}<p>{resten}</p>{/if}</Stansetlevering
      >
    {:else}
      <!-- Uten overskrift til kvitteringene over saken også får den (#3386). -->
      <Melding art="kvittering" levende={false}>
        <p>{tekst}</p>
        {#if levering}
          <p>{levering.levert ? LEVERINGEN.levert(levering.levert) : LEVERINGEN.ikkeBekreftet}</p>
        {/if}
      </Melding>
    {/if}
  </div>
  <Brev
    avsender={brev.avsender}
    brevhode={sendtBrevhode(brev, journal)}
    rammetekst={brev.rammetekst}
    blankettramme={brev.blankettramme}
    merking={brev.merking}
    deresRef={brev.deresRef}
    dato={dato(brev.registrert)}
    tittel={brev.brevtittel ?? ''}
    avsnitt={brev.avsnitt ?? []}
  />
</div>

<style>
  .kvittering {
    --meldingsflate: var(--surface);
    max-width: var(--varden-ark);
    display: grid;
    gap: var(--spacing-3);
  }

  [data-leveringen]:focus {
    outline: none;
  }

  .tilbake {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-2);
  }
</style>
