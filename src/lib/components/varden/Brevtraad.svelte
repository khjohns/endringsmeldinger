<!--
  Brevtråden, felles for sidene for forholdet, vederlaget og fristen (#1898, system.md «Brevene»):
  brevene nyest først, med parten i ringen, datoen, hva brevet er og brevnummeret, i én radform for
  alle oppføringene (U-5 og U-8 i BF-44, system.md «Brevtråden, versjon 3»). Tittelen åpner brevet
  eller registreringene av korrespondanse lagt til (U-16 i BF-49). Kalleren velger brevene
  med `brevITraaden`.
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
    enighetsparet,
    flaten,
    nyeKravversjoner,
    registreringene,
    type Brevet,
    type Brevref,
    type Brevinnholdet,
    type Datolinjene,
    type Leveringen,
  } from './lesing';
  import { FORHOLDET, LEGG_TIL, REGISTRERT, TRAADEN, VEDERLAGET, kortDatoMedAar } from './tekster';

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

  const nyestFoerst = $derived(brev.map((b, n) => ({ b, n })).reverse());
  /** Påberopelsen og svaret viser forklaringene side om side mens ett av dem leses. */
  const sammenlignes = $derived(
    paaberopelse &&
      svarPaaForholdet &&
      (vist === paaberopelse || vist === svarPaaForholdet || (smal && !vist))
      ? new Set([paaberopelse, svarPaaForholdet])
      : new Set<string>()
  );
  /**
   * Skilletegnet foran et ledd i datolinja, som skjules når leddet begynner en ny linje (#3088).
   * Mellomrommene gir teksten form når den leses uten stil, og faller bort i visningen.
   */
  const SKILLE = ' · ';
  /** Skilletegnet i linja under tittelen, med fast mellomrom etter, så det følger leddet. */
  const SKILLE_I_TEKST = ' ·\u00a0';
  /** Linja kan brytes foran antall vedlegg, og skilletegnet følger antallet. */
  const MELLOMROM = ' ';
  const brevMedId = $derived(new Map(brev.map((b) => [b.id, b])));
  const nyeKrav = $derived(nyeKravversjoner(deler));
  /** Den gjeldende påberopelsen har kort tittel når overskriften navngir forholdet (system.md, versjon 2). */
  const erKort = (b: Brevet) =>
    b.id === paaberopelse &&
    b.avsender === 'TE' &&
    b.art === 'krav' &&
    b.spor.length === 1 &&
    !innhold.get(b.id)?.gjelderPaalegg;
  /** Tittelen raden viser, som søket også leser (#3088). */
  const tittelen = (b: Brevet) =>
    erKort(b)
      ? TRAADEN.paaberopelsen
      : TRAADEN.traadtittel(
          b,
          (nyeKrav.get(b.id) ?? []).map((id) => brevMedId.get(id))
        );
  let soekAapent = $state(false);
  let soek = $state('');
  let treffIndeks = $state(0);
  let soekeknapp: HTMLButtonElement;
  let felt = $state<HTMLInputElement>();
  let forrigeId = $state<string | null>(null);
  let fokusertRad = $state<string | null>(null);
  /**
   * Brevene der symbolet fremheves mens pekeren eller fokus står på ringen, tittelen eller en
   * henvisning (#3086). Pekeren og fokus har hver sin, så den ene ikke slukker den andre.
   */
  let underPekeren = $state<readonly string[]>([]);
  let underFokus = $state<readonly string[]>([]);
  const pekerPaa = $derived(new Set([...underPekeren, ...underFokus]));
  const forrigeBrev = $derived(forrigeId ? brevMedId.get(forrigeId) : undefined);
  const treff = $derived(
    finnBrev(
      nyestFoerst.map(({ b }) => b),
      soek,
      tittelen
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
{#if forrigeBrev?.nummer != null && forrigeBrev.id !== vist}
  <div class="traadnav">
    <button type="button" class="brevlenke" onclick={() => aapneFraRad(forrigeBrev.id)}>
      {TRAADEN.tilbake(forrigeBrev.nummer)}
    </button>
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
    {@const regs = registrert ? registreringene(b) : []}
    {@const begge = new Set(regs.map((r) => r.lagtTilAv)).size > 1}
    {@const side = registrert ? b.lagtTilAv : b.avsender}
    {@const sendt = REGISTRERT.sendt(regs)}
    {@const kortTittel = erKort(b)}
    {@const hva = tittelen(b)}
    {@const valgt = vist === b.id}
    {@const tilHoeyre = valgt && !smal}
    <!-- Filnavnene står aldri i raden for korrespondanse lagt til, så treffet i et filnavn står der
         også når den er valgt (U-16 i BF-49). -->
    {@const funnet = treff.get(b.id)}
    {@const utdrag =
      !valgt || (b.art === 'registrert' && funnet?.utdrag?.vedlegg) ? funnet?.utdrag : null}
    {@const titteltreff = funnet?.tittel}
    {@const brevbetjening = b.avsnitt && !tilHoeyre ? (valgt ? TRAADEN.lukk : TRAADEN.les) : null}
    {@const aapen = valgt}
    {@const sammenlign = !aapen && !!i && !utdrag && sammenlignes.has(b.id)}
    {@const delene = deler.get(b.id) ?? []}
    {@const flate = flaten(delene, spor)}
    {@const paret = enighetsparet(delene, spor)}
    <!-- MM-U47 punkt 2: brevet innlegget viser til, også når registreringen står i motpartens. -->
    {@const ledd = [
      ...(b.art === 'innlegg'
        ? [
            TRAADEN.innlegget(
              brev.find(
                (x) => x.id === b.viserTil || x.ogsaaLagtTil.some((o) => o.id === b.viserTil)
              )
            ),
          ]
        : []),
      ...(registrert ? [[{ tekst: REGISTRERT.lagtTilAv(regs) }]] : []),
      ...TRAADEN.datolinja(delene, spor, (id) => brevMedId.get(id)),
    ]}
    {@const vedleggene = registrert ? regs.flatMap((r) => r.vedlegg) : b.vedlegg}
    {@const ikkeLevert = vedleggene.flatMap((v) => {
      const l = vedleggslevering.get(v.vedlegg_id);
      return l?.levert === null ? [l] : [];
    })}
    {@const stansede = ikkeLevert.filter((l) => l.stanset).length}
    <li
      class="brevrad"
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
      <!-- Ringen viser hvem som la oppføringen inn i saken, og er delt når begge sider la den til
           (system.md, «Brevtråden, versjon 3»). Datolinja sier det samme i tekst. -->
      <!-- Dobbel ring ved virksom enighet, på begge brevene i paret (#3086). Pekeren på ringen
           fremhever symbolet på brevet den hører sammen med. -->
      <span
        class="part"
        class:begge
        class:bh={!begge && side === 'BH'}
        class:enig={!!paret}
        class:peker={pekerPaa.has(b.id)}
        aria-hidden="true"
        onmouseenter={paret ? () => (underPekeren = paret.med) : undefined}
        onmouseleave={paret ? () => (underPekeren = []) : undefined}>{begge ? '' : side}</span
      >
      <div class="rad">
        <h4 id={`${uid}-${b.id}`}>
          <button
            type="button"
            class="tittel"
            tabindex={valgt || (!vist && radnummer === 0) ? 0 : -1}
            aria-label={brevbetjening ? TRAADEN.knappenavn(brevbetjening, b, hva) : undefined}
            aria-describedby={`${uid}-${b.id}-avsender`}
            aria-expanded={smal ? valgt : undefined}
            data-les={!tilHoeyre ? b.id : undefined}
            onkeydown={(e) => radTast(e, radnummer)}
            onfocus={paret ? () => (underFokus = paret.med) : undefined}
            onblur={paret ? () => (underFokus = []) : undefined}
            onclick={() => {
              forrigeId = null;
              if (!tilHoeyre) onles(b.id, !smal);
            }}
            >{#if titteltreff}{titteltreff.foer}<mark>{titteltreff.ord}</mark
              >{titteltreff.etter}{:else}{hva}{/if}</button
          ><span id={`${uid}-${b.id}-avsender`} class="visually-hidden"
            >{TRAADEN.fra(b.avsender)}{paret ? TRAADEN.enighet(paret.ord) : ''}</span
          >
        </h4>
        <!-- Linja brytes mellom hele ledd, og skilletegnet foran et ledd som begynner en ny linje,
             er skjult (#3088). -->
        <p class="dato">
          <span class="nr">{b.nummer === null ? TRAADEN.lagtTil : TRAADEN.nummer(b.nummer)}</span>
          <span class="linja"
            ><span>{registrert ? REGISTRERT.dagene(regs) : kortDatoMedAar(b.registrert)}</span
            >{#each ledd as linje, j (j)}
              <span class="rel"
                ><span class="skille" aria-hidden="true">{SKILLE}</span
                >{#each linje as l, k (k)}{#if 'brev' in l}{#if l.brev.id !== vist}<button
                        type="button"
                        class="brevlenke"
                        tabindex={fokusertRad === b.id ? 0 : -1}
                        onmouseenter={() => (underPekeren = [l.brev.id])}
                        onmouseleave={() => (underPekeren = [])}
                        onfocus={() => (underFokus = [l.brev.id])}
                        onblur={() => (underFokus = [])}
                        onclick={() => hoppTilBrev(l.brev.id)}
                        >{TRAADEN.kortref(l.brev, brev)}</button
                      >{:else}<span
                        class="vist-henvisning"
                        role="presentation"
                        onmouseenter={() => (underPekeren = [l.brev.id])}
                        onmouseleave={() => (underPekeren = [])}
                        >{TRAADEN.kortref(l.brev, brev)}</span
                      >{/if}{:else if l.sterk}<span class="gjelder">{l.tekst}</span
                    >{:else}{l.tekst}{/if}{/each}</span
              >{/each}{#if uleste.has(b.id)}<span class="rel ulest"
                ><span class="skille" aria-hidden="true">{SKILLE}</span>{TRAADEN.ulest}</span
              >{/if}</span
          >
        </p>
        <!-- Høyre side av tittelraden er plassen for «Lukk brevet» når brevet står åpent i raden
             under 1181 px (system.md, «Brevtråden, versjon 3»). -->
        {#if valgt && smal}
          <span class="meta">
            <span aria-hidden="true">{b.avsnitt ? TRAADEN.lukk : REGISTRERT.lukk}</span>
          </span>
        {/if}
      </div>
      {#if utdrag && !(utdrag.vedlegg && aapen && !registrert)}
        <p class="soekeutdrag">
          {utdrag.vedlegg ? TRAADEN.vedleggstreff : ''}{utdrag.foer}<mark>{utdrag.ord}</mark
          >{utdrag.etter}
        </p>
      {/if}
      {#if registrert || i || datoene.has(b.id) || b.vedlegg.length || oeverst || nederst}
        <div class="innhold">
          {#if oeverst && aapen && !registrert}
            <div class="oeverst" class:eldre-krav={eldreKrav.has(b.id)}>{@render oeverst(b)}</div>
          {/if}
          {#if registrert}
            <!-- U-16 i BF-49: kategorien, typen, avsenderen, sendedatoen og antall vedlegg i én linje,
                 og under den bare det som avviker. Resten står i høyre kolonne. -->
            <p class="om">
              <b
                >{dokumentasjon.includes(b.id)
                  ? TRAADEN.dokumentasjon
                  : LEGG_TIL.merke[b.kategori ?? 'dokumentasjon']}</b
              ><span aria-hidden="true">{SKILLE_I_TEKST}</span>{REGISTRERT.typen(b)}{sendt.felles
                ? `, ${sendt.felles}`
                : ''}{#if vedleggene.length}{MELLOMROM}<span class="vedleggstall"
                  ><span aria-hidden="true">·&nbsp;</span><File
                    size={14}
                    aria-hidden="true"
                  />{TRAADEN.antallVedlegg(vedleggene.length)}</span
                >{/if}
              {#if b.ikkeFyltUt && !b.rettetAv}<span class="merke">{LEGG_TIL.ikkeFyltUt}</span>{/if}
            </p>
            {#if sendt.avvik}<p class="om">{sendt.avvik}</p>{/if}
            {#each regs as r (r.id)}
              {#if r.retter}<p class="om">{REGISTRERT.retter(r.retter)}</p>{/if}
              <!-- En rettet dato står i raden, og «Rett datoen» i høyre kolonne (U-16 i BF-49, U-5 i BF-50). -->
              {#if datoene.has(r.id) && !(valgt && smal)}
                <Rettingslinjer linjene={datoene.get(r.id)!} rettbare={[]} bareRettet />
              {/if}
            {/each}
            {#if b.rettetAv}<p class="om">{REGISTRERT.erstattet(b.rettetAv)}</p>{/if}
          {:else if datoene.has(b.id)}
            <Rettingslinjer linjene={datoene.get(b.id)!} {rettbare} {onrett} />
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
          {#if vedleggene.length && (!aapen || registrert)}
            {#if !registrert}
              <p class="om vedleggstall">
                <File size={14} aria-hidden="true" />{TRAADEN.antallVedlegg(vedleggene.length)}
              </p>
            {/if}
            {#if stansede}
              <p class="om">{TRAADEN.vedleggStanset(stansede, vedleggene.length)}</p>
            {/if}
            {#if ikkeLevert.length > stansede}
              <p class="om">
                {TRAADEN.vedleggIkkeBekreftet(ikkeLevert.length - stansede, vedleggene.length)}
              </p>
            {/if}
          {:else if b.vedlegg.length}
            <ul class="filer" aria-label={TRAADEN.vedlegg(b)}>
              {#each b.vedlegg as fil, k (k)}
                {@const l = vedleggslevering.get(fil.vedlegg_id)}
                {@const venter = l?.levert === null}
                <li class="fil" class:venter>
                  <File size={14} aria-hidden="true" /><span class="navn">{fil.filnavn}</span>
                  {#if venter}<span class="levering">{TRAADEN.vedleggetIkkeLevert(l.stanset)}</span
                    >{/if}
                </li>
              {/each}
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
  .rel.ulest {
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
  .soekeutdrag mark,
  .tittel mark {
    color: var(--ink);
    background: var(--soeketreff);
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
  /* Alle radene har samme luft over symbolet og tittelen, så raden ikke flytter seg når brevet
     åpnes (#3088, notatet «Utgangspunkt for visuell sammenligning»). */
  .brevrad {
    --symbol-venstre: var(--spacing-5);
    --symbol-topp: var(--spacing-4);
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
    padding: var(--symbol-topp) var(--spacing-5);
  }
  /* Forbindelsesstreken mellom symbolene binder oppføringene sammen i rekkefølgen (#3088). Hver rad
     tegner sin del, så flaten i neste rad ikke dekker den, og streken holder 5 px fra symbolet, så
     den ikke rører den doble ringen. */
  .brevrad:not(:first-child)::before,
  .brevrad:not(:last-child)::after {
    content: '';
    position: absolute;
    left: calc(var(--symbol-venstre) + 15.5px);
    width: 1px;
    background: var(--traadstrek);
  }
  .brevrad:not(:first-child)::before {
    top: 0;
    height: calc(var(--symbol-topp) - 5px);
  }
  .brevrad:not(:last-child)::after {
    top: calc(var(--symbol-topp) + 32px + 5px);
    bottom: 0;
  }
  .brevrad:first-child {
    border-start-start-radius: var(--r-felt);
    border-start-end-radius: var(--r-felt);
  }
  .brevrad:last-child {
    border-end-start-radius: var(--r-felt);
    border-end-end-radius: var(--r-felt);
  }
  /* Brevet som vises til høyre, har en strek i primærfargen og `aria-current` (U-16). */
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
    left: var(--symbol-venstre);
    top: var(--symbol-topp);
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
  /* Lagt til av begge sider: halvt åpen som TE og halvt fylt som BH. */
  .part.begge {
    background: linear-gradient(90deg, var(--ringflate, var(--surface)) 50%, var(--brand) 50%);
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
    grid-template-columns: minmax(0, 1fr);
    gap: 0 var(--spacing-3);
    align-items: baseline;
    min-height: 32px;
  }
  /* Uten «Lukk brevet» har tittelen hele bredden (#2911). */
  .rad:has(.meta) {
    grid-template-columns: minmax(0, 1fr) auto;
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
  /* Skilletegnet står i luften foran leddet, og linja klipper det bort når leddet begynner en ny
     linje. Luften rundt holder plass til fokusrammen på en henvisning. */
  .linja {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    column-gap: 1em;
    overflow: hidden;
    padding: 4px;
    margin: -4px;
  }
  .rel {
    position: relative;
    max-width: 100%;
  }
  .skille {
    position: absolute;
    left: -0.67em;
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
  .skille {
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
  /* Den doble ringen og flaten sier hvor brevet står, og datolinja sier det samme i tekst
     (system.md, «Farge som betyr noe», WCAG 1.4.1). Den åpne ringen for TE får flaten den står på. */
  .part.enig {
    outline: 2px solid var(--brand);
    outline-offset: 3px;
  }
  /* Bare en lys kant rundt symbolet: flaten og streken til venstre betyr noe annet (#3086). */
  .part.peker {
    z-index: 1;
    box-shadow: 0 0 0 9px var(--parfremheving);
  }
  /* Står øverst i raden, ikke på baselinjen, midt på første linje i tittelen. */
  .meta {
    grid-column: 2;
    grid-row: 2;
    align-self: start;
    display: flex;
    align-items: center;
    gap: var(--spacing-3);
    min-height: 24px;
    font-size: 12px;
    color: var(--ink-3);
    white-space: nowrap;
  }
  .gjeldende .nr {
    color: var(--brand);
    font-weight: 700;
  }
  .brevrad.gjeldende,
  .brevrad.gjeldende .part:not(.bh, .begge) {
    background: var(--flate-gjeldende);
  }
  .brevrad.gjeldende .part.begge {
    --ringflate: var(--flate-gjeldende);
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
  /* Linja under tittelen om det som følger med: kategorien først, i halvfet blekk. */
  .om {
    font-size: 14px;
    color: var(--ink-2);
  }
  .om b {
    font-weight: 600;
    color: var(--ink);
  }
  .om > span[aria-hidden] {
    color: var(--ink-3);
  }
  .om .merke {
    margin-left: var(--spacing-2);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    padding: 1px var(--spacing-2);
    border: 1px solid var(--rule-strong-color);
    border-radius: var(--r-merke);
  }
  .vedleggstall {
    white-space: nowrap;
  }
  .vedleggstall :global(svg) {
    display: inline-block;
    margin-right: 6px;
    vertical-align: -2px;
    color: var(--ink-3);
  }
  .innhold {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
  }
  /* Bare forbindelsesstreken og streken ved åpent brev står loddrett i tråden (#3088). Sitatet under
     tittelen har anførselstegn og etikett, og informasjonen sin flate. Feil og kvittering beholder
     kanten. */
  .innhold > :global(.sitat) {
    padding-left: 0;
    border-left: 0;
  }
  .innhold > :global(.melding[data-art='info']) {
    border-left: 0;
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
      --symbol-venstre: var(--spacing-3);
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
    /* På smal skjerm går brevet ut til kantene av kortet (U-16). */
    .brevplass {
      margin-left: calc(-1 * var(--spacing-4));
      margin-right: calc(-1 * var(--spacing-4));
    }
    /* Streken for valgt rad følger hele den åpne oppføringen, også forbi brevet i raden. */
    .valgt > .brevplass {
      margin-left: calc(3px - var(--spacing-4));
    }
  }
  /* Lenkene ved datoen og ved brevet står tett, så treffflatene deles der de møtes (#2591). */
  .datolinje :global(.knapp.kompakt::after) {
    inset: -2px -4px;
  }
  @media (min-width: 1181px) {
    :global(.sporlesing) .traadhode {
      padding: var(--spacing-6) 0 0;
    }
    :global(.sporlesing) .traadhode h3 {
      font-size: 18px;
      font-weight: 700;
    }
    :global(.sporlesing) .handling :global(.knapp) {
      font-size: 14px;
    }
  }
</style>
