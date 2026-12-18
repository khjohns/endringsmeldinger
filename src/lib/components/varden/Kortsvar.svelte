<!--
  To korte svar på et spørsmål med virkning, som knapperad (#3016, #3018). I et svar lagt til står
  et tredje svar, «Ikke omtalt», om at svaret ikke sier noe om spørsmålet (`taus`, VS-U119, #3082).
-->
<script lang="ts">
  import Knapperad from './Knapperad.svelte';
  import { LEGG_TIL } from './tekster';

  let {
    navn,
    spoersmaal,
    valg,
    verdi = $bindable(null),
    taus = $bindable(false),
    lagtTil,
    feil = null,
    beskrevetAv,
  }: {
    navn: string;
    spoersmaal: string;
    valg: { verdi: boolean; tekst: string; merke?: string; lest?: string }[];
    verdi: boolean | null;
    /** Svaret lagt til sier ikke noe om spørsmålet. */
    taus?: boolean;
    lagtTil: boolean;
    feil?: string | null;
    beskrevetAv?: string;
  } = $props();
</script>

{#if lagtTil}
  <Knapperad
    {navn}
    {spoersmaal}
    {beskrevetAv}
    valg={[...valg, { verdi: 'taus' as const, tekst: LEGG_TIL.ikkeOmtalt }]}
    bind:verdi={
      () => (taus ? 'taus' : verdi),
      (x) => {
        taus = x === 'taus';
        verdi = x === 'taus' ? null : x;
      }
    }
    {feil}
  />
{:else}
  <Knapperad {navn} {spoersmaal} {beskrevetAv} {valg} bind:verdi {feil} />
{/if}
