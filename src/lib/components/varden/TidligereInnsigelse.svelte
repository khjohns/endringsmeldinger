<!--
  Byggherrens tidligere innsigelse om at et varsel kom for sent, rett over spørsmålet om varselet og i samme
  form for alle bestemmelsene (#3454). Teksten slutter med hva svaret gjør med innsigelsen som står, eller hva
  den gjaldt når byggherren svarer på spørsmålet under (VS-U137 punkt 5, 10 og 14).
-->
<script lang="ts">
  import type { Innsigelsesvisning } from './innsigelser';
  import { SKJEMA } from './tekster';

  let {
    id,
    innsigelsene,
    tittel = null,
    svaret,
  }: {
    /** Spørsmålet under viser til teksten med `aria-describedby`. */
    id: string;
    innsigelsene: readonly Innsigelsesvisning[];
    /** Navnet på varselet, når spørsmålet ikke har en egen overskrift. */
    tittel?: string | null;
    /** Det svaret gjør med innsigelsen som står. */
    svaret?: string;
  } = $props();

  const medVarselet = $derived(new Set(innsigelsene.map((x) => x.motBrevet)).size > 1);
</script>

{#if innsigelsene.length}
  <div {id} class="innsigelsen">
    <!-- To innsigelser kan stå i samme brev, så brevet er ikke nøkkelen. -->
    {#each innsigelsene as x, i (i)}
      {@const teksten = SKJEMA.tidligereInnsigelse(x, medVarselet)}
      {@const paaSvaret = x.utfall === 'vises' ? undefined : svaret}
      <p aria-live={paaSvaret === undefined ? undefined : 'polite'}>
        {#if tittel && i === 0}<strong>{tittel}</strong>{/if}
        {teksten.foer}
        {#if teksten.kravposter}<em>{teksten.kravposter}</em>{/if}{teksten.etter}
        {paaSvaret ?? SKJEMA.innsigelsenGjaldt(x)}
      </p>
    {/each}
  </div>
{/if}

<style>
  .innsigelsen {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
  }
</style>
