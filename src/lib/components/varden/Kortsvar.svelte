<!--
  To korte svar på et spørsmål med virkning, som knapperad (#3016, #3018). I et svar lagt til står
  et tredje svar, «Ikke omtalt», om at svaret ikke sier noe om spørsmålet (`taus`, VS-U119, #3082),
  og nei-svaret viser brevet innsigelsen sto i (`foer`), som i `Varselstandpunkt`.
-->
<script lang="ts" module>
  import { LEGG_TIL } from './tekster';

  /** Det tredje svaret i et svar lagt til (VS-U119, #3082). */
  export const IKKE_OMTALT = { verdi: 'taus' as const, tekst: LEGG_TIL.ikkeOmtalt };
</script>

<script lang="ts">
  import Knapperad from './Knapperad.svelte';
  import type { Brevref } from './lesing';

  let {
    navn,
    spoersmaal,
    valg,
    verdi = $bindable(null),
    taus = $bindable(false),
    lagtTil,
    feil = null,
    beskrevetAv,
    foer = null,
  }: {
    navn: string;
    spoersmaal: string;
    valg: { verdi: boolean; tekst: string }[];
    verdi: boolean | null;
    /** Svaret lagt til sier ikke noe om spørsmålet. */
    taus?: boolean;
    lagtTil: boolean;
    feil?: string | null;
    beskrevetAv?: string;
    /** Innsigelsen som står fra et svar før: linja over svarene, og brevet den sto i. */
    foer?: { linje: string; brev: Brevref } | null;
  } = $props();
</script>

{#if lagtTil}
  <Knapperad
    {navn}
    {spoersmaal}
    {beskrevetAv}
    hjelp={foer?.linje}
    valg={[
      ...valg.map((v) => (foer && !v.verdi ? { ...v, merke: LEGG_TIL.somI(foer.brev) } : v)),
      IKKE_OMTALT,
    ]}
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
  <Knapperad {navn} {spoersmaal} {beskrevetAv} {valg} hjelp={foer?.linje} bind:verdi {feil} />
{/if}
