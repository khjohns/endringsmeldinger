<!--
  Byggherrens standpunkt til et varsel etter punkt 34.3.3 eller 34.4, og til justeringen etter
  punkt 34.3.3, i svaret på kravposten og i svaret på et varsel som står alene (designdelen i
  VS-U77: samme svarskjema). Svaret på varselet etter punkt 33.4, 34.1.2 og 34.1.3 som står alene
  har samme spørsmål som for punkt 34.3.3 (VS-U87 punkt 32, VS-U96 punkt 32). Punkt 34.4 er en
  setning med en lenke (`system.md`, «Normalsvaret er en setning, unntaket en lenke»). Byggherrens
  tidligere innsigelse står over spørsmålet som i `Kortsvar` (#3454). I svaret på varselet står varselet og
  justeringen i hvert sitt punkt i brevet (`vis`), med punktet som overskrift og spørsmålet kort.
  Spørsmålet og valgene: #3022. Er det ikke avklart om innsigelsen gjelder kravposten, tar byggherren
  stilling til det (VS-U137 punkt 5 og 10).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { erKravpostvarselhjemmel, type SvarbarVarselhjemmel } from '#kjerne/typer.ts';
  import { innsigelsenSomHindrer } from '#lib/kjernesak/innsigelser.ts';
  import type { Innsigelsesvisning } from './innsigelser';
  import Knapp from './Knapp.svelte';
  import Knapperad from './Knapperad.svelte';
  import Kortsvar from './Kortsvar.svelte';
  import TidligereInnsigelse from './TidligereInnsigelse.svelte';
  import Valg from './Valg.svelte';
  import type { Brevref } from './lesing';
  import { LEGG_TIL, SKJEMA, VARSELSVARET } from './tekster';

  let {
    varselId,
    justeringId,
    overskrift,
    hjemmel,
    foer,
    innsigelsene = [],
    post = '',
    varsletITide = $bindable(null),
    godtarJustering = $bindable(null),
    taus = $bindable(false),
    lagtTil = false,
    varselValgfri = true,
    varselFeil = null,
    justeringValgfri,
    justeringFeil = null,
    foranVarselet,
    foranJusteringen,
    beskrevetAvVarselet,
    beskrevetAvJusteringen,
    etterVarselet,
    etterJusteringen,
    ogsaa3412 = false,
    vis = 'begge',
  }: {
    /** Navnet på valget om varselet; standpunktet står i `${varselId}-standpunkt`. */
    varselId: string;
    justeringId: string;
    /**
     * Id-en til overskriften med kravposten eller varselet. Den beskriver knappen sammen med
     * setningen, så flere like knapper skilles for skjermleseren (#3338).
     */
    overskrift: string;
    hjemmel: SvarbarVarselhjemmel;
    /**
     * Byggherrens siste standpunkt til varselet før svaret, med brevet det står i. `gjaldtIkke` er
     * det brevet sa at innsigelsen ikke gjelder (`postenEllerVarselet`, VS-U137 punkt 12).
     */
    foer: {
      iTide: boolean;
      brev: Brevref | null;
      gjaldtIkke?: string | null;
    } | null;
    /** Byggherrens tidligere innsigelser ved varselet (`innsigelseneISkjemaet`). */
    innsigelsene?: readonly Innsigelsesvisning[];
    /** Betegnelsen på kravposten, for spørsmålet om innsigelsen gjelder den. */
    post?: string;
    varsletITide: boolean | null;
    godtarJustering: boolean | null;
    /** Svaret lagt til sier ikke noe om varselet (U-7 i BF-49). */
    taus?: boolean;
    /** Svaret legges til med datoen det ble sendt (OV-U80). */
    lagtTil?: boolean;
    /** Svaret på varselet etter § 34.1.2 og § 34.1.3 som står alene, har bare standpunktet til det. */
    varselValgfri?: boolean;
    varselFeil?: string | null;
    justeringValgfri: boolean;
    justeringFeil?: string | null;
    /** «Gjelder hvis» over spørsmålet om varselet og om justeringen (U-8). */
    foranVarselet?: Snippet;
    foranJusteringen?: Snippet;
    beskrevetAvVarselet?: string;
    beskrevetAvJusteringen?: string;
    /** Begrunnelsen for punktet i brevet, under spørsmålet. */
    etterVarselet?: Snippet;
    etterJusteringen?: Snippet;
    /** VS-U100. */
    ogsaa3412?: boolean;
    /** Bare varselet eller bare justeringen, i et punkt med egen overskrift. */
    vis?: 'begge' | 'varselet' | 'justeringen';
  } = $props();

  const hindrer = $derived(innsigelsenSomHindrer(innsigelsene));
  const uavklart = $derived(
    hindrer?.utfall === 'ta_stilling' && erKravpostvarselhjemmel(hindrer.hjemmel) ? hindrer : null
  );
  const sagtFoer = $derived(
    foer?.iTide && foer.brev
      ? foer.gjaldtIkke
        ? SKJEMA.uavklart.gjaldtIkke(foer.brev, foer.gjaldtIkke)
        : SKJEMA.varseletITideFoer(foer.brev)
      : undefined
  );
  const beskrivelsen = $derived(`${overskrift} ${varselId}-standpunkt`);
  const egetPunkt = $derived(vis !== 'begge');
  const varselvalget = $derived(SKJEMA.varselvalget(hjemmel));
  const varselTittel = $derived(
    egetPunkt ? null : hjemmel === '34.4' ? SKJEMA.varselRegning : SKJEMA.varselJustering
  );
  const justeringSpoersmaal = $derived(
    egetPunkt ? SKJEMA.justeringSpoersmaalKort : SKJEMA.justeringSpoersmaal
  );
  const justeringValgene = [
    { verdi: true, tekst: SKJEMA.godkjennerJustering },
    { verdi: false, tekst: SKJEMA.bestriderJustering },
  ];
</script>

{#snippet uavklartValget(x: Innsigelsesvisning)}
  <TidligereInnsigelse
    id={`${varselId}-standpunkt`}
    innsigelsene={[x]}
    {overskrift}
    tittel={varselTittel}
    {lagtTil}
  />
  <Valg
    navn={varselId}
    spoersmaal={SKJEMA.uavklart.spoersmaal(post, x.gjaldt, x.varselbrev)}
    feil={varselFeil}
    beskrevetAv={[`${varselId}-standpunkt`, beskrevetAvVarselet].filter(Boolean).join(' ')}
    lett
    stablet
    valg={[
      { verdi: 'ja', tekst: SKJEMA.uavklart.ja(post, hjemmel, x.gjaldt) },
      { verdi: 'nei', tekst: SKJEMA.uavklart.nei(post, x.gjaldt) },
      ...(lagtTil ? [{ verdi: 'taus', tekst: LEGG_TIL.tausOmVarselet }] : []),
    ]}
    bind:verdi={
      () => (taus ? 'taus' : varsletITide === null ? null : varsletITide ? 'nei' : 'ja'),
      (v) => {
        taus = v === 'taus';
        varsletITide = v === 'ja' ? false : v === 'nei' ? true : null;
      }
    }
  />
{/snippet}

{#snippet varselspoersmaalet()}
  {#if uavklart}{@render uavklartValget(uavklart)}
  {:else}
    <Kortsvar
      navn={varselId}
      spoersmaal={varselvalget.spoersmaal}
      valg={[
        { verdi: true, tekst: SKJEMA.ja },
        { verdi: false, tekst: varselvalget.nei },
      ]}
      bind:verdi={varsletITide}
      bind:taus
      {lagtTil}
      kanTie={lagtTil && !!hindrer}
      {innsigelsene}
      {overskrift}
      tittel={varselTittel}
      valgfri={varselValgfri && !hindrer}
      hjelp={sagtFoer}
      feil={varselFeil}
      beskrevetAv={[ogsaa3412 ? `${varselId}-hjelp` : undefined, beskrevetAvVarselet]
        .filter(Boolean)
        .join(' ') || undefined}
    />
  {/if}
{/snippet}

{#if hjemmel === '34.4' && hindrer}
  {@render varselspoersmaalet()}
  {@render etterVarselet?.()}
{:else if hjemmel === '34.4'}
  <TidligereInnsigelse
    id={`${varselId}-innsigelsen`}
    {innsigelsene}
    {overskrift}
    tittel={varselTittel}
  />
  <div class="setning">
    <p id={`${varselId}-standpunkt`} aria-live="polite">
      {#if varselTittel && !innsigelsene.length}<strong>{varselTittel}</strong>{/if}
      {varsletITide === false ? SKJEMA.gjoerGjeldende(hjemmel) : SKJEMA.ingenInnsigelse}
    </p>
    <Knapp
      id={varselId}
      variant="lenke"
      iFlukt
      aria-describedby={beskrivelsen}
      onclick={() => (varsletITide = varsletITide === false ? null : false)}
      >{varsletITide === false ? SKJEMA.ingenInnsigelseLikevel : SKJEMA.ikkeVarsletKnapp}</Knapp
    >
  </div>
  {@render etterVarselet?.()}
{:else}
  {#if vis !== 'justeringen'}
    <div class="betinget">
      {@render foranVarselet?.()}
      {#if ogsaa3412}<p id={`${varselId}-hjelp`}>{VARSELSVARET.ogsaa3412}</p>{/if}
      {@render varselspoersmaalet()}
      {@render etterVarselet?.()}
    </div>
  {/if}
  {#if vis !== 'varselet'}
    <div class="betinget">
      {@render foranJusteringen?.()}
      <Knapperad
        navn={justeringId}
        spoersmaal={justeringSpoersmaal}
        valgfri={justeringValgfri}
        beskrevetAv={beskrevetAvJusteringen}
        valg={justeringValgene}
        bind:verdi={godtarJustering}
        feil={justeringFeil}
      />
      {@render etterJusteringen?.()}
    </div>
  {/if}
{/if}

<style>
  /* Punkt 34.4: normalsvaret er en setning, unntaket en lenke (system.md). */
  .setning {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-1);
  }
  /* «Gjelder hvis» hører til spørsmålet under seg, ikke til det over (U-8). */
  .betinget {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
    margin-top: var(--spacing-2);
  }
</style>
