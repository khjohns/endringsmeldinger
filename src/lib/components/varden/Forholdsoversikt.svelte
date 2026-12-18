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
  import { avsluttetAvTe, avsluttetAvTeFoer, brevtraaden } from '#lib/kjernesak/kontekst.svelte.ts';
  import Brevtraad from './Brevtraad.svelte';
  import Knapp from './Knapp.svelte';
  import Sporside from './Sporside.svelte';
  import VarslerOgDatoer from './VarslerOgDatoer.svelte';
  import PaaberopelsenOgSvaret from './PaaberopelsenOgSvaret.svelte';
  import TilknyttedeKrav from './TilknyttedeKrav.svelte';
  import Trekkmerknad from './Trekkmerknad.svelte';
  import {
    brevITraaden,
    brevene,
    forholdetISaken,
    brevinnholdene,
    oppfoelgingene,
    type Brevet,
    type Sideprops,
  } from './lesing';
  import { FORHOLDET } from './tekster';

  let {
    u,
    regler,
    betegnelser,
    korrigerbare = [],
    vist = null,
    smal = false,
    uleste,
    onles,
    datoene,
    rettbare = [],
    onrett,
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
  }: Sideprops = $props();

  const alle = $derived(brevene(u));
  const traad = $derived(brevITraaden(alle, 'forhold'));
  const innhold = $derived(brevinnholdene(u));
  const fulgtOpp = $derived(oppfoelgingene(u, alle));
  const forholdet = $derived(forholdetISaken(u));
  const brev = (id: string | undefined) => alle.find((b) => b.id === id) ?? null;
  const paaberopelse = $derived(brev(u.spor.forhold.gjeldendeKrav?.dokument));
  const gjeldendeSvar = $derived(brev(u.spor.forhold.gjeldendeSvar?.dokument));
  // Svaret står i kortet bare når det gjelder den gjeldende påberopelsen, som i «Kravet og svaret».
  const svar = $derived(
    u.spor.forhold.gjeldendeSvar?.gjelder === u.spor.forhold.gjeldendeKrav?.id
      ? gjeldendeSvar
      : null
  );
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
    deler={brevtraaden(u)}
    {innhold}
    paaberopelse={paaberopelse?.id}
    {fulgtOpp}
    dokumentasjon={u.ikkeVurderteBrev}
    {vist}
    {smal}
    {uleste}
    {onles}
    {datoene}
    {rettbare}
    {onrett}
    {korrigerbare}
    lukketNaa={avsluttetAvTe(u)}
    lukketVed={(id) => avsluttetAvTeFoer(u, id, regler)}
    {handlingerVed}
    {handling}
    {brevet}
  />
</Sporside>

<VarslerOgDatoer {u} {alle} spor="forhold" {regler} {onles} />

{#if paaberopelse}<PaaberopelsenOgSvaret
    {u}
    {paaberopelse}
    {svar}
    standpunkter={svar ? (innhold.get(svar.id)?.standpunkter ?? []) : []}
    {gjeldendeSvar}
    {sporvisning}
  />{/if}
<TilknyttedeKrav {u} {betegnelser} brev={alle} {onspor} />
