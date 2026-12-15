<!--
  Kvitteringen etter sending (#2188 punkt 4). Brevet og tidspunktet leses fra journalen. Leveringen
  til Catenda står for seg, som på skjerm E i prototypen `bf-01-svar.html` (U-4 og D-3 i BF-01).
-->
<script lang="ts">
  import { ChevronLeft } from 'lucide-svelte';
  import Brev from './Brev.svelte';
  import Knapp from './Knapp.svelte';
  import Sendtstempel from './Sendtstempel.svelte';
  import Stansetlevering from './Stansetlevering.svelte';
  import type { Journalrad } from '#kjerne/typer.ts';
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
</script>

<div class="kvittering">
  <div class="tilbake">
    <Knapp variant="lenke" onclick={ontilbake}>
      <ChevronLeft size={16} aria-hidden="true" />{BREVKONTROLL.tilbake(MOTTATT.saken)}
    </Knapp>
    <Sendtstempel sendt={brev.registrert} />
  </div>
  <Brev
    avsender={brev.avsender}
    brevhode={sendtBrevhode(brev, journal)}
    rammetekst={brev.rammetekst}
    merking={brev.merking}
    deresRef={brev.deresRef}
    dato={dato(brev.registrert)}
    tittel={brev.brevtittel ?? ''}
    avsnitt={brev.avsnitt ?? []}
  />
  <p role="status">{tekst}</p>
  <!-- Sakskonteksten henter leveringen mens brevet venter på den, og endringen leses opp (#2856). -->
  <div aria-live="polite" data-leveringen>
    {#if levering?.stanset}
      <Stansetlevering />
    {:else if levering}
      <div class="levering">
        <p><strong>{LEVERINGEN.overskrift}</strong></p>
        <p>{levering.levert ? LEVERINGEN.levert(levering.levert) : LEVERINGEN.ikkeBekreftet}</p>
      </div>
    {/if}
  </div>
</div>

<style>
  .kvittering {
    max-width: var(--varden-ark);
    display: grid;
    gap: var(--spacing-3);
  }

  .tilbake {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-2);
  }

  p {
    color: var(--ink-2);
    font-size: 14px;
  }

  .levering p + p {
    margin-top: var(--spacing-1);
  }
</style>
