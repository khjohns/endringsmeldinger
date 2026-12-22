<!--
  Sakslisten i prosjektet (#1450, MM-U37–MM-U39), i formen fra prototypen
  `docs/design/prototyper/solfar/index.html#saker-0` og designvalgene i #2967: topplinja, fanene for
  sakstypene KOE og EO (KT-U9, M4) og ingen panel. Lista viser det TE har
  krevd, og merket for endringsordren (EO-U13). Byggherrens svar og enigheten står i saken.
  Halvdelen for endringsordrene i nøkkeltallene kommer med EO-saken (#1423): til da finnes
  ingen tall å vise, og ukjent er ikke 0.
-->
<script lang="ts">
  import type { Part } from '#kjerne/typer.ts';
  import type { Sakslinje } from '#kjerne/utledning/visning.ts';
  import { ArrowRight, ChevronRight, Plus } from 'lucide-svelte';
  import { kroner } from '#kjerne/frosset/tekst.ts';
  import { sakensKode } from '#lib/kjernesak/endringsordre.ts';
  import Knapp from './Knapp.svelte';
  import Utkaststempel from './Utkaststempel.svelte';
  import Melding from './Melding.svelte';
  import Topplinje from '#lib/components/toppen/Topplinje.svelte';
  import type { Utfylling } from './nysak';
  import {
    FANENE,
    fanen,
    sakskodeI,
    forholdet,
    iUtvalg,
    krevd,
    noekkeltall,
    saksmerke,
    sorter,
    treff,
    utkastetTreff,
    type Endringsordrer,
    type Fane,
    type Sortering,
    type Utvalg,
  } from './saksliste';
  import { dato, SAKEN, SAKSLISTE, utenKr } from './tekster';

  let {
    saker,
    part,
    laster = false,
    feil = null,
    prosjektNavn,
    sakslenke,
    nyttKrav,
    nyEndringsordre = null,
    prosjekter,
    bruker = null,
    endringsordrer = {},
    utkast = null,
    inaktiv = false,
    onproevIgjen,
  }: {
    saker: Sakslinje[];
    /** Rollen fra serveren (KT-U10), aldri fra klienten. */
    part: Part | null;
    laster?: boolean;
    feil?: string | null;
    prosjektNavn: string;
    sakslenke: (sakId: string) => string;
    /** Lenken til skjemaet for ny sak (#1481). */
    nyttKrav: string;
    /** Lenken til skjemaet for endringsordren, for byggherren (BF-06, #3000). */
    nyEndringsordre?: string | null;
    /**
     * Lenken til prosjektvelgeren, fra prosjektnavnet i topplinja (#2967 valg 2). Uten den, når
     * brukeren har ett prosjekt, står navnet uten pil (#2987 valg 2).
     */
    prosjekter?: string | null;
    /** Den innloggede, i brukermenyen. */
    bruker?: { name?: string; email?: string } | null;
    /**
     * Dokumentkoden til den sendte endringsordren som omfatter KOE-saken (EO-U13, EO-U14).
     * Serveren gir den ikke før EO-saken og brevkoden er bygget (#1423, #1174).
     */
    endringsordrer?: Endringsordrer;
    /** TEs påbegynte påberopelse fra nettleseren, som åpnes med `nyttKrav` (#1508). */
    utkast?: Utfylling | null;
    /** Kontrakten er inaktiv, så ingen nye saker kan sendes (DL-U17 punkt 10). */
    inaktiv?: boolean;
    onproevIgjen?: () => void;
  } = $props();

  const KOLONNE = {
    vederlag: `${SAKSLISTE.krevdVederlag} ${SAKSLISTE.eksMva}`,
    frist: SAKSLISTE.krevdFrist,
  };
  const FANENAVN: Record<Fane, string> = { koe: SAKSLISTE.koe, eo: SAKSLISTE.eo };

  let fane = $state<Fane>('koe');
  // Kravkolonnene og utvalget gjelder KOE-sakene. EO-saken har ingen poster før del 2 av #2999.
  const erKoe = $derived(fane === 'koe');
  const antall = $derived(
    Object.fromEntries(FANENE.map((f) => [f, saker.filter((s) => fanen(s) === f).length]))
  );
  const iFanen = $derived(saker.filter((s) => fanen(s) === fane));
  const utenFane = $derived(saker.filter((s) => fanen(s) === null).length);
  const tall = $derived(noekkeltall(iFanen, endringsordrer));

  const UTVALGENE: [Utvalg, string][] = [
    ['alle', SAKSLISTE.alle],
    ['eo', SAKSLISTE.iEo],
    ['ikke-eo', SAKSLISTE.ikkeIEo],
    ['avsluttet', SAKSLISTE.avsluttet],
  ];
  const SORTERINGENE: [Sortering, string][] = [
    ['siste-brev', SAKSLISTE.sisteBrev],
    ['opprettet', SAKSLISTE.opprettet],
  ];
  let utvalg = $state<Utvalg>('alle');
  let sortering = $state<Sortering>('siste-brev');
  let soek = $state('');
  const sortert = $derived(sorter(iFanen, sortering));
  const synlige = $derived(
    sortert.filter(
      (s) => (!erKoe || iUtvalg(s, utvalg, endringsordrer)) && treff(s, soek, endringsordrer)
    )
  );
  // Utkastet er ingen sak og har ingen krav, så det står bare i hele lista og ved et søk som treffer det.
  // Utkastet er TEs, som knappen for et nytt krav (KT-U10).
  const egetUtkast = $derived(part === 'TE' && !inaktiv ? utkast : null);
  const utkastIFanen = $derived(fane === 'koe' ? egetUtkast : null);
  const utkastetsRad = $derived(
    utkastIFanen && utvalg === 'alle' && utkastetTreff(utkastIFanen, soek) ? utkastIFanen : null
  );
  const ingenTreff = $derived(synlige.length === 0 && !utkastetsRad);
  const telling = $derived(
    [SAKSLISTE.antall(synlige.length), utkastetsRad && SAKSLISTE.ettUtkast]
      .filter(Boolean)
      .join(' · ')
  );
  function visAlle() {
    utvalg = 'alle';
    soek = '';
  }
</script>

{#snippet sporkort(
  id: string,
  ikon: string,
  tittel: string,
  verdi: string,
  merknader: (string | null)[]
)}
  {@const under = merknader.filter(Boolean).join(' · ')}
  <section class="spor-kort" aria-labelledby={id}>
    <span class="flis" aria-hidden="true">
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linejoin="round"
        stroke-linecap="round"><path d={ikon} /></svg
      >
    </span>
    <div>
      <h2 {id}>{tittel}</h2>
      <p class="hv">{verdi}</p>
      {#if under}<p class="hm">{under}</p>{/if}
    </div>
  </section>
{/snippet}

<div class="termino side">
  <Topplinje {bruker} prosjekt={{ navn: prosjektNavn, href: prosjekter }} />

  <main class="arbeid">
    <div class="hode">
      <h1 id="liste-tittel">{SAKSLISTE.saker}</h1>
      <!-- Bare TE kan kreve endringsordre (KT-U10), og bare BH utsteder en (EO-U49 punkt 1). -->
      {#if !inaktiv && part === 'TE' && fane === 'koe'}
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
        <a class="ny" href={nyttKrav} aria-label={SAKSLISTE.nyKoe}
          ><Plus size={17} aria-hidden="true" /><span class="langtekst">{SAKSLISTE.nyKoe}</span
          ><span class="korttekst">{SAKSLISTE.nyttKravKort}</span></a
        >
      {:else if !inaktiv && part === 'BH' && fane === 'eo' && nyEndringsordre}
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
        <a class="ny" href={nyEndringsordre} aria-label={SAKSLISTE.nyEo}
          ><Plus size={17} aria-hidden="true" /><span class="langtekst">{SAKSLISTE.nyEo}</span><span
            class="korttekst">{SAKSLISTE.nyEoKort}</span
          ></a
        >
      {/if}
    </div>

    {#if inaktiv}<div class="melding">
        <Melding art="info" levende={false}
          >{SAKEN.kontraktInaktiv}{part === 'TE' && utkast
            ? ` ${SAKSLISTE.utkastInaktiv}`
            : ''}</Melding
        >
      </div>{/if}

    <div class="faner" role="group" aria-label={SAKSLISTE.sakstype}>
      {#each FANENE as f (f)}
        <button type="button" aria-pressed={fane === f} onclick={() => (fane = f)}>
          <span class="fanenavn" data-tekst={FANENAVN[f]}>{FANENAVN[f]}</span>
          {#if !laster && !feil}<span class="antall">{antall[f]}</span>{/if}
        </button>
      {/each}
    </div>

    {#if fane === 'koe' && !laster && !feil && (iFanen.length > 0 || utkastIFanen)}
      <div class="noekkel" role="group" aria-label={SAKSLISTE.tallene}>
        {@render sporkort(
          'nk-vederlag',
          'M3 6h18v12H3zM6 9h1m10 6h1M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
          SAKSLISTE.vederlagUtenforEo,
          `${utenKr(kroner(tall.vederlag.sum))} kr`,
          [
            SAKSLISTE.kravEksMva(tall.vederlag.krav),
            tall.vederlag.varslet ? SAKSLISTE.varsletAntall(tall.vederlag.varslet) : null,
            tall.vederlag.utenBeloep ? SAKSLISTE.utenBeloep(tall.vederlag.utenBeloep) : null,
          ]
        )}
        {@render sporkort(
          'nk-frist',
          'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2m-8 3h2',
          SAKSLISTE.fristkravUtenforEo,
          SAKSLISTE.krav(tall.frist.krav),
          [tall.frist.varslet ? SAKSLISTE.varsletAntall(tall.frist.varslet) : null]
        )}
      </div>
    {/if}

    <section class="kort" aria-labelledby="liste-tittel">
      {#if feil}
        <div class="tilstand" role="alert">
          <h2>{SAKSLISTE.lastefeil}</h2>
          <p>{SAKSLISTE.lastefeilBeklager}</p>
          <p class="detaljer">{SAKEN.lastefeilDetaljer(feil)}</p>
          {#if onproevIgjen}<Knapp onclick={onproevIgjen}>{SAKEN.proevIgjen}</Knapp>{/if}
        </div>
      {:else if laster}
        <p class="tilstand" role="status">{SAKSLISTE.laster}</p>
      {:else if iFanen.length === 0 && !utkastIFanen}
        <div class="tilstand">
          {#if fane === 'eo'}
            <p class="tomtittel">{SAKSLISTE.tomEo}</p>
            {#if part !== 'BH'}<p>{SAKSLISTE.tomEoForklaring}</p>{/if}
          {:else}
            <p class="tomtittel">
              {part === 'TE' && !inaktiv ? SAKSLISTE.tomKoeTe : SAKSLISTE.tomKoe}
            </p>
          {/if}
        </div>
      {:else}
        <div class="verktoy">
          <label class="sok">
            <svg
              aria-hidden="true"
              focusable="false"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"><circle cx="10" cy="10" r="7" /><path d="M15 15l6 6" /></svg
            >
            <input
              type="search"
              placeholder={SAKSLISTE.soek}
              aria-label={SAKSLISTE.soek}
              bind:value={soek}
            />
          </label>
          {#if erKoe}
            <label class="velg">
              {SAKSLISTE.vis}
              <select bind:value={utvalg}>
                {#each UTVALGENE as [u, navn] (u)}<option value={u}>{navn}</option>{/each}
              </select>
            </label>
          {/if}
          <label class="velg">
            {SAKSLISTE.sorterEtter}
            <select bind:value={sortering}>
              {#each SORTERINGENE as [n, navn] (n)}<option value={n}>{navn}</option>{/each}
            </select>
          </label>
        </div>

        {#if utkastetsRad}
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
          <a class="utkast" href={nyttKrav}>
            <span class="stempel"><Utkaststempel tekst={SAKSLISTE.utkastIkkeSendt} /></span>
            <span class="utkasttittel">{utkastetsRad.tittel.trim() || SAKSLISTE.utenTittel}</span>
            <span class="fortsett"
              >{SAKSLISTE.fortsett}<ArrowRight size={16} aria-hidden="true" /></span
            >
          </a>
        {/if}

        <!-- Statusområdet står fast, så skjermleseren melder at utvalget ikke gir treff (WCAG 4.1.3). -->
        <div class="ingen-treff" class:aapen={ingenTreff}>
          <p role="status">
            {#if ingenTreff}
              {soek.trim()
                ? SAKSLISTE.ingenTreffSoek(soek.trim())
                : SAKSLISTE.ingenTreff[erKoe ? utvalg : 'alle']}
            {/if}
          </p>
          {#if ingenTreff}
            <Knapp variant="lenke" iFlukt onclick={visAlle}>{SAKSLISTE.visAlle}</Knapp>
          {/if}
        </div>

        {#if synlige.length > 0}
          <div class="rad radhode" class:eo={!erKoe} aria-hidden="true">
            <span>{SAKSLISTE.sak}</span>
            <!-- Postene om vederlag og frist i endringsordren kommer med del 2 av #2999. -->
            <span>{erKoe ? KOLONNE.vederlag : ''}</span>
            <span>{erKoe ? KOLONNE.frist : ''}</span>
            <span>{SAKSLISTE.sisteBrev}</span>
          </div>
          <ul class="rader" aria-labelledby="liste-tittel">
            {#each synlige as s (s.sak_id)}
              {@const f = forholdet(s)}
              {@const merke = saksmerke(s)}
              {@const eo = endringsordrer[s.sak_id]}
              {@const kode = fane === 'eo' ? sakskodeI(s) : null}
              <li class="rad" class:eo={!erKoe}>
                <div class="saken">
                  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
                  <a class="tittel" href={sakslenke(s.sak_id)}
                    >{s.sakstittel ?? SAKSLISTE.utenTittel}</a
                  >
                  {#if kode}
                    <span class="forhold">{sakensKode(kode)}</span>
                  {:else if f}<span class="forhold">{f}</span>{/if}
                  {#if merke || eo}
                    <span class="merker">
                      {#if eo}<span class="merke">{SAKSLISTE.inngaarIEo(eo)}</span>{/if}
                      {#if merke}<span class="merke">{merke}</span>{/if}
                    </span>
                  {/if}
                </div>
                {#each ['vederlag', 'frist'] as const as spor (spor)}
                  {@const k = erKoe ? krevd(s, spor, Boolean(eo)) : null}
                  <div class="krevd" class:tall={k?.tall} class:dempet={k?.dempet}>
                    {#if k}
                      <span class="kolonnenavn">{KOLONNE[spor]}</span>
                      <span class="celle">
                        <span class="verdi">{k.tekst}</span>
                        {#if k.utenFast}<span class="uten">{k.utenFast}</span>{/if}
                      </span>
                      {#if k.merknad}<span class="merknad">{k.merknad}</span>{/if}
                    {/if}
                  </div>
                {/each}
                <div class="siste-brev">
                  <span class="kolonnenavn">{SAKSLISTE.sisteBrev}</span>
                  <span class="brevet">
                    {#if s.siste_brev}
                      <span class="fra">{SAKSLISTE.brevFra(s.siste_brev.avsender)}</span>
                      <span class="dato">{dato(s.siste_brev.dato)}</span>
                    {:else}
                      <span class="fra">{SAKSLISTE.ingenBrev}</span>
                    {/if}
                  </span>
                </div>
                <ChevronRight class="pil" size={16} aria-hidden="true" />
              </li>
            {/each}
          </ul>
        {/if}
        {#if !ingenTreff}<p class="telling">{telling}</p>{/if}
      {/if}
      {#if !laster && !feil && utenFane > 0}
        <p class="utenfor">{SAKSLISTE.utenFane(utenFane)}</p>
      {/if}
    </section>
  </main>
</div>

<style>
  .side {
    display: flow-root;
    min-height: 100dvh;
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 16px;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
  }
  .arbeid {
    width: min(1120px, 92%);
    margin: 36px auto 64px;
  }
  /* Like høy uten knappen, så fanene står stille ved bytte (system.md, #2910). */
  .hode {
    min-height: 44px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-3) var(--spacing-6);
  }
  .melding {
    margin: var(--spacing-3) 0 var(--spacing-6);
  }
  h1 {
    font-size: 27px;
    font-weight: 700;
    letter-spacing: var(--sperring-24);
    line-height: 1.25;
  }
  /* Primærhandlingen som lenke, fordi den åpner skjemaet (`Knapp.svelte`, system.md). */
  .ny {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-2);
    min-height: 44px;
    padding: 0 18px;
    border-radius: var(--r-knapp);
    background: var(--brand);
    color: var(--on-brand);
    font-weight: 500;
    text-decoration: none;
    transition: background-color 150ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  .ny:hover {
    background: var(--brand-hover);
  }
  .ny:active {
    background: var(--brand-active);
  }
  .ny .korttekst {
    display: none;
  }
  .faner {
    display: flex;
    gap: 28px;
    margin: 15px 0 20px;
    border-bottom: var(--rule);
  }
  .faner button {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
    min-height: 44px;
    padding: 13px 0;
    border: 0;
    border-bottom: 3px solid transparent;
    background: none;
    color: var(--ink-3);
    font: inherit;
    font-weight: 500;
    text-align: start;
    cursor: pointer;
  }
  /* Fanen setter av bredden til den fete skriften, så den ikke flytter seg (system.md). */
  .fanenavn {
    display: inline-grid;
    justify-items: start;
  }
  .fanenavn::after {
    content: attr(data-tekst);
    height: 0;
    visibility: hidden;
    overflow: hidden;
    font-weight: 600;
  }
  .faner button:hover {
    color: var(--ink);
  }
  .faner button[aria-pressed='true'] {
    border-bottom-color: var(--brand);
    color: var(--brand);
    font-weight: 600;
  }
  .antall {
    padding: 1px 7px;
    border-radius: 12px;
    background: var(--surface);
    color: var(--ink-2);
    font-size: 12px;
    font-weight: 500;
  }
  .noekkel {
    display: flex;
    gap: var(--spacing-6);
    margin-bottom: 20px;
    padding: 20px 24px;
    border-radius: var(--r-kort);
    background: var(--surface);
    box-shadow: 0 1px 3px rgb(24 59 48 / 7%);
  }
  .spor-kort {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 18px;
  }
  .spor-kort + .spor-kort {
    padding-left: 32px;
    border-left: var(--rule);
  }
  .flis {
    display: grid;
    flex: none;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: var(--brand-bg);
    color: var(--brand);
  }
  .spor-kort h2 {
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 400;
  }
  .spor-kort .hv {
    font-size: 24px;
    font-weight: 700;
    letter-spacing: -0.5px;
    line-height: 1.45;
  }
  .spor-kort .hm {
    color: var(--ink-3);
    font-size: 12px;
  }
  .kort {
    overflow: hidden;
    border-radius: var(--r-kort);
    background: var(--surface);
    box-shadow:
      0 5px 22px rgb(24 59 48 / 4%),
      0 1px 3px rgb(24 59 48 / 10%);
  }
  .verktoy {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 18px 22px;
  }
  .sok {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 340px;
    margin-right: auto;
    padding: 0 12px;
    border: var(--control-border);
    border-radius: var(--r-felt);
    color: var(--ink-3);
  }
  .sok:focus-within {
    outline: 2px solid var(--control-focus);
    outline-offset: 1px;
  }
  .sok input {
    flex: 1;
    min-width: 0;
    height: 42px;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    outline: none;
  }
  .sok input::placeholder {
    color: var(--ink-3);
    opacity: 1;
  }
  .velg {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
    color: var(--ink-3);
    font-size: 12px;
    white-space: nowrap;
  }
  select {
    height: 44px;
    padding: 0 11px;
    border: var(--control-border);
    border-radius: var(--r-felt);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: 14px;
  }
  select:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 1px;
  }
  .utkast {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 24px;
    border-top: var(--rule);
    color: var(--ink);
    text-decoration: none;
  }
  .utkast:hover {
    background: var(--surface-inset);
  }
  .fortsett {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-left: auto;
    color: var(--brand);
    font-size: 14px;
    font-weight: 500;
  }
  .ingen-treff {
    display: none;
  }
  .ingen-treff.aapen {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--spacing-2);
    padding: 40px 16px;
    border-top: var(--rule);
    text-align: center;
  }
  .rader {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .rad {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 18% 15% 17% 16px;
    align-items: center;
    padding: 15px 24px;
    border-top: var(--rule);
    font-size: 14px;
  }
  /* EO-fanen har ingen kravkolonner før postene finnes (del 2 av #2999). */
  @media (min-width: 761px) {
    .rad.eo {
      grid-template-columns: minmax(0, 1fr) 0 0 17% 16px;
    }
  }
  .radhode {
    padding-block: 11px;
    background: var(--surface-inset);
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 500;
  }
  .rad > :nth-child(2),
  .rad > :nth-child(3) {
    text-align: right;
  }
  .rad > :nth-child(4) {
    padding-left: 24px;
  }
  .rader .rad:hover,
  .rader .rad:focus-within {
    background: var(--surface-inset);
  }
  .tittel {
    display: block;
    color: var(--ink);
    font-size: 16px;
    font-weight: 500;
    text-decoration: none;
  }
  /* Hele raden er lenken til saken (#2967 valg 8). */
  .tittel::after {
    content: '';
    position: absolute;
    inset: 0;
  }
  .tittel:focus-visible {
    outline: none;
  }
  .rad:has(.tittel:focus-visible) {
    outline: 2px solid var(--control-focus);
    outline-offset: -2px;
  }
  .forhold,
  .dato {
    display: block;
    color: var(--ink-3);
    font-size: 12px;
  }
  .merker {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 7px;
  }
  /* Samme merke som «Sist åpnet» i prosjektvelgeren (#2967 valg 5). */
  .merke {
    padding: 3px 8px;
    border-radius: var(--r-merke);
    background: var(--brand-bg);
    color: var(--brand);
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
  }
  .krevd .verdi {
    color: var(--ink-3);
  }
  .krevd.tall:not(.dempet) .verdi {
    color: var(--ink);
    font-weight: 500;
  }
  .celle,
  .verdi,
  .uten,
  .merknad {
    display: block;
  }
  /* En virkning og en opplysning som mangler står i 14 px i `--ink-2` (system.md, #2703). */
  .uten,
  .merknad {
    color: var(--ink-2);
    font-size: 14px;
  }
  .kolonnenavn {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .fra {
    display: block;
  }
  .rad :global(.pil) {
    flex: none;
    color: var(--ink-2);
  }
  .utenfor {
    padding: 13px 24px;
    border-top: var(--rule);
    color: var(--ink-2);
    font-size: 14px;
  }
  .telling {
    padding: 13px 24px;
    border-top: var(--rule);
    color: var(--ink-3);
    font-size: 12px;
  }
  .tilstand {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--spacing-2);
    padding: 40px 16px;
    color: var(--ink-3);
    text-align: center;
  }
  .tilstand h2 {
    color: var(--ink);
    font-size: 20px;
    font-weight: 700;
  }
  .tomtittel {
    max-width: 420px;
    color: var(--ink);
    font-size: 16px;
    font-weight: 500;
  }
  .tilstand .detaljer {
    font-size: 12px;
  }
  .ny:focus-visible,
  .faner button:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .utkast:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: -2px;
  }

  @media (max-width: 950px) {
    .rad {
      gap: 8px;
      padding-inline: 16px;
    }
    .rad > :nth-child(4) {
      padding-left: 8px;
    }
    .noekkel {
      gap: 14px;
      padding: 15px;
    }
    .spor-kort + .spor-kort {
      padding-left: 20px;
    }
    .flis {
      display: none;
    }
    .verktoy {
      padding: 14px;
    }
  }
  @media (max-width: 760px) {
    .arbeid {
      width: calc(100% - 24px);
      margin: 22px auto;
    }
    h1 {
      font-size: 24px;
    }
    .ny {
      padding: 0 13px;
      font-size: 14px;
    }
    .ny .langtekst {
      display: none;
    }
    .ny .korttekst {
      display: inline;
    }
    .faner {
      gap: 18px;
      margin: 7px 0 14px;
    }
    .faner button {
      gap: 5px;
      font-size: 14px;
      line-height: 1.3;
    }
    .noekkel {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      align-items: start;
      gap: 10px;
      margin-bottom: 14px;
      padding: 13px;
    }
    .spor-kort + .spor-kort {
      padding-left: 12px;
    }
    .spor-kort h2,
    .spor-kort .hm {
      font-size: 12px;
      line-height: 1.3;
    }
    .spor-kort .hv {
      font-size: 18px;
    }
    .verktoy {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      padding: 13px;
    }
    .sok {
      grid-column: 1 / -1;
      width: 100%;
    }
    .sok input {
      font-size: 16px;
    }
    .velg {
      flex-direction: column;
      align-items: stretch;
      gap: 4px;
    }
    select {
      width: 100%;
      min-width: 0;
      padding: 0 6px;
    }
    .utkast {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 6px;
      padding: 14px 16px;
    }
    .stempel {
      justify-self: start;
    }
    .utkasttittel {
      grid-column: 1 / -1;
      grid-row: 2;
    }
    .fortsett {
      grid-row: 1;
      grid-column: 2;
    }
    .radhode,
    .rad :global(.pil) {
      display: none;
    }
    .rad {
      grid-template-columns: 1.2fr 1fr;
      gap: 10px 6px;
      padding: 16px;
    }
    .rad > :first-child,
    .rad > :nth-child(4) {
      grid-column: 1 / -1;
    }
    .rad > :nth-child(2),
    .rad > :nth-child(3) {
      text-align: left;
    }
    .rad > :nth-child(4) {
      padding-left: 0;
    }
    .kolonnenavn {
      position: static;
      width: auto;
      height: auto;
      clip-path: none;
    }
    .krevd .kolonnenavn {
      display: block;
      color: var(--ink-3);
      font-size: 12px;
    }
    .siste-brev,
    .brevet {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0 6px;
      color: var(--ink-3);
      font-size: 12px;
    }
    .siste-brev .kolonnenavn::after {
      content: ' ·';
    }
    .fra,
    .dato {
      display: inline;
    }
    .dato {
      font-size: 12px;
    }
    .telling,
    .utenfor {
      padding-inline: 16px;
    }
  }
  @media (max-width: 370px) {
    .faner {
      gap: 10px;
    }
    .faner button {
      font-size: 12px;
    }
    .spor-kort .hv {
      font-size: 16px;
    }
    .spor-kort .hm {
      font-size: 12px;
    }
    .noekkel {
      padding: 9px;
    }
  }
</style>
