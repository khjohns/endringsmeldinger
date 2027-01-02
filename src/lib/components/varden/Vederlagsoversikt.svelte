<!--
  Siden for vederlaget i oppsett B (BF-44, U-16): hodet med overskriften og hjemmelen dempet etter,
  brevtråden med varslene et krav også gir i datolinja (#3109) og akseptfristen over handlingene
  ved byggherrens svar (U-11), og under den kortet «Kravet og svaret» (U-2–U-4). Brevtråden er den
  samme som på siden for forholdet (#1898).
-->
<script lang="ts">
  import { akseptfristen, beggeDelene } from '#lib/kjernesak/kontekst.svelte.ts';
  import Brevtraad from './Brevtraad.svelte';
  import Datolinjer from './Datolinjer.svelte';
  import Kunnskapsdatolinje from './Kunnskapsdatolinje.svelte';
  import Sporside from './Sporside.svelte';
  import Trekkmerknad from './Trekkmerknad.svelte';
  import { traaddelene } from './dokumentlista';
  import IkkeSendtSomBrev from './IkkeSendtSomBrev.svelte';
  import VarslerOgDatoer from './VarslerOgDatoer.svelte';
  import KravetOgSvaret from './KravetOgSvaret.svelte';
  import {
    brevITraaden,
    brevene,
    kunnskapsdatovarslene,
    lukningenFoer,
    oppfoelgingene,
    type Brevet,
    type Sideprops,
  } from './lesing';
  import Knapp from './Knapp.svelte';
  import { KUNNSKAPSDATO, VEDERLAGET } from './tekster';
  import { kravbeloepene, kravetOgSvaret, varsleneIKravene } from './vederlagsoversikt';

  let {
    u,
    regler,
    sporvisning = null,
    vist = null,
    smal = false,
    uleste,
    onles,
    onspor,
    handlingerVed = [],
    handling,
    brevet,
    levering,
    vedleggslevering,
    traadlenkene,
    onoeverst,
    merknad,
    kunnskapsdatoerTilbudt = [],
    onkunnskapsdato,
    onverktoy,
    ondatohandling,
    varselblokk,
    forslag,
    endringsordren = null,
  }: Sideprops = $props();

  const alle = $derived(brevene(u));
  const traad = $derived(brevITraaden(alle, 'vederlag'));
  const k = $derived(kravetOgSvaret(u, alle));
  const beloepene = $derived(kravbeloepene(u));
  const varslene = $derived(varsleneIKravene(u, alle));
  const fulgtOpp = $derived(oppfoelgingene(u, alle));
  const akseptfrist = $derived(akseptfristen(u, 'vederlag'));
  // Datoen TE ble klar over at utgiftene etter punkt 34.1.3 ville påløpe, ved varselet og brevene
  // med den (U-7 i BF-48).
  const datovarslene = $derived(kunnskapsdatovarslene(u));
  const svarbrevene = $derived(
    new Set(beggeDelene(u, 'vederlag').flatMap((x) => x.svar.map((s) => s.dokument)))
  );
  $effect(() => {
    onoeverst?.(oeverst);
    return () => onoeverst?.(undefined);
  });
  $effect(() => {
    onverktoy?.(verktoy);
    return () => onverktoy?.(undefined);
  });
</script>

<!-- «Oppgi» eller «Endre når utgiftene ble kjent» i verktøylinja over brevet med TEs siste
     opplysning, eller over varselet når datoen ikke er oppgitt (U-4 i BF-48, #3087). -->
{#snippet verktoy(b: Brevet)}
  {#each datovarslene as v (v.id)}
    {#if onkunnskapsdato && kunnskapsdatoerTilbudt.includes(v.id) && v.handlingVed === b.id}<Knapp
        variant="lenke"
        kompakt
        data-datohandling={b.id}
        onclick={() => onkunnskapsdato(v.id)}
        >{(v.opplysningene.some((o) => o.siste) ? KUNNSKAPSDATO.endre : KUNNSKAPSDATO.oppgi)(
          v.navn
        )}</Knapp
      >{/if}
  {/each}
{/snippet}

<!-- Beløpet i kravet, med hjemlene kravet også varsler etter (U-12), øverst i registreringene i
     høyre kolonne. Tråden viser det ikke (#3106). -->
{#snippet oeverst(b: Brevet)}
  {@const n = beloepene.get(b.id)}
  {#if n !== undefined}<p class="kravtall">
      {VEDERLAGET.kravbeloep(n, varslene.get(b.id))}
    </p>{/if}
{/snippet}

<!-- Datoen etter punkt 34.1.3 og handlingen står under datoen for forholdet, og akseptfristen sist
     over handlingene ved svaret (U-4 i BF-48). Leveringen står i tråden (#3104). -->
{#snippet fristen(b: Brevet)}
  <Datolinjer {b} {akseptfrist}>
    {#snippet foerFristen()}
      {#each datovarslene as varselet (varselet.id)}
        <Kunnskapsdatolinje
          {b}
          {traad}
          {varselet}
          erSvaret={svarbrevene.has(b.id)}
          lukketVed={(id) => lukningenFoer(u, id, regler)}
          kanOppgis={kunnskapsdatoerTilbudt.includes(varselet.id) && !!onkunnskapsdato}
          {ondatohandling}
        />
      {/each}
    {/snippet}
  </Datolinjer>
{/snippet}

<!-- Trekket står i sporhodet, som på siden for forholdet (#2642). -->
{#snippet hodemerknad()}
  <Trekkmerknad {u} spor="vederlag" brev={alle} />
  {@render merknad?.()}
{/snippet}

<Sporside tittel={VEDERLAGET.tittel} siste={traad.at(-1)} merknad={hodemerknad}>
  <Brevtraad
    brev={traad}
    {traadlenkene}
    spor="vederlag"
    deler={traaddelene(u)}
    {endringsordren}
    {fulgtOpp}
    varsleneIBrevet={varslene}
    {forslag}
    nederst={fristen}
    {levering}
    brevMedAkseptfrist={akseptfrist?.brev}
    {vedleggslevering}
    {vist}
    {smal}
    {uleste}
    {onles}
    {handlingerVed}
    {handling}
    {brevet}
  />
</Sporside>

<VarslerOgDatoer {u} {alle} spor="vederlag" {onles} />
<IkkeSendtSomBrev {u} {alle} spor="vederlag" {onles} />
{@render varselblokk?.()}

{#if k}<KravetOgSvaret
    {k}
    {u}
    {alle}
    {endringsordren}
    {sporvisning}
    onforholdet={onspor && (() => onspor('forhold'))}
  />{/if}
