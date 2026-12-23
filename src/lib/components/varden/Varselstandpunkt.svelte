<!--
  Byggherrens standpunkt til et varsel etter punkt 34.3.3 eller 34.4, og til justeringen etter
  punkt 34.3.3, i svaret på kravposten og i svaret på et varsel som står alene (designdelen i
  VS-U77: samme svarskjema). Svaret på varselet etter punkt 33.4, 34.1.2 og 34.1.3 som står alene
  har samme spørsmål som for punkt 34.3.3 (VS-U87 punkt 32, VS-U96 punkt 32). Punkt 34.4 er en
  setning med en lenke (`system.md`, «Normalsvaret er en setning, unntaket en lenke»), og en innsigelse fra et tidligere svar gjentas til byggherren
  gir den opp (VS-U77 punkt 9, 10 og 12). I svaret på varselet står varselet og justeringen i
  hvert sitt punkt i brevet (`vis`), med punktet som overskrift og spørsmålet kort. I et svar lagt
  til gjentas ikke en innsigelse som står, uten et valg: svaret kan si at varselet kom for sent, at
  det kom i tide, eller ingenting om det (`taus`, U-7 i BF-49). Spørsmålet og valgene: #3022.
  Er innsigelsen gjort gjeldende mot det samme varselet for en annen kravpost, tar byggherren stilling
  til om den også gjelder denne (`uavklart`, VS-U132 punkt 2 til 4).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { SvarbarVarselhjemmel } from '#kjerne/typer.ts';
  import Knapp from './Knapp.svelte';
  import Knapperad from './Knapperad.svelte';
  import { IKKE_OMTALT } from './Kortsvar.svelte';
  import Valg from './Valg.svelte';
  import type { Brevref } from './lesing';
  import { LEGG_TIL, SKJEMA, VARSELSVARET } from './tekster';

  let {
    varselId,
    justeringId,
    overskrift,
    hjemmel,
    foer,
    uavklart = null,
    varsletITide = $bindable(null),
    godtarJustering = $bindable(null),
    taus = $bindable(false),
    lagtTil = false,
    ikkeGitt,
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
     * Byggherrens siste standpunkt til varselet før svaret, med brevet det står i, og om
     * innsigelsen etter § 34.4 der var at varselet ikke ble gitt (`ikkeGitt`). `gjaldtIkke` er
     * betegnelsen på kravposten når brevet sa at innsigelsen for en annen ikke gjelder den (VS-U132 punkt 3).
     */
    foer: {
      iTide: boolean;
      brev: Brevref | null;
      ikkeGitt: boolean;
      gjaldtIkke?: string | null;
    } | null;
    /**
     * Brevet innsigelsen sto i først, navnet på kravpostene den er gjort gjeldende for, og betegnelsen
     * på denne.
     */
    uavklart?: { brev: Brevref; kravposter: string[]; post: string } | null;
    varsletITide: boolean | null;
    godtarJustering: boolean | null;
    /** Svaret lagt til sier ikke noe om varselet (U-7 i BF-49). */
    taus?: boolean;
    /** Svaret legges til med datoen det ble sendt (OV-U80). */
    lagtTil?: boolean;
    /** Innsigelsen etter § 34.4 i dette svaret er at varselet ikke ble gitt (VS-U77 punkt 31). */
    ikkeGitt: boolean;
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

  const staar = $derived(foer?.iTide === false);
  const sagtFoer = $derived(
    foer?.brev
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

{#snippet gjentarInnsigelsen()}
  <!-- VS-U77 punkt 9, 10 og 12: svaret gjentar innsigelsen til byggherren gir den opp. -->
  <div class="setning">
    <p id={`${varselId}-standpunkt`} aria-live="polite">
      {#if varselTittel}<strong>{varselTittel}</strong>{/if}
      {#if foer?.brev}{SKJEMA.innsigelsenStaar(foer.brev, hjemmel, foer.ikkeGitt)}{/if}
      {varsletITide === true ? SKJEMA.girOppInnsigelsen : SKJEMA.gjentarInnsigelsen}
    </p>
    <Knapp
      variant="lenke"
      iFlukt
      aria-describedby={beskrivelsen}
      onclick={() => (varsletITide = varsletITide !== true)}
      >{varsletITide === true
        ? SKJEMA.gjentaInnsigelsenKnapp
        : SKJEMA.girOppInnsigelsenKnapp}</Knapp
    >
  </div>
{/snippet}

{#snippet tauseValget()}
  <!-- U-7 i BF-49: tre valg uten forhåndsvalg, og brevet innsigelsen sto i under nei-svaret (#3082). -->
  <Knapperad
    navn={varselId}
    spoersmaal={varselvalget.spoersmaal}
    feil={varselFeil}
    hjelp={foer?.brev ? SKJEMA.innsigelsenStaar(foer.brev, hjemmel, foer.ikkeGitt) : undefined}
    beskrevetAv={beskrevetAvVarselet}
    valg={[
      { verdi: 'i_tide', tekst: SKJEMA.ja },
      {
        verdi: 'for_sent',
        tekst: varselvalget.nei,
        ...(foer?.brev ? { merke: LEGG_TIL.somI(foer.brev) } : {}),
      },
      IKKE_OMTALT,
    ]}
    bind:verdi={
      () => (taus ? 'taus' : varsletITide === null ? null : varsletITide ? 'i_tide' : 'for_sent'),
      (x) => {
        taus = x === 'taus';
        varsletITide = x === 'i_tide' ? true : x === 'for_sent' ? false : null;
      }
    }
  />
{/snippet}

{#snippet uavklartValget(x: NonNullable<typeof uavklart>)}
  <div class="setning">
    <p id={`${varselId}-innsigelsen`}>
      {#if varselTittel}<strong>{varselTittel}</strong>{/if}
      {SKJEMA.uavklart.innsigelsen(x.brev, hjemmel)}
      <em>{SKJEMA.uavklart.kravposter(x.kravposter)}</em>.
    </p>
  </div>
  <Valg
    navn={varselId}
    spoersmaal={SKJEMA.uavklart.spoersmaal(x.post)}
    feil={varselFeil}
    beskrevetAv={[`${varselId}-innsigelsen`, beskrevetAvVarselet].filter(Boolean).join(' ')}
    lett
    stablet
    valg={[
      { verdi: 'ja', tekst: SKJEMA.uavklart.ja(x.post) },
      { verdi: 'nei', tekst: SKJEMA.uavklart.nei(x.post) },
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

{#snippet innsigelsenSomStaar()}
  {#if lagtTil}{@render tauseValget()}{:else}{@render gjentarInnsigelsen()}{/if}
{/snippet}

{#if hjemmel === '34.4' && uavklart}
  {@render uavklartValget(uavklart)}
  {@render etterVarselet?.()}
{:else if hjemmel === '34.4' && staar}
  {@render innsigelsenSomStaar()}
  {@render etterVarselet?.()}
{:else if hjemmel === '34.4'}
  <div class="setning">
    <p id={`${varselId}-standpunkt`} aria-live="polite">
      {#if varselTittel}<strong>{varselTittel}</strong>{/if}
      {varsletITide === false
        ? ikkeGitt
          ? SKJEMA.ikkeGittEllerForSent
          : SKJEMA.varseletKomForSent
        : SKJEMA.ingenInnsigelse}
    </p>
    <Knapp
      id={varselId}
      variant="lenke"
      iFlukt
      aria-describedby={beskrivelsen}
      onclick={() => (varsletITide = varsletITide === false ? null : false)}
      >{varsletITide === false
        ? SKJEMA.ingenInnsigelseLikevel
        : ikkeGitt
          ? SKJEMA.gjoerGjeldendeVarsel
          : SKJEMA.gjoerGjeldendeForSent}</Knapp
    >
  </div>
  {@render etterVarselet?.()}
{:else}
  {#if vis !== 'justeringen'}
    <div class="betinget">
      {@render foranVarselet?.()}
      {#if ogsaa3412}<p id={`${varselId}-hjelp`}>{VARSELSVARET.ogsaa3412}</p>{/if}
      {#if uavklart}
        {@render uavklartValget(uavklart)}
      {:else if staar}
        {@render innsigelsenSomStaar()}
      {:else}
        <Knapperad
          navn={varselId}
          spoersmaal={varselvalget.spoersmaal}
          valgfri={varselValgfri}
          feil={varselFeil}
          hjelp={sagtFoer}
          beskrevetAv={ogsaa3412 ? `${varselId}-hjelp` : beskrevetAvVarselet}
          valg={[
            { verdi: true, tekst: SKJEMA.ja },
            { verdi: false, tekst: varselvalget.nei },
          ]}
          bind:verdi={varsletITide}
        />
      {/if}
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
