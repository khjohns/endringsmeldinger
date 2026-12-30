<!-- Spørsmålet om varselet med den tidligere innsigelsen over og et eventuelt frafall under. -->
<script lang="ts">
  import { innsigelsenSomGisOpp, type Innsigelsesvisning } from './innsigelser';
  import Knapperad from './Knapperad.svelte';
  import { SKJEMA } from './tekster';
  import TidligereInnsigelse from './TidligereInnsigelse.svelte';

  let {
    navn,
    spoersmaal,
    valg,
    verdi = $bindable(null),
    innsigelsene = [],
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
    /** Navnet på varselet foran innsigelsen, når spørsmålet ikke har en egen overskrift. */
    tittel?: string | null;
    valgfri?: boolean;
    hjelp?: string;
    feil?: string | null;
    beskrevetAv?: string;
  } = $props();

  const standpunktet = $derived(`${navn}-standpunkt`);
  const beskrivelsen = $derived(
    [innsigelsene.length ? standpunktet : undefined, beskrevetAv].filter(Boolean).join(' ') ||
      undefined
  );
</script>

<TidligereInnsigelse id={standpunktet} {innsigelsene} {tittel} />
<Knapperad
  {navn}
  {spoersmaal}
  beskrevetAv={beskrivelsen}
  {valgfri}
  {hjelp}
  {valg}
  bind:verdi
  {feil}
>
  <!-- Den levende regionen står fra start, så teksten leses opp når den kommer. -->
  <div aria-live="polite">
    {#if innsigelsenSomGisOpp(verdi, innsigelsene)}<p class="gir-opp">
        {SKJEMA.girOppInnsigelsen}
      </p>{/if}
  </div>
</Knapperad>

<style>
  .gir-opp {
    margin: var(--spacing-2) 0 0;
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
