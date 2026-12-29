<!--
  Siden for fristforlengelsen i oppsett B (BF-45, U-1 og U-14, som BF-44 U-16): hodet med overskriften
  og hjemmelen dempet etter, brevtråden med
  varselet med avstanden fra datoen TE oppgir (U-8), veiledningen under byggherrens forespørsel
  (U-9), merknaden når TE hadde krevd dager før forespørselen (U-8 i BF-47) og akseptfristen over handlingene ved byggherrens svar (U-11). Under tråden står tidslinja
  «Varsler og datoer» og blokken «Varsler du kan sende», som på siden for vederlaget (U-8 i BF-52),
  og under dem kortet «Kravet og svaret» (U-2–U-5), eller kortet om kravet når dagene ikke er
  angitt (U-9).
-->
<script lang="ts">
  import {
    akseptfristen,
    beggeDelene,
    slikDenVises,
    sporetTilPunktet,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { opplysninger, vedSvaret as omForesporslene } from './foresporsler';
  import Brevtraad from './Brevtraad.svelte';
  import Datolinjer from './Datolinjer.svelte';
  import Kravkort from './Kravkort.svelte';
  import Sporside from './Sporside.svelte';
  import Trekkmerknad from './Trekkmerknad.svelte';
  import { punkteneIRegistreringene, traaddelene } from './dokumentlista';
  import IkkeSendtSomBrev from './IkkeSendtSomBrev.svelte';
  import VarslerOgDatoer from './VarslerOgDatoer.svelte';
  import KravetOgSvaretIFristen from './KravetOgSvaretIFristen.svelte';
  import Knapp from './Knapp.svelte';
  import Melding from './Melding.svelte';
  import {
    brevITraaden,
    brevMedElement,
    brevene,
    erRettet,
    oppfoelgingene,
    registreringene,
    type Brevet,
    type Sideprops,
  } from './lesing';
  import { FRISTEN, FRISTSVAR, dagensDato, kalenderdager } from './tekster';
  import { kravdagene, kravetOgSvaretIFristen } from './fristoversikt';

  let {
    u,
    part,
    oninnlegg,
    sporvisning = null,
    fristtabell = { datoer: [] },
    vist = null,
    smal = false,
    uleste,
    onles,
    onspor,
    handlingerVed = [],
    handling,
    brevet,
    traadlenkene,
    onoeverst,
    merknad,
    varselblokk,
    forslag,
    levering,
    vedleggslevering,
  }: Sideprops = $props();
  /** Med det som er falt bort (OV-U144). Handlingene leser `u`. */
  const saken = $derived(slikDenVises(u));

  const alle = $derived(brevene(u));
  const traad = $derived(brevITraaden(alle, 'frist'));
  const k = $derived(kravetOgSvaretIFristen(u, alle));
  const dagene = $derived(kravdagene(u));
  const varselsvar = $derived(Map.groupBy(saken.spor.frist.svarPaaVarsler, (s) => s.dokument));
  const kravsvar = $derived(
    beggeDelene(u, 'frist').flatMap((s) => s.svar.filter((x) => !x.bareVarselet))
  );

  function punktene(b: Brevet) {
    return b.art === 'registrert' && !erRettet(b)
      ? punkteneIRegistreringene([b, ...b.ogsaaLagtTil]).filter(
          (p) => sporetTilPunktet(p) === 'frist'
        )
      : [];
  }

  const harKrav = (b: Brevet) =>
    dagene.has(b.id) || punktene(b).some((p) => p.art === 'krav' && p.avsender === 'TE');

  // En henvisning i et dokument er valgfri. Uten den viser vi bare datoen for svaret.
  function kravVedSvaret(b: Brevet): Brevet[] | null {
    if (b.art === 'svar') {
      const svar = kravsvar.find((s) => s.dokument === b.id);
      const krav = svar && brevMedElement(u, svar.gjelder);
      return krav ? [krav] : null;
    }
    const svar = punktene(b).filter((p) => p.art === 'svar' && p.avsender === 'BH');
    if (!svar.length) return null;
    const krav = traad.filter(
      (k) =>
        svar.some(
          (p) =>
            p.svarer_paa?.hendelse === k.id ||
            k.ogsaaLagtTil.some((r) => r.id === p.svarer_paa?.hendelse)
        ) && harKrav(k)
    );
    return krav.length || svar.some((p) => !p.svarer_paa) ? krav : null;
  }

  const foresporsler = $derived(sporvisning?.foresporsler ?? []);
  const akseptfrist = $derived(akseptfristen(u, 'frist'));
  const varsel = $derived(saken.spor.frist.varsler['33.4'] ?? null);
  const varselbrev = $derived(varsel ? (alle.find((b) => b.id === varsel.dokument) ?? null) : null);
  $effect(() => {
    onoeverst?.(oeverst);
    return () => onoeverst?.(undefined);
  });
</script>

<!-- Dagene for hver frist øverst i registreringene i høyre kolonne (U-12). Tråden viser dem ikke
     (#3106). -->
{#snippet oeverst(b: Brevet)}
  {@const frister = dagene.get(b.id)}
  {#if frister}
    <p class="kravtall">{FRISTEN.kravdagene(frister)}</p>
  {/if}
{/snippet}

<!-- VS-U97 E6: Datoen for utsagnet, også når partene oppgir ulike datoer. -->
{#snippet datoene(b: Brevet, hva: 'krav' | 'svar')}
  {#if b.art === 'registrert'}
    {#each registreringene(b) as r (r.id)}
      {#if r.sendt}<p>{FRISTEN.utsagn(hva, r.sendt, r.lagtTilAv)}</p>{/if}
    {/each}
  {:else}
    <p>{FRISTEN.utsagn(hva, b.registrert)}</p>
  {/if}
{/snippet}

{#snippet vedSvaret(b: Brevet, krav: Brevet[])}
  <Melding art="info" levende={false}>
    {#each krav as k (k.id)}{@render datoene(k, 'krav')}{/each}
    {@render datoene(b, 'svar')}
    <p>{FRISTEN.sentSvar}</p>
    {#if oninnlegg}
      <Knapp variant="lenke" kompakt onclick={() => oninnlegg?.(b.id)}
        >{FRISTEN.innleggOmSvaret}</Knapp
      >
    {/if}
  </Melding>
{/snippet}

<!-- Datoen under brevet med varselet, veiledningen under forespørselen og akseptfristen over
     handlingene ved byggherrens svar (U-8, U-9, U-11, HF-U23 punkt 4). -->
{#snippet nederst(b: Brevet)}
  {#each foresporsler.filter((f) => f.hendelse === b.id || b.ogsaaLagtTil.some((r) => r.id === f.hendelse)) as f (f.foresporsel)}
    <Melding art="info" levende={false}>
      {#each opplysninger(u, f, alle, levering) as linje, i (i)}<p>{linje}</p>{/each}
      {#if f.venterPaaDagene}<p>
          <!-- #2485: regnet fra datoen brevet ble sendt; datoen det ble lagt til står i raden. -->
          {FRISTEN.foresporsel(
            b.sendt ?? b.registrert,
            kalenderdager(b.sendt ?? b.registrert, dagensDato())
          )}
        </p>{/if}
    </Melding>
  {/each}
  {#each varselsvar.get(b.id) ?? [] as svar (svar.id)}
    {#each svar.standpunkter as p (p.id)}
      {#if p.art === 'spesifisering' || p.art === 'ikke_svar' || (p.art === 'rettidighet' && p.hjemmel === '33.6.2')}
        <Melding art="info" levende={false}>
          <p>{FRISTEN.standpunkt(p)}</p>
          {#if p.art === 'ikke_svar'}<p>{FRISTSVAR.utenVirkning}</p>{/if}
        </Melding>
      {/if}
    {/each}
  {/each}
  {#if part === 'TE' && b.art === 'svar'}
    {@const svar = kravsvar.find((s) => s.dokument === b.id)}
    {@const linjer = svar ? omForesporslene(u, svar, foresporsler, alle, levering) : []}
    {#if linjer.length}<Melding art="info" levende={false}>
        {#each linjer as linje (linje)}<p>{linje}</p>{/each}
      </Melding>{/if}
  {/if}
  {#if harKrav(b)}
    <Melding art="info" levende={false}>
      {@render datoene(b, 'krav')}
      <p>{FRISTEN.svarfrist}</p>
      {#if b.art === 'registrert' && part === 'BH' && oninnlegg}
        <Knapp variant="lenke" kompakt onclick={() => oninnlegg?.(b.id)}
          >{FRISTEN.innleggOmKravet}</Knapp
        >
      {/if}
    </Melding>
  {/if}
  {#if part === 'TE'}
    {@const krav = kravVedSvaret(b)}
    {#if krav}{@render vedSvaret(b, krav)}{/if}
  {/if}
  <Datolinjer {b} {akseptfrist} />
{/snippet}

<!-- Trekket står i sporhodet, som på siden for forholdet (#2642). -->
{#snippet hodemerknad()}
  <Trekkmerknad {u} spor="frist" brev={alle} />
  {@render merknad?.()}
{/snippet}

<Sporside tittel={FRISTEN.tittel} siste={traad.at(-1)} merknad={hodemerknad}>
  <Brevtraad
    brev={traad}
    {traadlenkene}
    spor="frist"
    {levering}
    medLeveringstid={foresporsler.map((f) => f.hendelse)}
    brevMedAkseptfrist={akseptfrist?.brev}
    {vedleggslevering}
    deler={traaddelene(u)}
    fulgtOpp={oppfoelgingene(u, alle)}
    {forslag}
    {nederst}
    {vist}
    {smal}
    {uleste}
    {onles}
    {handlingerVed}
    {handling}
    {brevet}
  />
</Sporside>

<VarslerOgDatoer {u} {alle} spor="frist" {onles} />
<IkkeSendtSomBrev {u} {alle} spor="frist" {onles} />
{@render varselblokk?.()}

{#if k}
  <KravetOgSvaretIFristen
    {k}
    {u}
    {alle}
    {fristtabell}
    {sporvisning}
    onforholdet={onspor && (() => onspor('forhold'))}
  />
{:else if varselbrev}
  <Kravkort tittel={FRISTEN.utenKrav}>
    <p class="ikke-angitt">{FRISTEN.ikkeAngitt(varselbrev)}</p>
  </Kravkort>
{/if}

<style>
  .ikke-angitt {
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
