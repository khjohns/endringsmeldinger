<!--
  Siden for forholdet (#1449, prototypen `grunnlagsoversikt-v2.html` for det som er særskilt for
  forholdet): sporhodet har forholdet som tittel (OV-U78) og sier under den hvor saken står (BF-05
  U-10, oppdragsgiver 06.11, PR 1650), trekket (GR-U30), brevtråden med alle brevene i saken
  (#1898), tidslinja «Varsler og datoer» for hele saken (U-9 i BF-52), kortet «Påberopelsen og
  svaret» (#3107) og «Tilknyttede krav».
  Brevtråden og tidslinja er de samme som på sidene for kravene. Siden har ingen blokk med varsler:
  et varsel sendes fra siden for kravet det gjelder.
-->
<script lang="ts">
  import { slikDenVises } from '#lib/kjernesak/kontekst.svelte.ts';
  import Brevtraad from './Brevtraad.svelte';
  import Knapp from './Knapp.svelte';
  import Sporside from './Sporside.svelte';
  import { traaddelene } from './dokumentlista';
  import IkkeSendtSomBrev from './IkkeSendtSomBrev.svelte';
  import VarslerOgDatoer from './VarslerOgDatoer.svelte';
  import PaaberopelsenOgSvaret from './PaaberopelsenOgSvaret.svelte';
  import TilknyttedeKrav from './TilknyttedeKrav.svelte';
  import Trekkmerknad from './Trekkmerknad.svelte';
  import {
    brevITraaden,
    brevene,
    forholdetISaken,
    lukningen,
    lukningenFoer,
    brevinnholdene,
    oppfoelgingene,
    type Brevet,
    type Sideprops,
  } from './lesing';
  import { FORHOLDET } from './tekster';
  import { varselendringen } from './varselbrevet';

  let {
    u,
    regler,
    betegnelser,
    korrigerbare = [],
    vist = null,
    smal = false,
    uleste,
    onles,
    onspor,
    onkorriger,
    handlingerVed = [],
    handling,
    brevet,
    traadlenkene,
    sporvisning = null,
    levering,
    vedleggslevering,
    onverktoy,
    endringsordren = null,
  }: Sideprops = $props();
  /** Med det som er falt bort (OV-U144). Handlingene leser `u`. */
  const saken = $derived(slikDenVises(u));

  const alle = $derived(brevene(u));
  const traad = $derived(brevITraaden(alle, 'forhold'));
  const innhold = $derived(brevinnholdene(u));
  const fulgtOpp = $derived(oppfoelgingene(u, alle));
  const forholdet = $derived(forholdetISaken(u));
  $effect(() => {
    onverktoy?.(verktoy);
    return () => onverktoy?.(undefined);
  });
</script>

<!-- Korrigeringen står i verktøylinja over brevet med datoen, ikke i raden (U-1 i BF-02A, #3087). -->
{#snippet verktoy(b: Brevet)}
  {@const o = innhold.get(b.id)?.opplysning}
  {#if o && onkorriger && korrigerbare.includes(o.id)}<Knapp
      variant="lenke"
      kompakt
      data-datohandling={b.id}
      onclick={() => onkorriger(o.id)}>{FORHOLDET.korrigerNaar(o.hva)}</Knapp
    >{/if}
{/snippet}

<Sporside tittel={forholdet?.navn ?? FORHOLDET.utenNavn} siste={traad.at(-1)}>
  {#snippet merknad()}<Trekkmerknad {u} spor="forhold" brev={alle} />{/snippet}
  <Brevtraad
    {traadlenkene}
    brev={traad}
    spor="forhold"
    {levering}
    {vedleggslevering}
    deler={traaddelene(u)}
    {endringsordren}
    {innhold}
    paaberopelse={saken.spor.forhold.gjeldendeKrav?.dokument}
    {fulgtOpp}
    varselendring={varselendringen(u)}
    {vist}
    {smal}
    {uleste}
    {onles}
    {korrigerbare}
    lukketNaa={lukningen(u)}
    lukketVed={(id) => lukningenFoer(u, id, regler)}
    {handlingerVed}
    {handling}
    {brevet}
  />
</Sporside>

<VarslerOgDatoer {u} {alle} spor="forhold" {regler} {onles} />
<IkkeSendtSomBrev {u} {alle} spor="forhold" {onles} />

<PaaberopelsenOgSvaret {u} {alle} {innhold} {sporvisning} {endringsordren} />
<TilknyttedeKrav {u} {betegnelser} brev={alle} {endringsordren} {onspor} />
