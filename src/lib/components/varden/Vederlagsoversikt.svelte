<!--
  Siden for vederlaget i oppsett B (BF-44, U-16): hodet med overskriften og hjemmelen dempet etter,
  brevtråden med beløpet i hvert krav ved brevet (U-12) og akseptfristen over handlingene ved
  byggherrens svar (U-11), og under den kortet «Kravet og svaret» (U-2–U-4). Brevtråden er den
  samme som på siden for forholdet (#1898).
-->
<script lang="ts">
  import Brevtraad from './Brevtraad.svelte';
  import Datolinjer from './Datolinjer.svelte';
  import Kunnskapsdatolinje from './Kunnskapsdatolinje.svelte';
  import Sporside from './Sporside.svelte';
  import Tidslinje from './Tidslinje.svelte';
  import KravetOgSvaret from './KravetOgSvaret.svelte';
  import {
    brevITraaden,
    brevMedUtsagn,
    brevene,
    eldreKravISporet,
    klarOverForholdet,
    kunnskapsdatoene,
    oppfoelgingene,
    oppgitteDatoer,
    type Brevet,
    type Sideprops,
    sendtSammeDag,
  } from './lesing';
  import { LEGG_TIL, TRAADEN, VARSLENE, VEDERLAGET } from './tekster';
  import { foersteVarsel3413, varseletFoerKravet } from '#lib/kjernesak/vederlagskrav.ts';
  import {
    kravbeloepene,
    kravetOgSvaret,
    varseletIEldreKrav,
    varsleneIKravene,
    varsellinjene,
  } from './vederlagsoversikt';
  import { akseptfristen, avsluttetAvTeFoer, brevtraaden } from '#lib/kjernesak/kontekst.svelte.ts';

  let {
    u,
    regler,
    betegnelser,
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
    traadlenkene,
    merknad,
    kunnskapsdatoVarselet = null,
    onkunnskapsdato,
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
  const eldreKrav = $derived(eldreKravISporet(u, 'vederlag', alle));
  const akseptfrist = $derived(akseptfristen(u, 'vederlag'));
  // Datoen TE oppgir for når TE ble klar over forholdet, under brevet med varselet etter punkt
  // 34.1.2, med avstanden i kalenderdager (U-8, G-6).
  const varselbrevet = $derived(varseletFoerKravet(u, '34.1.2'));
  const klar = $derived(klarOverForholdet(u));
  // Datoen TE ble klar over at utgiftene etter punkt 34.1.3 ville påløpe, ved varselet og brevene
  // med den (U-7 i BF-48).
  const kunnskapsdatoer = $derived(kunnskapsdatoene(u));
  // Varselet kjernen tilbyr handlingen for, også et krav utenfor rekken (`foersteVarsel3413`).
  const saerskiltvarselet = $derived.by(() => {
    const id = foersteVarsel3413(u);
    return id === null ? null : (brevMedUtsagn(u, id)?.id ?? null);
  });
  // Tidslinja under tråden har varslene som er gitt, datoene partene har oppgitt og fristene, ikke
  // brevene (U-1 og U-3 i BF-52). Datoen et dokument lagt til ble sendt, står ved varselet, og
  // datoene i påberopelsen står på siden for forholdet (U-9).
  const varsellinjer = $derived(varsellinjene(u, alle));
  const oppgitte = $derived(
    oppgitteDatoer(u).filter((d) => d.spor.includes('vederlag') && d.hva !== 'sendt')
  );
  const fristlinjer = $derived.by(() => {
    if (!akseptfrist) return [];
    const b = alle.find((x) => x.id === akseptfrist.brev);
    return b
      ? [
          {
            noekkel: 'akseptfrist',
            naar: akseptfrist.dato,
            hva: VARSLENE.akseptfrist,
            kilde: VARSLENE.akseptfristKilde(b),
            krevd: false,
          },
        ]
      : [];
  });
  const svaretI = $derived(
    new Map(u.spor.vederlag.svar.map((s) => [s.dokument, u.svar[s.id]?.kunnskapsdato ?? null]))
  );
</script>

<!-- Beløpet i kravet ved brevet med kravet, med hjemlene kravet også varsler etter (U-12), og
     leveringen til Catenda ved svaret med akseptfristen og ved et brev som ikke er levert ennå
     (G-5 og U-11, HF-U23 punkt 4). -->
{#snippet oeverst(b: Brevet)}
  {@const n = beloepene.get(b.id)}
  {@const levert = levering.get(b.id)}
  {@const poster = iEldreKrav.get(b.id)}
  {#if n !== undefined}<p class="kravtall">
      {VEDERLAGET.kravbeloep(n, varslene.get(b.id))}
    </p>{/if}
  {#if poster}<p class="kravtall">{LEGG_TIL.varseletGittMedKravet(poster)}</p>{/if}
  {#if levert !== undefined && levert !== null && akseptfrist?.brev === b.id}
    <p class="levering">{TRAADEN.levering(b.registrert, levert)}</p>
  {/if}
{/snippet}

<!-- Datoen etter punkt 34.1.3 og handlingen står under datoen for forholdet, og akseptfristen
     sist over handlingene ved svaret (U-4 i BF-48). -->
{#snippet fristen(b: Brevet, aapen: boolean)}
  <!-- Et brev som ikke er levert ennå, sier det også når raden er lukket. -->
  {#if levering.get(b.id) === null}
    <p class="levering">{TRAADEN.levering(b.registrert, null)}</p>
  {/if}
  <Datolinjer {b} {klar} varselbrev={varselbrevet} {akseptfrist} {aapen}>
    {#snippet etterKlar()}
      <Kunnskapsdatolinje
        {b}
        {traad}
        opplysningene={kunnskapsdatoer}
        varselbrev={saerskiltvarselet}
        vedSvaret={svaretI.get(b.id)}
        lukketVed={(id) => avsluttetAvTeFoer(u, id, regler)}
        onkunnskapsdato={kunnskapsdatoVarselet && onkunnskapsdato
          ? () => onkunnskapsdato(kunnskapsdatoVarselet)
          : undefined}
      />
    {/snippet}
  </Datolinjer>
{/snippet}

<Sporside tittel={VEDERLAGET.tittel} hjemmel={VEDERLAGET.hjemmel} siste={traad.at(-1)} {merknad}>
  <Brevtraad
    brev={traad}
    {traadlenkene}
    spor="vederlag"
    deler={brevtraaden(u)}
    {fulgtOpp}
    {eldreKrav}
    dokumentasjon={u.ikkeVurderteBrev}
    sammeDag={sendtSammeDag(u)}
    venterPaaSvar={betegnelser.vederlag === 'venter_paa_svar'}
    {forslag}
    {oeverst}
    nederst={fristen}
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

<!-- U-6 i BF-52: tidslinja står når sporet har et varsel, en dato eller en frist. -->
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
{@render varselblokk?.()}

{#if k}<KravetOgSvaret {k} {u} {alle} onforholdet={onspor && (() => onspor('forhold'))} />{/if}

<style>
  .levering {
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
