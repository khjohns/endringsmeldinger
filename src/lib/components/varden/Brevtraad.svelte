<!--
  Brevtråden, felles for sidene for forholdet, vederlaget og fristen (#1898, system.md «Brevene»):
  brevene nyest først, med parten i ringen, datoen, hva brevet er og brevnummeret, og en kortere rad
  for registrert korrespondanse (U-5 og U-8 i BF-44). Kalleren velger brevene med `brevITraaden`.
  «Les brevet» viser brevet slik det ble sendt i høyre kolonne, og under 1181 px i raden (U-16).
  Handlingen står ved brevet den svarer på. Under hodet på et brev om forholdet står TEs
  beskrivelse og datoen TE oppgir, eller byggherrens standpunkter med lagene brevet ga dem (OV-U32)
  og begrunnelsen.
-->
<script lang="ts">
  import { ChevronDown, ChevronUp, File, Search, X } from 'lucide-svelte';
  import { tick, type Snippet } from 'svelte';
  import { finnBrev } from './brevsoek';
  import type { Part, Spor } from '#kjerne/typer.ts';
  import type { BrevetISporet } from '#lib/kjernesak/kontekst.svelte.ts';
  import Knapp from './Knapp.svelte';
  import Melding from './Melding.svelte';
  import Rettingslinjer from './Rettingslinjer.svelte';
  import Sitat from './Sitat.svelte';
  import Stansetlevering from './Stansetlevering.svelte';
  import {
    flaten,
    sidene,
    type Brevet,
    type Brevref,
    type Brevinnholdet,
    type Datolinjene,
    type Leveringen,
  } from './lesing';
  import {
    FORHOLDET,
    INNLEGGET,
    LEGG_TIL,
    TRAADEN,
    VEDERLAGET,
    brevref,
    kortDatoMedAar,
  } from './tekster';

  let {
    brev,
    spor,
    deler = new Map(),
    innhold = new Map(),
    paaberopelse,
    svarPaaForholdet,
    fulgtOpp = new Map(),
    eldreKrav = new Set(),
    dokumentasjon,
    sammeDag = new Map(),
    venterPaaSvar,
    forslag,
    korrigerbare = [],
    datoene = new Map(),
    rettbare = [],
    onrett,
    lukketNaa = false,
    lukketVed,
    vist = null,
    smal = false,
    uleste = new Set(),
    onles,
    onkorriger,
    handlingerVed = [],
    handling,
    brevet,
    oeverst,
    nederst,
    levering = new Map(),
    vedleggslevering = new Map(),
    traadlenkene,
  }: {
    /** Brevene i tråden i rekkefølgen i journalen (`brevITraaden`). Tråden viser dem nyest først. */
    brev: Brevet[];
    /**
     * Siden tråden står på, som gir overskriften. Tråden på siden for forholdet er tråden for hele
     * saken (oppdragsgiver 30.11).
     */
    spor: Spor;
    /** Brevenes del i hvert spor, med tilstanden og relasjonene fra kjernen (`brevtraaden`). */
    deler?: ReadonlyMap<string, readonly BrevetISporet[]>;
    /** Innholdet i brevene med krav eller svar om forholdet (`brevinnholdene`). */
    innhold?: Map<string, Brevinnholdet>;
    /** Brevparet som kan sammenlignes på siden for forholdet. */
    paaberopelse?: string;
    svarPaaForholdet?: string;
    /** Brevet som følger opp et eldre krav, etter brevet med det eldre (`oppfoelgingene`). */
    fulgtOpp?: Map<string, Brevref>;
    /**
     * Brevene med et krav et senere krav i sporet følger opp (`eldreKravISporet`). Tallet i
     * kravet øverst står dempet, også når tittelen ikke er det fordi brevet har et krav som
     * gjelder i et annet spor (U-5 i BF-44).
     */
    eldreKrav?: ReadonlySet<string>;
    /** De registrerte brevene kjernen ikke vurderer innholdet i (OV-U19). */
    dokumentasjon: string[];
    /** Brevene kjernen har sammenliknet med et brev sendt samme dag (`sendtSammeDag`, OV-U104). */
    sammeDag?: ReadonlyMap<string, readonly Brevref[]>;
    /** Sporets betegnelse er «Svar ikke registrert» (MM-U30). */
    venterPaaSvar: boolean;
    /** Totalentreprenørens neste brev som forslag, stiplet øverst i tråden (#2610, #2626). */
    forslag?: Snippet;
    /** Opplysningene om datoen kjernen tilbyr å korrigere (`korrigere:<id>`, MM-U59 punkt 10). */
    korrigerbare?: string[];
    /** Datoene for varslene og kravene lagt til, og rettingene av dem, per brev (`datolinjene`). */
    datoene?: ReadonlyMap<string, Datolinjene>;
    /** Varslene og kravene kjernen tilbyr TE å rette datoen for (`rette_datoen:<id>`, BF-50). */
    rettbare?: readonly string[];
    onrett?: (gjelder: string) => void;
    /** Saken er lukket nå, når handlingen «Korriger datoen» tilbys (MM-U51). */
    lukketNaa?: boolean;
    /** Saken var lukket da brevet ble sendt (MM-U50, GR-U27). */
    lukketVed?: (brev: string) => boolean;
    /** Brevet som vises ved siden av tråden, eller i raden når `smal`. */
    vist?: string | null;
    /** Under 1181 px står brevet i raden, ikke i høyre kolonne (U-16). */
    smal?: boolean;
    uleste?: ReadonlySet<string>;
    onles: (id: string, beholdFokus?: boolean) => void;
    onkorriger?: (opplysning: string) => void;
    /** Brevene som har en handling ved seg, den brevet svarer på (U-16). */
    handlingerVed?: readonly string[];
    /** Handlingene ved brevet med ID-en. */
    handling?: Snippet<[string]>;
    /** Brevet slik det ble sendt, i raden. */
    brevet?: Snippet<[Brevet]>;
    /**
     * Det siden viser først under hodet på brevet, som beløpet i et krav (U-12 i BF-44). Tallet i
     * kravet har klassen `kravtall`.
     */
    oeverst?: Snippet<[Brevet]>;
    /**
     * Det siden viser sist under brevet, over handlingen, som akseptfristen (U-11 i BF-44). Det
     * andre argumentet sier om brevet er åpent; en lukket rad viser bare akseptfristen og det som
     * har en handling (system.md, «Kompakte rader»).
     */
    nederst?: Snippet<[Brevet, boolean]>;
    /** Leveringen av brevene sendt herfra (`leveringene`). Et stanset brev sier det, også lukket (LV-U94). */
    levering?: ReadonlyMap<string, Leveringen>;
    /**
     * Leveringen av vedleggene (`vedleggsleveringene`). Et vedlegg som ikke er levert, sier det ved
     * filen (U-5 i BF-44), også i et registrert brev.
     */
    vedleggslevering?: ReadonlyMap<string, Leveringen>;
    traadlenkene?: Snippet;
  } = $props();
  const uid = $props.id();

  /** Teksten parten skrev i innlegget, som følger henvisningen i brevet (MM-U47 punkt 2). */
  const partensTekst = (b: Brevet) =>
    (b.avsnitt ?? []).flatMap((a) => a.utdypning?.trim() || []).join('\n\n');

  const nyestFoerst = $derived(brev.map((b, n) => ({ b, n })).reverse());
  /** Påberopelsen og svaret viser forklaringene side om side mens ett av dem leses. */
  const sammenlignes = $derived(
    paaberopelse &&
      svarPaaForholdet &&
      (vist === paaberopelse || vist === svarPaaForholdet || (smal && !vist))
      ? new Set([paaberopelse, svarPaaForholdet])
      : new Set<string>()
  );
  /** Skilletegnet i datolinja, med et ombrudd foran og fast mellomrom etter, så det følger leddet. */
  const SKILLE = ' ·\u00a0';
  const brevMedId = $derived(new Map(brev.map((b) => [b.id, b])));
  // En lenke i datolinja åpner brevet; korrespondanse uten brevtekst kan ikke vises. Brevet som
  // vises, står uten lenke, fordi «Les brevet» lukker det i raden under 1181 px.
  const kanLeses = $derived(new Set(brev.flatMap((b) => (b.avsnitt ? [b.id] : []))));

  let soekAapent = $state(false);
  let soek = $state('');
  let treffIndeks = $state(0);
  let soekeknapp: HTMLButtonElement;
  let felt = $state<HTMLInputElement>();
  let forrigeId = $state<string | null>(null);
  let fokusertRad = $state<string | null>(null);
  const forrigeBrev = $derived(forrigeId ? brevMedId.get(forrigeId) : undefined);
  const vistBrev = $derived(vist ? brevMedId.get(vist) : undefined);
  const hopp = $derived(!smal && nyestFoerst.findIndex(({ b }) => b.id === vist) > 1);
  const treff = $derived(
    finnBrev(
      nyestFoerst.map(({ b }) => b),
      soek
    )
  );
  const treffIdene = $derived([...treff.keys()]);
  const aktivIndeks = $derived(Math.min(treffIndeks, Math.max(0, treffIdene.length - 1)));

  const rad = (id: string) => document.getElementById(`${uid}-${id}`)?.closest('.brevrad');

  async function tilRad(id: string, medFokus: boolean) {
    await tick();
    const element = rad(id);
    element?.scrollIntoView?.({ block: 'nearest' });
    if (medFokus)
      element?.querySelector<HTMLButtonElement>('button.tittel')?.focus({ preventScroll: true });
  }

  async function visSoek() {
    if (soekAapent) return lukkSoek();
    soekAapent = true;
    await tick();
    felt?.focus();
  }

  function lukkSoek() {
    soekAapent = false;
    soek = '';
    treffIndeks = 0;
    soekeknapp.focus();
  }

  function tilTreff(steg: number) {
    if (!treffIdene.length) return;
    treffIndeks = (aktivIndeks + steg + treffIdene.length) % treffIdene.length;
    void tilRad(treffIdene[treffIndeks]!, false);
  }

  function soekeTast(e: KeyboardEvent) {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      lukkSoek();
    } else if (e.key === 'Enter' && e.currentTarget === felt) {
      e.preventDefault();
      tilTreff(e.shiftKey ? -1 : 1);
    }
  }

  function radTast(e: KeyboardEvent, n: number) {
    let neste: number;
    switch (e.key) {
      case 'ArrowUp':
        neste = n - 1;
        break;
      case 'ArrowDown':
        neste = n + 1;
        break;
      case 'Home':
        neste = 0;
        break;
      case 'End':
        neste = nyestFoerst.length - 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    const id = nyestFoerst[neste]?.b.id;
    if (id) void tilRad(id, true);
  }

  function aapneFraRad(id: string) {
    forrigeId = null;
    onles(id, true);
    void tilRad(id, true);
  }

  function hoppTilBrev(id: string) {
    forrigeId = vist;
    onles(id, true);
    void tilRad(id, true);
  }
</script>

<div class="traadhode">
  <h3 id={`${uid}-tittel`}>
    {TRAADEN.tittel(spor)}<span class="visually-hidden">{TRAADEN.rekkefolge}</span>
  </h3>
  <div class="traadvalg">
    {@render traadlenkene?.()}
    <button
      class="soekeknapp"
      type="button"
      bind:this={soekeknapp}
      aria-label={TRAADEN.finn}
      aria-expanded={soekAapent}
      aria-controls={soekAapent ? `${uid}-soekfelt` : undefined}
      onclick={visSoek}
    >
      <Search size={16} aria-hidden="true" />
    </button>
  </div>
</div>
{#if soekAapent}
  <div class="soek" id={`${uid}-soekfelt`} role="search" aria-label={TRAADEN.finn}>
    <label class="visually-hidden" for={`${uid}-soek`}>{TRAADEN.finn}</label>
    <input
      id={`${uid}-soek`}
      type="search"
      autocomplete="off"
      bind:this={felt}
      onkeydown={soekeTast}
      value={soek}
      oninput={(e) => {
        soek = e.currentTarget.value;
        treffIndeks = 0;
      }}
    />
    <span role="status">{soek.trim() ? TRAADEN.treff(aktivIndeks + 1, treffIdene.length) : ''}</span
    >
    <button
      class="soekeknapp"
      type="button"
      aria-label={TRAADEN.forrigeTreff}
      onkeydown={soekeTast}
      disabled={!treffIdene.length}
      onclick={() => tilTreff(-1)}><ChevronUp size={16} aria-hidden="true" /></button
    >
    <button
      class="soekeknapp"
      type="button"
      aria-label={TRAADEN.nesteTreff}
      onkeydown={soekeTast}
      disabled={!treffIdene.length}
      onclick={() => tilTreff(1)}><ChevronDown size={16} aria-hidden="true" /></button
    >
    <button
      class="soekeknapp"
      type="button"
      aria-label={TRAADEN.lukkSoek}
      onkeydown={soekeTast}
      onclick={lukkSoek}><X size={16} aria-hidden="true" /></button
    >
  </div>
{/if}
{#if (forrigeBrev?.nummer != null && forrigeBrev.id !== vist) || (hopp && vistBrev?.avsnitt && vistBrev.nummer != null)}
  <div class="traadnav">
    {#if forrigeBrev?.nummer != null && forrigeBrev.id !== vist}
      <button type="button" class="brevlenke" onclick={() => aapneFraRad(forrigeBrev.id)}>
        {TRAADEN.tilbake(forrigeBrev.nummer)}
      </button>
    {/if}
    {#if hopp && vistBrev?.avsnitt && vistBrev.nummer != null}
      <button type="button" class="brevlenke" onclick={() => tilRad(vistBrev.id, true)}>
        {TRAADEN.hopp(vistBrev.nummer)}
      </button>
    {/if}
  </div>
{/if}
<ol class="traad" aria-labelledby={`${uid}-tittel`}>
  {#if forslag}
    <li class="brevrad tom">
      <span class="part" aria-hidden="true">TE</span>
      <div class="handling">{@render forslag()}</div>
    </li>
  {/if}
  {#if venterPaaSvar}
    <li class="brevrad tom">
      <span class="part" aria-hidden="true">BH</span>
      <p>{FORHOLDET.svarIkkeRegistrert}</p>
    </li>
  {/if}
  {#each nyestFoerst as { b, n }, radnummer (b.id)}
    {@const registrert = b.art === 'registrert'}
    {@const i = innhold.get(b.id)}
    {@const fulgt = fulgtOpp.get(b.id)}
    <!-- OV-U104: merknaden står ved korrespondansen som er lagt til, ikke ved brevet fra løsningen. -->
    {@const samme = registrert ? (sammeDag.get(b.id) ?? []) : []}
    {@const kortTittel =
      b.id === paaberopelse &&
      b.avsender === 'TE' &&
      b.art === 'krav' &&
      b.spor.length === 1 &&
      !i?.gjelderPaalegg}
    {@const hva = kortTittel ? TRAADEN.paaberopelsen : TRAADEN.hva(b)}
    {@const valgt = vist === b.id}
    {@const tilHoeyre = valgt && !smal && !!b.avsnitt}
    {@const utdrag = !valgt ? treff.get(b.id) : null}
    {@const brevbetjening = b.avsnitt && !tilHoeyre ? (valgt ? TRAADEN.lukk : TRAADEN.les) : null}
    <!-- Bare brevet som vises, er åpent. Korrespondanse uten brevtekst kan ikke vises og står
         alltid med det som er lagt til. -->
    {@const aapen = valgt || b.avsnitt === null}
    {@const sammenlign = !aapen && !!i && !utdrag && sammenlignes.has(b.id)}
    {@const delene = deler.get(b.id) ?? []}
    {@const flate = flaten(delene, spor)}
    {@const ledd = TRAADEN.datolinja(delene, spor, (id) => brevMedId.get(id))}
    {@const vedlegg = aapen ? b.vedlegg : b.vedlegg.slice(0, 2)}
    {@const felles = registrert ? sidene(b) : []}
    <!-- Datoen er når brevet kom i saken; sendedatoen parten oppgir for et registrert brev står
         i linja under (svar 1 A i #1999). -->
    {@const datoen = b.registrert}
    <li
      class="brevrad"
      class:kompakt={registrert}
      class:lukket={!aapen && !sammenlign}
      class:eldre={!!fulgt}
      class:valgt
      class:treff={treff.has(b.id)}
      class:aktivt-treff={treffIdene[aktivIndeks] === b.id}
      data-brev-id={b.id}
      class:gjeldende={flate === 'gjeldende'}
      aria-current={valgt ? 'true' : undefined}
      onfocusin={() => (fokusertRad = b.id)}
      onfocusout={(e) => {
        if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)))
          fokusertRad = null;
      }}
    >
      <!-- Partene skilles med form: BH har fylt ring, TE åpen (oppdragsgiver 06.11, #1646). -->
      <span class="part" class:bh={b.avsender === 'BH'} aria-hidden="true">{b.avsender}</span>
      <div class="rad">
        <h4 id={`${uid}-${b.id}`}>
          <button
            type="button"
            class="tittel"
            tabindex={valgt || (!vist && radnummer === 0) ? 0 : -1}
            aria-label={brevbetjening ? TRAADEN.knappenavn(brevbetjening, b, hva) : undefined}
            aria-describedby={`${uid}-${b.id}-avsender`}
            aria-expanded={smal && b.avsnitt ? valgt : undefined}
            data-les={b.avsnitt && !tilHoeyre ? b.id : undefined}
            onkeydown={(e) => radTast(e, radnummer)}
            onclick={() => {
              if (b.avsnitt) forrigeId = null;
              if (!tilHoeyre) onles(b.id, !smal);
            }}>{hva}</button
          ><span id={`${uid}-${b.id}-avsender`} class="visually-hidden"
            >{TRAADEN.fra(b.avsender)}</span
          >
        </h4>
        <!-- Datoen og relasjonene flyter som tekst i kolonnen etter nummeret, og skilletegnet
             følger leddet etter seg, så det ikke blir stående alene ved et linjeskift. -->
        <p class="dato">
          <span class="nr">{b.nummer === null ? TRAADEN.lagtTil : TRAADEN.nummer(b.nummer)}</span>
          <span class="linja"
            >{kortDatoMedAar(datoen)}{#each ledd as linje, j (j)}
              <span class="rel"
                ><span aria-hidden="true">{SKILLE}</span
                >{#each linje as l, k (k)}{#if 'brev' in l}{#if kanLeses.has(l.brev.id) && l.brev.id !== vist}<button
                        type="button"
                        class="brevlenke"
                        tabindex={fokusertRad === b.id ? 0 : -1}
                        onclick={() => hoppTilBrev(l.brev.id)}>{brevref(l.brev)}</button
                      >{:else}{brevref(l.brev)}{/if}{:else if l.sterk}<span class="gjelder"
                      >{l.tekst}</span
                    >{:else}{l.tekst}{/if}{/each}</span
              >{/each}{#if uleste.has(b.id)}<span class="ulest"
                ><span aria-hidden="true">{SKILLE}</span>{TRAADEN.ulest}</span
              >{/if}</span
          >
        </p>
        <span class="meta">
          {#if registrert}
            <!-- U-10 og U-11 i BF-49: kategorien, og merket så lenge den står som dokumentasjon. -->
            <span
              >{dokumentasjon.includes(b.id)
                ? TRAADEN.dokumentasjon
                : LEGG_TIL.merke[b.kategori ?? 'dokumentasjon']}</span
            >
            {#if b.ikkeFyltUt && !b.rettetAv}<span class="merke">{LEGG_TIL.ikkeFyltUt}</span>{/if}
          {/if}
          {#if b.art === 'innlegg'}<span>{INNLEGGET.merke}</span>{/if}
          {#if brevbetjening}
            <span class="les" class:alltid={valgt} aria-hidden="true">{brevbetjening}</span>
          {/if}
          {#if flate === 'enige'}
            <svg
              class="enighetsmerke"
              aria-hidden="true"
              viewBox="0 0 20 20"
              width="18"
              height="18"
            >
              <circle cx="10" cy="10" r="10" fill="currentColor" />
              <path d="m5 10 3.5 3.5L15 6.5" fill="none" stroke="var(--surface)" stroke-width="2" />
            </svg>
          {/if}
        </span>
      </div>
      {#if utdrag}
        <p class="soekeutdrag">{utdrag.foer}<mark>{utdrag.ord}</mark>{utdrag.etter}</p>
      {/if}
      {#if registrert || i || datoene.has(b.id) || b.art === 'innlegg' || b.vedlegg.length || felles.length || oeverst || nederst || samme.length}
        <div class="innhold">
          {#if oeverst && aapen}
            <div class="oeverst" class:eldre-krav={eldreKrav.has(b.id)}>{@render oeverst(b)}</div>
          {/if}
          {#if registrert && felles.length}
            <!-- OV-U132, OV-U134, designvalget i #2922: det hver side oppga og la ved, side om side. -->
            <p class="datolinje">{TRAADEN.fellesraden(b, felles)}</p>
            <div class="sidene">
              {#each felles as side (side.lagtTilAv)}
                <div class="siden">
                  <p class="sidenavn">{TRAADEN.siden(side.lagtTilAv)}</p>
                  {#each side.registreringer as reg, k (k)}
                    {#each TRAADEN.sidensDatoer(reg, felles) as linje, m (m)}
                      <p class="sidelinje">{linje}</p>
                    {/each}
                  {/each}
                  {#if side.vedlegg.length}
                    <ul class="filer" aria-label={TRAADEN.vedleggeneLagtTilAv(side.lagtTilAv)}>
                      {#each side.vedlegg as fil, k (k)}
                        {@render filen(fil)}
                      {/each}
                    </ul>
                  {/if}
                </div>
              {/each}
            </div>
          {:else if registrert}
            <p class="datolinje">{TRAADEN.registrert(b)}</p>
            {#each b.sammeOppgittAv as p (p)}
              <p class="datolinje">{TRAADEN.sammeOppgittAv(p)}</p>
            {/each}
          {/if}
          {#if registrert}
            <!-- U-11 og U-12 i BF-49: hvilken registrering den nye retter, og at den gamle er erstattet. -->
            {#if b.retter}<p class="datolinje">{LEGG_TIL.retter(b.retter)}</p>{/if}
            {#if b.rettetAv}<p class="datolinje">{LEGG_TIL.rettet(b.rettetAv)}</p>{/if}
          {/if}
          {#if datoene.has(b.id)}
            <Rettingslinjer linjene={datoene.get(b.id)!} {rettbare} {onrett} />
          {/if}
          {#if samme.length}
            <Melding art="info" levende={false}>{LEGG_TIL.sammeDag(samme)}</Melding>
          {/if}
          {#if i && (aapen || sammenlign)}
            {#if i.standpunkter.some((l) => l.lag)}
              <ul class="lagene" aria-label={FORHOLDET.lagene}>
                {#each i.standpunkter as l, j (l.standpunkt.id)}
                  <li class:under={j > 0 && l.lag !== i.standpunkter[0]?.lag}>
                    {#if l.vilkaar?.length && l.vilkaar !== i.standpunkter[j - 1]?.vilkaar}<b
                        >{VEDERLAGET.lagetVilkaar(l.vilkaar, l.heller)}</b
                      >{/if}
                    <span>{FORHOLDET.standpunkt(l.standpunkt, l.brev, l.ordene)}</span>
                  </li>
                {/each}
              </ul>
            {:else}
              {#each i.standpunkter as l (l.standpunkt.id)}
                <p class="standpunkt">{FORHOLDET.standpunkt(l.standpunkt, l.brev, l.ordene)}</p>
              {/each}
            {/if}
            {#if kortTittel && i.utdypning && !i.opplysning?.korrigering && !(aapen && i.oppgitt)}
              <p class="utdrag">«{i.utdypning}»</p>
            {:else if i.utdypning || (aapen && i.oppgitt)}
              <Sitat
                etikett={i.utdypning
                  ? b.art === 'svar'
                    ? FORHOLDET.begrunnelsen
                    : i.opplysning?.korrigering
                      ? FORHOLDET.forklaringen
                      : kortTittel
                        ? null
                        : FORHOLDET.beskrivelse(i.gjelderPaalegg)
                  : null}
              >
                {#if i.utdypning}
                  <!-- Teksten kan være flere sider, så tråden viser de første tre linjene; hele står i brevet
                     (oppdragsgiver 06.11, #1646). -->
                  <p class="utdrag">«{i.utdypning}»</p>
                {/if}
                {#if aapen && i.oppgitt}
                  {@render oppgittDato(i, b.avsender)}
                {/if}
              </Sitat>
            {/if}
          {/if}
          {#if i && aapen}
            {#if i.sisteOpplysningVedSvaret}
              <Melding art="info" levende={false}
                >{FORHOLDET.sisteOpplysningVedSvaret(i.sisteOpplysningVedSvaret)}</Melding
              >
            {/if}
            {#if i.opplysning && !i.opplysning.korrigering && lukketNaa && onkorriger && korrigerbare.includes(i.opplysning.id)}
              <!-- Under brevet, ikke i det parten skrev (oppdragsgiver 06.11, #1646). -->
              <Melding art="info" levende={false}>{FORHOLDET.korrigerILukket}</Melding>
            {/if}
            {#if i.opplysning?.korrigering}
              {@const staar = FORHOLDET.korrigeringenStaar(
                lukketVed?.(b.id) ?? false,
                brev.slice(0, n).findLast((x) => x.art === 'svar' && x.spor.includes('forhold')) ??
                  null
              )}
              {#if staar}<Melding art="info" levende={false}>{staar}</Melding>{/if}
            {/if}
          {:else if i?.opplysning && onkorriger && korrigerbare.includes(i.opplysning.id)}
            <!-- Handlingen står ved brevet også når det er lukket, uten linja med «ifølge …»
                 (system.md, «Kompakte rader»). -->
            {@const o = i.opplysning}
            <div class="datolinje">
              <Knapp
                variant="lenke"
                kompakt
                aria-label={FORHOLDET.korrigerNavn(o.hva)}
                onclick={() => onkorriger(o.id)}>{FORHOLDET.korriger}</Knapp
              >
            </div>
          {/if}
          {#if b.art === 'innlegg'}
            <!-- MM-U47 punkt 2: brevet innlegget viser til, også i en lukket rad, og teksten parten
                 skrev når brevet er åpent. -->
            {@const til = brev.find(
              (x) => x.id === b.viserTil || x.ogsaaLagtTil.some((o) => o.id === b.viserTil)
            )}
            {@const tekst = aapen ? partensTekst(b) : ''}
            {#if til}<p class="datolinje">{INNLEGGET.viserTilBrev(til)}</p>{/if}
            {#if tekst}
              <Sitat>
                <p class="utdrag">«{tekst}»</p>
              </Sitat>
            {/if}
          {/if}
          {#if b.vedlegg.length && !felles.length}
            <ul class="filer" aria-label={TRAADEN.vedlegg(b)}>
              {#each vedlegg as fil, k (k)}
                {@render filen(fil)}
              {/each}
              {#if vedlegg.length < b.vedlegg.length}
                <li class="flere">{TRAADEN.flereVedlegg(b.vedlegg.length - vedlegg.length)}</li>
              {/if}
            </ul>
          {/if}
          {@render nederst?.(b, aapen)}
        </div>
      {/if}
      {#if levering.get(b.id)?.stanset}<div class="stanset">
          <Stansetlevering avsender={b.avsender} />
        </div>{/if}
      {#if valgt && smal && brevet}<div class="brevplass">{@render brevet(b)}</div>{/if}
      {#if handling && handlingerVed.includes(b.id)}<div class="handling">
          {@render handling(b.id)}
        </div>{/if}
    </li>
  {/each}
</ol>

<!-- U-5 i BF-44: leveringen står ved filen når vedlegget ikke er levert. -->
{#snippet filen(fil: Brevet['vedlegg'][number])}
  {@const l = vedleggslevering.get(fil.vedlegg_id)}
  {@const venter = l?.levert === null}
  <li class="fil" class:venter>
    <File size={14} aria-hidden="true" /><span class="navn">{fil.filnavn}</span>
    {#if venter}<span class="levering">{TRAADEN.vedleggetIkkeLevert(l.stanset)}</span>{/if}
  </li>
{/snippet}

{#snippet oppgittDato(i: Brevinnholdet, avsender: Part)}
  {@const o = i.opplysning}
  <!-- Handlingen står ved datoen, og etter en korrigering ved den siste (U-1 i BF-02A). -->
  <div class="datolinje">
    <p>
      {FORHOLDET.oppgitt(i.oppgitt!.hva, i.oppgitt!.dato, avsender)}
      {#if o?.forrige}{FORHOLDET.korrigerer(o.forrige)}{/if}
      {#if o?.korrigertI}{FORHOLDET.korrigertI(o.korrigertI)}{/if}
    </p>
    {#if o && onkorriger && korrigerbare.includes(o.id)}
      <Knapp
        variant="lenke"
        kompakt
        aria-label={FORHOLDET.korrigerNavn(o.hva)}
        onclick={() => onkorriger(o.id)}>{FORHOLDET.korriger}</Knapp
      >
    {/if}
  </div>
{/snippet}

<style>
  .traadhode {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-1) var(--spacing-4);
    justify-content: space-between;
    align-items: baseline;
    padding: var(--spacing-4) 0 0;
  }
  .traadvalg,
  .soek,
  .traadnav {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
  }
  .soek,
  .traadnav {
    margin: var(--spacing-2) var(--spacing-5) 0;
    font-size: 14px;
  }
  .traadnav {
    flex-wrap: wrap;
    column-gap: var(--spacing-4);
  }
  .soek {
    border: var(--rule);
    border-radius: var(--r-felt);
    background: var(--surface-inset);
    padding: 0 var(--spacing-1);
  }
  .soek input {
    flex: 1;
    width: 0;
    padding: var(--spacing-2);
    font: inherit;
    color: var(--ink);
    background: transparent;
  }
  .soek input::-webkit-search-cancel-button {
    display: none;
  }
  .soek [role='status'] {
    font-variant-numeric: tabular-nums;
  }
  .soekeknapp {
    display: inline-grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: var(--r-felt);
    color: var(--ink);
  }
  .soekeknapp:hover:not(:disabled) {
    background: var(--surface-inset);
  }
  .soekeknapp:disabled {
    opacity: 0.55;
  }
  .soekeknapp:focus-visible,
  .soek input:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 1px;
  }
  .ulest {
    color: var(--ink);
    font-weight: 600;
  }
  .treff {
    outline: 1px solid var(--rule-strong-color);
    outline-offset: -1px;
  }
  .aktivt-treff {
    outline: 2px solid var(--ink);
    outline-offset: -2px;
  }
  .soekeutdrag {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--ink-2);
    font-size: 14px;
  }
  .soekeutdrag mark {
    color: var(--ink);
    background: var(--surface-inset);
    font-weight: 600;
  }
  .traadhode h3 {
    font-size: 16px;
    font-weight: 600;
  }
  .traad {
    list-style: none;
    margin: var(--spacing-2) 0 0;
    padding: 0 0 var(--spacing-2);
  }
  .brevrad {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
    padding: var(--spacing-3) var(--spacing-5);
  }
  .brevrad:first-child {
    border-start-start-radius: var(--r-felt);
    border-start-end-radius: var(--r-felt);
  }
  .brevrad:last-child {
    border-end-start-radius: var(--r-felt);
    border-end-end-radius: var(--r-felt);
  }
  .brevrad + .brevrad {
    border-top: var(--rule-subtle);
  }
  /* Brevet som vises til høyre, har en strek i primærfargen og sier det i tekst (U-16). */
  .brevrad.valgt {
    box-shadow: inset 3px 0 0 var(--brand);
  }
  /* Streken går rett ut i hjørnet, så hjørnet på den siden er rett (#2911). */
  .brevrad.valgt {
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }
  .part {
    position: absolute;
    left: var(--spacing-5);
    top: var(--spacing-3);
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--surface);
    border: 1.5px solid var(--brand);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: var(--ink);
    z-index: 1;
  }
  .part.bh {
    background: var(--brand);
    color: var(--on-brand);
  }
  .rad,
  .innhold,
  .soekeutdrag,
  .stanset,
  .brevplass,
  .handling,
  .tom p {
    margin-left: 48px;
  }
  .rad {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 var(--spacing-3);
    align-items: baseline;
    min-height: 32px;
  }
  /* Datolinja har hele bredden, og «Les brevet» står ved tittelen, så linja ikke brytes for en
     knapp som er skjult (oppdragsgiver 30.11 i #2560). */
  .dato {
    grid-column: 1 / -1;
    grid-row: 1;
    display: flex;
    align-items: baseline;
    column-gap: 6px;
    color: var(--ink-3);
    font-size: 12px;
    line-height: 20px;
    font-variant-numeric: tabular-nums;
  }
  .linja {
    flex: 1;
    min-width: 0;
  }
  .nr {
    flex: none;
    min-width: 3.5em;
    font-weight: 500;
    color: var(--ink-2);
  }
  .nr::first-letter {
    text-transform: uppercase;
  }
  .rel {
    color: var(--ink-2);
  }
  .rel > span[aria-hidden] {
    color: var(--ink-3);
  }
  .gjelder {
    color: var(--ink);
    font-weight: 500;
  }
  .brevlenke {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: var(--ink-2);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }
  .brevlenke:hover {
    color: var(--ink);
  }
  .brevlenke:focus-visible,
  .tittel:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
    border-radius: 2px;
  }
  /* Tittelen er radens knapp for både pekeren og tastaturet. */
  .tittel {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .tittel:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  /* «Les brevet» står bare ved pekeren og fokus, men kan alltid nås med tastaturet. */
  .les:not(.alltid) {
    opacity: 0;
  }
  .brevrad:hover .les,
  .brevrad:focus-within .les {
    opacity: 1;
  }
  /* Uten peker kommer «Les brevet» aldri fram, så det tar ingen plass, og tittelen får bredden
     fram til haken eller kanten av raden (#2911). */
  @media (max-width: 560px), (hover: none) {
    .les:not(.alltid) {
      display: none;
    }
    .rad:not(:has(.meta > :not(.les:not(.alltid)))) {
      grid-template-columns: minmax(0, 1fr);
    }
    .rad:not(:has(.meta > :not(.les:not(.alltid)))) .meta {
      display: none;
    }
  }
  .brevrad + .brevrad.gjeldende,
  .brevrad.gjeldende + .brevrad {
    border-top: 1px solid var(--brevskille);
  }
  /* Haken og flaten sier hvor brevet står, og datolinja sier det samme i tekst (system.md,
     «Farge som betyr noe», WCAG 1.4.1). Den åpne ringen for TE får flaten den står på. */
  .enighetsmerke {
    flex: none;
    color: var(--enighetsmerke);
  }
  .gjeldende .nr {
    color: var(--brand);
    font-weight: 700;
  }
  .brevrad.gjeldende,
  .brevrad.gjeldende .part:not(.bh) {
    background: var(--flate-gjeldende);
  }
  .lukket {
    gap: var(--spacing-1);
    padding-top: 10px;
    padding-bottom: 10px;
  }
  .lukket .part {
    top: 10px;
  }
  .flere {
    align-self: center;
    font-size: 12px;
    color: var(--ink-3);
  }
  h4 {
    grid-column: 1;
    grid-row: 2;
    min-width: 0;
    font-size: 16px;
    font-weight: 600;
    line-height: 24px;
    color: var(--ink);
  }
  .eldre h4 {
    color: var(--ink-2);
    font-weight: 500;
  }
  /* Står øverst i raden, ikke på baselinjen: en tom kolonne ville flyttet tittelen ned (#2911). */
  .meta {
    grid-column: 2;
    grid-row: 2;
    align-self: start;
    display: flex;
    align-items: center;
    gap: var(--spacing-4);
    min-height: 24px;
    font-size: 12px;
    color: var(--ink-3);
    white-space: nowrap;
  }
  .meta .merke {
    color: var(--ink-2);
    font-weight: 600;
    padding: 1px var(--spacing-2);
    border: 1px solid var(--rule-strong-color);
    border-radius: var(--r-merke);
  }
  .innhold {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
  }
  .oeverst {
    display: contents;
  }
  /* Beløpet eller dagene i kravet (U-12 i BF-44), dempet i et eldre krav som tittelen (U-5). */
  .oeverst :global(.kravtall) {
    font-size: 16px;
    font-weight: 500;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }
  .oeverst.eldre-krav :global(.kravtall) {
    font-weight: 400;
    color: var(--ink-2);
  }
  .kompakt {
    padding-top: var(--spacing-2);
    padding-bottom: var(--spacing-2);
  }
  .kompakt .part {
    top: 9px;
    left: 24px;
    width: 24px;
    height: 24px;
    font-size: 10px;
  }
  .kompakt h4 {
    font-size: 14px;
    font-weight: 500;
    color: var(--ink-2);
  }
  .datolinje {
    font-size: 14px;
    color: var(--ink-2);
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: var(--spacing-3);
  }
  .standpunkt {
    font-size: 14px;
    color: var(--ink);
  }
  .lagene {
    display: grid;
    gap: var(--spacing-2);
    font-size: 14px;
  }
  .lagene li {
    display: grid;
    gap: var(--spacing-1);
  }
  .lagene b {
    font-weight: 600;
  }
  .lagene .under {
    color: var(--ink-3);
  }
  .lagene .under b {
    font-weight: 500;
  }
  .utdrag {
    font-family: var(--font-sans);
    font-size: 14px;
    line-height: 1.5;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }
  .sidene {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
    gap: var(--spacing-4) var(--spacing-5);
  }
  .siden {
    display: grid;
    align-content: start;
    gap: var(--spacing-1);
  }
  .sidenavn {
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
  }
  .sidelinje {
    font-size: 14px;
    color: var(--ink-2);
  }
  .siden .filer {
    margin-top: var(--spacing-1);
  }
  .filer {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-2);
  }
  .fil {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-2);
    min-height: 32px;
    max-width: 100%;
    padding: var(--spacing-1) 10px;
    border: var(--rule);
    border-radius: var(--r-felt);
    font-size: 12px;
    font-weight: 500;
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  .fil :global(svg) {
    flex: none;
    color: var(--ink-3);
  }
  .fil.venter {
    flex-wrap: wrap;
    row-gap: 2px;
    border-style: dashed;
  }
  .fil .levering {
    font-weight: 400;
    color: var(--ink-3);
  }
  .brevplass {
    position: relative;
    z-index: 1;
  }
  .stanset {
    padding-top: var(--spacing-2);
  }
  .handling {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-2);
    padding-top: var(--spacing-1);
  }
  /* Lenkene ved brevet står like tett som lenkene ved datoen over dem (#2591). */
  .handling:has(> :global(.lenker:first-child)) {
    padding-top: 0;
  }
  .tom p {
    font-size: 14px;
    color: var(--ink-3);
    line-height: 32px;
  }
  .tom .part {
    border-style: dashed;
    color: var(--ink-3);
  }
  @media (max-width: 720px) {
    .lagene li {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 560px) {
    .brevrad {
      padding-left: var(--spacing-4);
      padding-right: var(--spacing-4);
    }
    .rad,
    .innhold,
    .soekeutdrag,
    .stanset,
    .brevplass,
    .handling,
    .tom p {
      margin-left: 40px;
    }
    .part {
      left: var(--spacing-3);
    }
    .kompakt .part {
      left: var(--spacing-4);
    }
    /* På smal skjerm går brevet ut til kantene av kortet (U-16). */
    .brevplass {
      margin-left: calc(-1 * var(--spacing-4));
      margin-right: calc(-1 * var(--spacing-4));
    }
  }
  /* Lenkene ved datoen og ved brevet står tett, så treffflatene deles der de møtes (#2591). */
  .datolinje :global(.knapp.kompakt::after) {
    inset: -2px -4px;
  }
  @media (min-width: 1181px) {
    :global(.sporlesing) .traadhode {
      padding: 28px 0 0;
    }
    :global(.sporlesing) .traadhode h3 {
      font-size: 18px;
      font-weight: 700;
    }
    :global(.sporlesing) .brevrad:not(.lukket, .kompakt) {
      padding-block: var(--spacing-5);
    }
    :global(.sporlesing) .brevrad:not(.lukket, .kompakt) .part {
      top: var(--spacing-5);
    }
    :global(.sporlesing) .handling :global(.knapp) {
      font-size: 14px;
    }
  }
</style>
