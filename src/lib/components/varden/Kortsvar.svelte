<!--
  To korte svar på om et varsel kom i tide, som knapperad (#3016, #3018), med byggherrens tidligere
  innsigelse over (`TidligereInnsigelse`, #3454). Gjentar svaret innsigelsen, står ikke spørsmålet. Under
  svaret står det når det gir opp innsigelsen. I et svar lagt til står et tredje svar, «Ikke omtalt», om at
  svaret ikke sier noe om spørsmålet (`taus`, VS-U119, #3082), og nei-svaret viser brevet innsigelsen sto i.
-->
<script lang="ts" module>
  import { LEGG_TIL, SKJEMA } from './tekster';

  /** Det tredje svaret i et svar lagt til (VS-U119, #3082). */
  export const IKKE_OMTALT = { verdi: 'taus' as const, tekst: LEGG_TIL.ikkeOmtalt };
</script>

<script lang="ts">
  import { innsigelsenSomHindrer } from '#lib/kjernesak/innsigelser.ts';
  import { gjentarInnsigelsen, innsigelsenSomGisOpp, type Innsigelsesvisning } from './innsigelser';
  import Knapperad from './Knapperad.svelte';
  import TidligereInnsigelse from './TidligereInnsigelse.svelte';

  let {
    navn,
    spoersmaal,
    valg,
    verdi = $bindable(null),
    taus = $bindable(false),
    lagtTil = false,
    kanTie = lagtTil,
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
    /** Svaret lagt til sier ikke noe om spørsmålet. */
    taus?: boolean;
    lagtTil?: boolean;
    /** Det tredje svaret står. */
    kanTie?: boolean;
    innsigelsene?: readonly Innsigelsesvisning[];
    /** Id-en til overskriften over spørsmålet (`TidligereInnsigelse`). */
    overskrift: string;
    /** Navnet på varselet foran innsigelsen, når spørsmålet ikke har en egen overskrift. */
    tittel?: string | null;
    valgfri?: boolean;
    hjelp?: string;
    feil?: string | null;
    beskrevetAv?: string;
  } = $props();

  const staar = $derived(
    innsigelsenSomHindrer(innsigelsene)?.utfall === 'staar' ? innsigelsene[0] : null
  );
  const standpunktet = $derived(`${navn}-standpunkt`);
  const beskrivelsen = $derived(
    [innsigelsene.length ? standpunktet : undefined, beskrevetAv].filter(Boolean).join(' ') ||
      undefined
  );
</script>

<TidligereInnsigelse
  id={standpunktet}
  {innsigelsene}
  {overskrift}
  {tittel}
  bind:iTide={verdi}
  {lagtTil}
/>
{#if !gjentarInnsigelsen(innsigelsene, lagtTil)}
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
  .gir-opp {
    margin: var(--spacing-2) 0 0;
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
