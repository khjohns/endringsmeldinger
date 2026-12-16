<!--
  To korte svar på et spørsmål med virkning, som knapperad (#3016, #3018). I et svar lagt til står
  de som kort under hverandre med et tredje svar om at svaret ikke sier noe om spørsmålet
  (`taus`, VS-U119), fordi det tredje svaret er langt.
-->
<script lang="ts">
  import Knapperad from './Knapperad.svelte';
  import Valg from './Valg.svelte';

  let {
    navn,
    spoersmaal,
    valg,
    verdi = $bindable(null),
    taus = $bindable(false),
    lagtTil,
    tausTekst,
    feil = null,
    beskrevetAv,
    lett = false,
  }: {
    navn: string;
    spoersmaal: string;
    valg: { verdi: boolean; tekst: string }[];
    verdi: boolean | null;
    /** Svaret lagt til sier ikke noe om spørsmålet. */
    taus?: boolean;
    lagtTil: boolean;
    tausTekst: string;
    feil?: string | null;
    beskrevetAv?: string;
    /** Kortene uten ramme, i et åpent element (`Valg`). */
    lett?: boolean;
  } = $props();
</script>

{#if lagtTil}
  <Valg
    {navn}
    {spoersmaal}
    {beskrevetAv}
    valg={[...valg, { verdi: 'taus' as const, tekst: tausTekst }]}
    bind:verdi={
      () => (taus ? 'taus' : verdi),
      (x) => {
        taus = x === 'taus';
        verdi = x === 'taus' ? null : x;
      }
    }
    {feil}
    stablet
    {lett}
  />
{:else}
  <Knapperad {navn} {spoersmaal} {beskrevetAv} {valg} bind:verdi {feil} />
{/if}
