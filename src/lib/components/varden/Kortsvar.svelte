<!--
  To korte svar på om et varsel kom i tide, som knapperad (#3016, #3018), med byggherrens tidligere
  innsigelse over (`TidligereInnsigelse`, #3454). Gjentar svaret innsigelsen, står en lenke som gir den
  opp, i stedet for spørsmålet (`system.md`, «Normalsvaret er en setning, unntaket en lenke»). Lenker til
  spørsmålet peker på `navn` i begge tilfellene. Under svaret står det når det gir opp innsigelsen.
-->
<script lang="ts">
  import { innsigelsenSomHindrer } from '#lib/kjernesak/innsigelser.ts';
  import { gjentarInnsigelsen, innsigelsenSomGisOpp, type Innsigelsesvisning } from './innsigelser';
  import Knapp from './Knapp.svelte';
  import Knapperad from './Knapperad.svelte';
  import { SKJEMA } from './tekster';
  import TidligereInnsigelse from './TidligereInnsigelse.svelte';

  let {
    navn,
    spoersmaal,
    valg,
    verdi = $bindable(null),
    innsigelsene = [],
    overskrift,
    tittel = null,
    valgfri = false,
    hjelp,
    feil = null,
    beskrevetAv,
  }: {
    navn: string;
    spoersmaal: string;
    /** `verdi` er om varselet kom i tide. */
    valg: { verdi: boolean; tekst: string }[];
    verdi: boolean | null;
    innsigelsene?: readonly Innsigelsesvisning[];
    /**
     * Id-en til overskriften med kravposten eller varselet. Den beskriver lenken sammen med teksten, så flere
     * like lenker skilles for skjermleseren (#3338).
     */
    overskrift: string;
    /** Navnet på varselet foran innsigelsen, når spørsmålet ikke har en egen overskrift. */
    tittel?: string | null;
    valgfri?: boolean;
    hjelp?: string;
    feil?: string | null;
    beskrevetAv?: string;
  } = $props();

  const hindrer = $derived(innsigelsenSomHindrer(innsigelsene));
  const staar = $derived(hindrer?.utfall === 'staar' ? hindrer : null);
  const standpunktet = $derived(`${navn}-standpunkt`);
  const beskrivelsen = $derived(
    [innsigelsene.length ? standpunktet : undefined, beskrevetAv].filter(Boolean).join(' ') ||
      undefined
  );
</script>

{#if gjentarInnsigelsen(innsigelsene)}
  <div id={navn} class="gjentas">
    <TidligereInnsigelse
      id={standpunktet}
      {innsigelsene}
      {tittel}
      svaret={verdi === true ? SKJEMA.girOppInnsigelsen : SKJEMA.gjentarInnsigelsen}
    />
    <Knapp
      variant="lenke"
      iFlukt
      aria-describedby={`${overskrift} ${standpunktet}`}
      onclick={() => (verdi = verdi !== true)}
      >{verdi === true ? SKJEMA.gjentaInnsigelsenKnapp : SKJEMA.girOppInnsigelsenKnapp}</Knapp
    >
  </div>
{:else}
  <TidligereInnsigelse id={standpunktet} {innsigelsene} {tittel} />
  <Knapperad
    {navn}
    {spoersmaal}
    beskrevetAv={beskrivelsen}
    {valgfri}
    {hjelp}
    valg={[
      ...valg.map((v) => (staar && !v.verdi ? { ...v, merke: LEGG_TIL.somI(staar.brev) } : v)),
      ...(kanTie ? [IKKE_OMTALT] : []),
    ]}
    bind:verdi={
      () => (taus ? 'taus' : verdi),
      (x) => {
        taus = x === 'taus';
        verdi = x === 'taus' ? null : x;
      }
    }
    {feil}
  >
    <!-- Den levende regionen står fra start, så teksten leses opp når den kommer. -->
    <div aria-live="polite">
      {#if innsigelsenSomGisOpp(verdi, innsigelsene)}<p class="gir-opp">
          {SKJEMA.girOppInnsigelsen}
        </p>{/if}
    </div>
  </Knapperad>
{/if}

<style>
  .gjentas {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-1);
  }
  .gir-opp {
    margin: var(--spacing-2) 0 0;
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
