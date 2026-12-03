<!--
  Siden for forholdet (#1449, prototypen `grunnlagsoversikt-v2.html` for det som er særskilt for
  forholdet): sporhodet har forholdet som tittel (OV-U78) og sier under den hvor saken står (BF-05
  U-10, oppdragsgiver 06.11, PR 1650), trekket (GR-U30), brevtråden med alle brevene i saken
  (#1898), tidslinja «Varsler og datoer» for hele saken (U-9 i BF-52) og «Tilknyttede krav».
  Brevtråden og tidslinja er de samme som på sidene for kravene. Siden har ingen blokk med varsler:
  et varsel sendes fra siden for kravet det gjelder.
-->
<script lang="ts">
  import { avsluttetAvTe, avsluttetAvTeFoer, brevtraaden } from '#lib/kjernesak/kontekst.svelte.ts';
  import Brevtraad from './Brevtraad.svelte';
  import Sporside from './Sporside.svelte';
  import Tidslinje from './Tidslinje.svelte';
  import TilknyttedeKrav from './TilknyttedeKrav.svelte';
  import {
    brevITraaden,
    brevene,
    forholdetISaken,
    brevinnholdene,
    oppfoelgingene,
    type Sideprops,
    sendtSammeDag,
  } from './lesing';
  import { FORHOLDET, VARSLENE } from './tekster';
  import { akseptfristene, datoeneITidslinja, varsellinjeneISaken } from './varsellinjene';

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
  }: Sideprops = $props();

  const alle = $derived(brevene(u));
  const traad = $derived(brevITraaden(alle, 'forhold'));
  const innhold = $derived(brevinnholdene(u));
  const fulgtOpp = $derived(oppfoelgingene(u, alle));
  const forholdsbrev = $derived(alle.filter((b) => b.spor.includes('forhold')));
  const forholdet = $derived(forholdetISaken(u));
  const merke = $derived(betegnelser.forhold);
  const trekket = $derived(
    u.spor.forhold.trukket ? (forholdsbrev.findLast((b) => b.art === 'trekk') ?? null) : undefined
  );
  // U-9 i BF-52: varslene, datoene og fristene i alle sporene, med datoene i påberopelsen.
  const varsellinjer = $derived(varsellinjeneISaken(u, alle, regler));
  const oppgitte = $derived(datoeneITidslinja(u, ['forhold', 'vederlag', 'frist']));
  const fristlinjer = $derived(akseptfristene(u, ['vederlag', 'frist'], alle));
</script>

<Sporside tittel={forholdet?.navn ?? FORHOLDET.utenNavn} siste={traad.at(-1)}>
  {#snippet merknad()}
    {#if trekket !== undefined}
      <p class="trukket" role="note">{FORHOLDET.trukket(trekket)}</p>
    {/if}
  {/snippet}
  <Brevtraad
    {traadlenkene}
    brev={traad}
    spor="forhold"
    deler={brevtraaden(u)}
    {innhold}
    {fulgtOpp}
    dokumentasjon={u.ikkeVurderteBrev}
    sammeDag={sendtSammeDag(u)}
    venterPaaSvar={merke === 'venter_paa_svar'}
    {vist}
    {smal}
    {uleste}
    {onles}
    {datoene}
    {rettbare}
    {onrett}
    {korrigerbare}
    {onkorriger}
    lukketNaa={avsluttetAvTe(u)}
    lukketVed={(id) => avsluttetAvTeFoer(u, id, regler)}
    {handlingerVed}
    {handling}
    {brevet}
  />
</Sporside>

{#if varsellinjer.length || oppgitte.length || fristlinjer.length}
  <Tidslinje
    tittel={VARSLENE.tittel}
    brev={[]}
    datoer={oppgitte}
    frister={fristlinjer}
    varsler={varsellinjer}
    {onles}
  />
{/if}

<TilknyttedeKrav {u} {betegnelser} brev={alle} {onspor} />

<style>
  .trukket {
    margin-top: var(--spacing-2);
    padding: var(--spacing-2) var(--spacing-3);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
