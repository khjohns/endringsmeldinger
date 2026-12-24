<!--
  Byggherrens tidligere innsigelse om at et varsel kom for sent, rett over spørsmålet om varselet og i samme
  form for alle bestemmelsene (#3454). Står den, gjentar svaret den til byggherren gir den opp med lenken, og
  spørsmålet står ikke (`system.md`, «Normalsvaret er en setning, unntaket en lenke»). Ellers sier teksten
  hva innsigelsen gjaldt, og byggherren svarer på spørsmålet under (VS-U137 punkt 5, 10 og 14).
-->
<script lang="ts">
  import { gjentarInnsigelsen, type Innsigelsesvisning } from './innsigelser';
  import Knapp from './Knapp.svelte';
  import { SKJEMA } from './tekster';

  let {
    id,
    innsigelsene,
    overskrift,
    tittel = null,
    iTide = $bindable(null),
    lagtTil = false,
    medLenken = true,
  }: {
    /** Spørsmålet under viser til teksten med `aria-describedby`. */
    id: string;
    innsigelsene: readonly Innsigelsesvisning[];
    /**
     * Id-en til overskriften med kravposten eller varselet. Den beskriver lenken sammen med teksten, så flere
     * like lenker skilles for skjermleseren (#3338).
     */
    overskrift: string;
    tittel?: string | null;
    iTide?: boolean | null;
    /** Svaret legges til, og gjentar ikke innsigelsen uten et valg (VS-U119). */
    lagtTil?: boolean;
    /** Uten lenken har spørsmålet under standpunktet. */
    medLenken?: boolean;
  } = $props();

  const gjentas = $derived(gjentarInnsigelsen(innsigelsene, lagtTil));
</script>

{#if innsigelsene.length}
  <div class="innsigelsen">
    <div {id} class="teksten">
      {#each innsigelsene as x, i (x.dokument)}
        {@const teksten = SKJEMA.tidligereInnsigelse(x)}
        <p aria-live={gjentas ? 'polite' : undefined}>
          {#if tittel && i === 0}<strong>{tittel}</strong>{/if}
          <!-- prettier-ignore -->
          {teksten.foer}{#if teksten.kravposter}{' '}<em>{teksten.kravposter}</em
            >{/if}{teksten.etter}
          {#if gjentas}
            {#if iTide === true}{SKJEMA.girOppInnsigelsen}
            {:else if medLenken || iTide === false}{SKJEMA.gjentarInnsigelsen}{/if}
          {:else}{SKJEMA.innsigelsenGjaldt(x)}{/if}
        </p>
      {/each}
    </div>
    {#if gjentas && medLenken}
      <Knapp
        variant="lenke"
        iFlukt
        aria-describedby={`${overskrift} ${id}`}
        onclick={() => (iTide = iTide !== true)}
        >{iTide === true ? SKJEMA.gjentaInnsigelsenKnapp : SKJEMA.girOppInnsigelsenKnapp}</Knapp
      >
    {/if}
  </div>
{/if}

<style>
  .innsigelsen,
  .teksten {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-1);
  }
</style>
