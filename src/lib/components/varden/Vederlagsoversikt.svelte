<!--
  Siden for vederlaget i oppsett B (BF-44, U-16): hodet med overskriften og hjemmelen dempet etter,
  brevtråden med varslene et krav også gir i datolinja (#3109) og akseptfristen over handlingene
  ved byggherrens svar (U-11), og under den kortet «Kravet og svaret» (U-2–U-4). Brevtråden er den
  samme som på siden for forholdet (#1898).
-->
<script lang="ts">
  import Brevtraad from './Brevtraad.svelte';
  import Datolinjer from './Datolinjer.svelte';
  import Kunnskapsdatolinje from './Kunnskapsdatolinje.svelte';
  import Sporside from './Sporside.svelte';
  import Trekkmerknad from './Trekkmerknad.svelte';
  import VarslerOgDatoer from './VarslerOgDatoer.svelte';
  import KravetOgSvaret from './KravetOgSvaret.svelte';
  import {
    brevITraaden,
    brevMedUtsagn,
    brevene,
    kunnskapsdatobrevet,
    kunnskapsdatoene,
    oppfoelgingene,
    type Brevet,
    type Sideprops,
  } from './lesing';
  import Knapp from './Knapp.svelte';
  import { KUNNSKAPSDATO, LEGG_TIL, TRAADEN, VEDERLAGET } from './tekster';
  import { foersteVarsel3413 } from '#lib/kjernesak/vederlagskrav.ts';
  import {
    kravbeloepene,
    kravetOgSvaret,
    varseletIEldreKrav,
    varsleneIBrevene,
    varsleneIKravene,
  } from './vederlagsoversikt';
  import { akseptfristen, avsluttetAvTeFoer, brevtraaden } from '#lib/kjernesak/kontekst.svelte.ts';

  let {
    u,
    regler,
    sporvisning = null,
    vist = null,
    smal = false,
    uleste,
    onles,
    datoene,
    rettbare = [],
    onrett,
    onspor,
    handlingerVed = [],
    handling,
    brevet,
    levering = new Map(),
    vedleggslevering,
    traadlenkene,
    onoeverst,
    merknad,
    kunnskapsdatoVarselet = null,
    onkunnskapsdato,
    onverktoy,
    ondatohandling,
    varselblokk,
    forslag,
  }: Sideprops = $props();

  const alle = $derived(brevene(u));
  const traad = $derived(brevITraaden(alle, 'vederlag'));
  const k = $derived(kravetOgSvaret(u, alle));
  const beloepene = $derived(kravbeloepene(u));
  const varslene = $derived(varsleneIKravene(u, alle));
  const iEldreKrav = $derived(varseletIEldreKrav(u));
  const fulgtOpp = $derived(oppfoelgingene(u, alle));
  const varsleneIBrevet = $derived(varsleneIBrevene(u, alle));
  const akseptfrist = $derived(akseptfristen(u, 'vederlag'));
  // Datoen TE ble klar over at utgiftene etter punkt 34.1.3 ville påløpe, ved varselet og brevene
  // med den (U-7 i BF-48).
  const kunnskapsdatoer = $derived(kunnskapsdatoene(u));
  // Varselet kjernen tilbyr handlingen for, også et krav utenfor rekken (`foersteVarsel3413`).
  const saerskiltvarselet = $derived.by(() => {
    const id = foersteVarsel3413(u);
    return id === null ? null : (brevMedUtsagn(u, id)?.id ?? null);
  });
  const svaretI = $derived(
    new Map(u.spor.vederlag.svar.map((s) => [s.dokument, u.svar[s.id]?.kunnskapsdato ?? null]))
  );
  $effect(() => {
    onoeverst?.(oeverst);
    return () => onoeverst?.(undefined);
  });
  $effect(() => {
    onverktoy?.(verktoy);
    return () => onverktoy?.(undefined);
  });
  const datohandlingVed = $derived(kunnskapsdatobrevet(kunnskapsdatoer, saerskiltvarselet));
</script>

<!-- «Oppgi» eller «Endre når utgiftene ble kjent» i verktøylinja over brevet med TEs siste
     opplysning, eller over varselet når datoen ikke er oppgitt (U-4 i BF-48, #3087). -->
{#snippet verktoy(b: Brevet)}
  {#if kunnskapsdatoVarselet && onkunnskapsdato && datohandlingVed === b.id}<Knapp
      variant="lenke"
      kompakt
      data-datohandling={b.id}
      onclick={() => onkunnskapsdato(kunnskapsdatoVarselet)}
      >{kunnskapsdatoer.some((o) => o.siste) ? KUNNSKAPSDATO.endre : KUNNSKAPSDATO.oppgi}</Knapp
    >{/if}
{/snippet}

<!-- Beløpet i kravet, med hjemlene kravet også varsler etter (U-12), øverst i registreringene i
     høyre kolonne. Tråden viser det ikke (#3106). -->
{#snippet oeverst(b: Brevet)}
  {@const n = beloepene.get(b.id)}
  {@const poster = iEldreKrav.get(b.id)}
  {#if n !== undefined}<p class="kravtall">
      {VEDERLAGET.kravbeloep(n, varslene.get(b.id))}
    </p>{/if}
  {#if poster}<p class="kravtall">{LEGG_TIL.varseletGittMedKravet(poster)}</p>{/if}
{/snippet}

<!-- Leveringen til Catenda ved svaret med akseptfristen og ved et brev som ikke er levert ennå
     (G-5 og U-11, HF-U23 punkt 4). Datoen etter punkt 34.1.3 og handlingen står under datoen for
     forholdet, og akseptfristen sist over handlingene ved svaret (U-4 i BF-48). -->
{#snippet fristen(b: Brevet, aapen: boolean)}
  {@const l = levering.get(b.id)}
  <!-- Et brev som ikke er levert ennå, sier det også når raden er lukket. Et stanset brev sier det i
       tråden (LV-U94). -->
  {#if l?.levert === null && !l.stanset}
    <p class="levering">{TRAADEN.levering(b.registrert, null)}</p>
  {:else if aapen && l?.levert && akseptfrist?.brev === b.id}
    <p class="levering">{TRAADEN.levering(b.registrert, l.levert)}</p>
  {/if}
  <Datolinjer {b} {akseptfrist}>
    {#snippet foerFristen()}
      <Kunnskapsdatolinje
        {b}
        {traad}
        opplysningene={kunnskapsdatoer}
        varselbrev={saerskiltvarselet}
        vedSvaret={svaretI.get(b.id)}
        lukketVed={(id) => avsluttetAvTeFoer(u, id, regler)}
        kanOppgis={!!kunnskapsdatoVarselet && !!onkunnskapsdato}
        {ondatohandling}
      />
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
    deler={brevtraaden(u)}
    {fulgtOpp}
    {varsleneIBrevet}
    dokumentasjon={u.ikkeVurderteBrev}
    {forslag}
    nederst={fristen}
    {levering}
    {vedleggslevering}
    {vist}
    {smal}
    {uleste}
    {onles}
    {datoene}
    {rettbare}
    {onrett}
    {handlingerVed}
    {handling}
    {brevet}
  />
</Sporside>

<VarslerOgDatoer {u} {alle} spor="vederlag" {onles} />
{@render varselblokk?.()}

{#if k}<KravetOgSvaret
    {k}
    {u}
    {alle}
    {sporvisning}
    onforholdet={onspor && (() => onspor('forhold'))}
  />{/if}

<style>
  .levering {
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
