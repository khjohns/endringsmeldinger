<!--
  Skallet i Varden: panelet til venstre som et saksomslag, med innholdet kalleren gir øverst og
  avsenderen nederst (panel B i `vederlagsoversikt.html`, #1899, #2994), og arbeidsflaten med
  topplinja. Topplinja er den samme som i sakslisten (#2987). Der panelet er felt inn, står lenken
  til sakslisten, sakens nummer, tittelen og lenken til Catenda i en rad under topplinja, og sporene
  i en rad under den, på samme flate (U-16 i BF-44, #2992, #2994).
-->

<script lang="ts">
  import '#lib/components/kontraktsbord/theme.css';
  import type { Snippet } from 'svelte';
  import osloLogo from '@oslokommune/punkt-assets/dist/logos/oslologo.svg?inline';
  import { kontraktFraProsjektet, kontraktsrader, type Kontrakt } from './kontrakt';
  import { medietreff } from './medie.svelte';
  import { SAKEN } from './tekster';
  import Catendalenke from './Catendalenke.svelte';
  import TilSakslisten from './TilSakslisten.svelte';
  import Topplinje from '#lib/components/toppen/Topplinje.svelte';

  let {
    prosjekt = null,
    saksliste,
    sakskode = null,
    bruker = null,
    kontrakt,
    visKontrakten = true,
    bred = false,
    toArk = false,
    sakstittel = null,
    kontraktsforkortelse = null,
    panelnavn,
    panel,
    catenda = null,
    sporrad,
    children,
  }: {
    /** Prosjektet i topplinja, med lenken til prosjektvelgeren når brukeren har flere (#2987). */
    prosjekt?: { navn: string; href?: string | null } | null;
    /** Lenken «Saker» over sakstittelen der panelet er felt inn (#2987 valg 3). */
    saksliste?: string;
    /** Sakens kode, foran tittelen der panelet er felt inn (LV-U46). */
    sakskode?: string | null;
    /**
     * Den innloggede, med navnet fra sesjonen. Firmanavnet venter på at serveren leser teamet i
     * Catenda: kontraktssiden er ikke organisasjonen (CLAUDE.md, «Domenet»).
     */
    bruker?: { name?: string; email?: string } | null;
    /** Prosjektet og partene i demoruta. Ellers leses de av prosjektet (#1398). */
    kontrakt?: Kontrakt;
    visKontrakten?: boolean;
    /** Panelet står fra 1900 px, og er felt inn fra 1181 px og opp til det (U-16 i BF-44). */
    bred?: boolean;
    /**
     * Siden har rammen med to ark og mellomrommet, og topplinja følger kantene til den
     * (system.md, «Sidene i saken har én ramme»). Ellers følger kantene `--varden-arbeid`.
     */
    toArk?: boolean;
    /** Sakens tittel, som står i omslaget, eller under topplinja der panelet er felt inn. */
    sakstittel?: string | null;
    /** Kontraktens forkortelse i brevmerkingen, som «K201» (LV-U44). */
    kontraktsforkortelse?: string | null;
    /** Navnet på panelet for skjermleseren, som «Saksoversikt KOE-17». */
    panelnavn?: string;
    panel?: Snippet;
    /** Lenken til saken i Catenda, i raden for saken der panelet er felt inn (#2994). */
    catenda?: string | null;
    /** Sporene i topplinja der panelet er felt inn. */
    sporrad?: Snippet;
    children: Snippet;
  } = $props();

  // Et navn som mangler, står ikke der (#1398).
  const rader = $derived(
    kontraktsrader(kontrakt ?? kontraktFraProsjektet(), [
      'prosjekt',
      'kontraktsform',
      'byggherre',
      'entreprenoer',
    ])
  );
  // Panelet felles inn fra 1181 px opp til 1900 px på en side med `bred` (U-16 i BF-44). Sporene og
  // sakens nummer står da i topplinja.
  const mellombred = medietreff('(min-width: 1181px) and (max-width: 1899px)', () => bred);
  const panelInne = $derived(bred && mellombred.treff);

  // Avsenderen nederst har kontraktsformen når kontrakten ikke står over (panel B), og prosjektet
  // bare når topplinja ikke har det (#2994).
  const fotlinjer = $derived(kontrakt ?? kontraktFraProsjektet());
</script>

<div class="varden tema-varden" class:innfelt={panelInne} class:toArk>
  <!-- Streken løper over panelet og topplinja, også der panelet er felt inn (system.md, «Skallet»). -->
  <div class="toppstrek" aria-hidden="true"></div>

  <!-- Topplinja og arbeidet deler kanten (system.md, «Én venstreakse i arbeidet»). -->
  <header class="topp">
    <Topplinje {bruker} {prosjekt} toppkant={false} />
    {#if panelInne && (sakstittel || saksliste || sporrad)}
      <div class="saksrader">
        {#if sakstittel || saksliste}
          <div class="sakslinje">
            {#if saksliste}<TilSakslisten href={saksliste} />{/if}
            <!-- Der panelet er felt inn, er sakens tittel overskriften for siden, som i omslaget. -->
            {#if sakstittel}
              {#if sakskode}<span class="kode">{sakskode}</span>{/if}
              <h1>{sakstittel}</h1>
            {/if}
            {#if catenda}<span class="catenda"><Catendalenke href={catenda} /></span>{/if}
          </div>
        {/if}
        {#if sporrad}<div class="sporrad">{@render sporrad()}</div>{/if}
      </div>
    {/if}
  </header>
  <aside class="panelkolonne" hidden={panelInne} aria-label={panelnavn}>
    <div class="panel">
      <div class="innhold">{@render panel?.()}</div>
      <footer class="bunn">
        <!-- Prosjektet og partene hører til kontrakten, ikke saken (oppdragsgiver 30.10). -->
        {#if visKontrakten && rader.length}
          <section class="kontrakten" aria-labelledby="kontrakt-etikett">
            <h2 class="etikett" id="kontrakt-etikett">{SAKEN.kontrakten}</h2>
            <dl class="meta">
              {#each rader as [etikett, verdi] (etikett)}
                <div>
                  <dt>{etikett}</dt>
                  <dd>{verdi}</dd>
                </div>
              {/each}
            </dl>
          </section>
        {/if}
        <div class="avsender">
          <div class="logo" style:background-image={`url("${osloLogo}")`} aria-hidden="true"></div>
          <p>
            <span class="kommune">{SAKEN.kommune}</span><span class="foretak">{SAKEN.foretak}</span>
            {#if !visKontrakten && !prosjekt && fotlinjer.prosjekt}<span class="prosjekt"
                >{fotlinjer.prosjekt}</span
              >{/if}
            {#if !visKontrakten && (kontraktsforkortelse || fotlinjer.kontraktsform)}<span
                class="kontraktsform"
                >{#if kontraktsforkortelse}{kontraktsforkortelse}{/if}{#if kontraktsforkortelse && fotlinjer.kontraktsform}<span
                    class="prikk"
                    aria-hidden="true">·</span
                  ><span class="visually-hidden">{SAKEN.skilleForSkjermleseren}</span
                  >{/if}{#if fotlinjer.kontraktsform}{fotlinjer.kontraktsform}{/if}</span
              >{/if}
          </p>
        </div>
        <p class="prototype">{SAKEN.prototype}</p>
      </footer>
    </div>
  </aside>

  <div class="flate">
    {@render children()}
  </div>
</div>

<style>
  .varden {
    display: grid;
    grid-template-columns: 280px minmax(0, 1fr);
    grid-template-rows: auto auto 1fr;
    grid-template-areas:
      'strek strek'
      'panel topp'
      'panel flate';
    min-height: 100dvh;
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 16px;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
  }
  .toppstrek {
    position: sticky;
    top: 0;
    z-index: 3;
    grid-area: strek;
    height: 3px;
    background: var(--brand);
  }
  .panelkolonne {
    grid-area: panel;
    background: var(--sidebar-bg);
    color: var(--ink);
    border-inline-end: var(--rule);
  }
  .panel {
    position: sticky;
    top: 3px;
    display: flex;
    flex-direction: column;
    height: calc(100dvh - 3px);
    overflow-y: auto;
  }
  .innhold {
    display: flex;
    flex: 1 0 auto;
    flex-direction: column;
  }
  /* Avsenderen står nederst, som på et saksomslag (panel B, oppdragsgiver 13.11). */
  .bunn {
    flex-shrink: 0;
    margin-top: auto;
    border-top: var(--rule);
    background: var(--surface-inset);
  }
  .kontrakten {
    padding: var(--spacing-4) var(--spacing-5) 0;
  }
  .avsender {
    display: flex;
    align-items: flex-start;
    gap: var(--spacing-3);
    padding: var(--spacing-4) var(--spacing-5);
  }
  /* Byvåpenet står til venstre i Punkt-logoen. */
  .logo {
    flex: 0 0 28px;
    width: 28px;
    height: 28px;
    margin-top: 2px;
    background-position: left top;
    background-repeat: no-repeat;
    background-size: auto 28px;
  }
  :global(:root.dark) .logo {
    filter: brightness(0) invert(1);
  }
  .avsender p {
    display: flex;
    flex-direction: column;
    min-width: 0;
    font-size: 12px;
    line-height: 1.4;
  }
  .kommune {
    color: var(--ink);
    font-weight: 600;
  }
  .foretak {
    color: var(--ink-2);
  }
  .prosjekt {
    margin-top: var(--spacing-1);
    color: var(--ink-3);
  }
  .kontraktsform {
    color: var(--ink-4);
  }
  .prikk {
    margin-inline: var(--spacing-1);
  }
  /* Etiketten, metadataene og valgene i panelet er felles for saken og sakslisten. */
  .panel :global(.meta) {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  /* Etiketten står over verdien, så lange navn får plass (som «Prosjektet i korte trekk»). */
  .panel :global(.meta div) {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .panel :global(.meta dt) {
    color: var(--ink-3);
    font-size: 12px;
  }
  .panel :global(.meta dd) {
    color: var(--ink);
    font-size: 14px;
    font-weight: 500;
    overflow-wrap: anywhere;
  }
  .panel :global(.etikett) {
    margin: 0 0 var(--spacing-2);
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .panel :global(.valgene) {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
  }
  .panel :global(.valg) {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    width: 100%;
    min-height: 48px;
    padding: var(--spacing-2) var(--spacing-3);
    border: 0;
    border-left: 3px solid transparent;
    border-radius: 0 var(--r-felt) var(--r-felt) 0;
    background: none;
    font: inherit;
    color: var(--ink);
    text-align: left;
    text-decoration: none;
    cursor: pointer;
  }
  .panel :global(.valg:hover) {
    background: var(--surface-warm);
  }
  .panel :global(.valg[aria-current='page']) {
    border-left-color: var(--brand);
    background: var(--sidebar-active);
    font-weight: 600;
  }
  .panel :global(.valg:focus-visible) {
    outline: 2px solid var(--control-focus);
    outline-offset: -2px;
  }
  /* Den tette varianten for sporene i saken: valgene kant til kant, og teksten på samme akse
     som resten av panelet, også i det valgte sporet (system.md, «Skallet»). */
  .panel :global(.tett .etikett) {
    text-transform: none;
    letter-spacing: 0;
  }
  .panel :global(.tett .valgene) {
    gap: 0;
  }
  /* Valgt spor har flaten og streken, uten kantlinjer over og under (#2994). */
  .panel :global(.tett .valg) {
    min-height: 44px;
    padding: var(--spacing-3) var(--spacing-5);
    border: 0;
    border-radius: 0;
  }
  .panel :global(.tett .valg[aria-current='page'])::before {
    content: '';
    position: absolute;
    inset-block: 0;
    left: 0;
    width: 3px;
    background: var(--brand);
  }
  .panel :global(.tett .valg[aria-current='page']:hover) {
    background: var(--sidebar-active);
  }
  /* Merknaden står på den tonede flaten under avsenderen, uten egen skillelinje (#2994). */
  .prototype {
    padding: 0 var(--spacing-5) var(--spacing-3);
    color: var(--ink-3);
    font-size: 12px;
    line-height: 1.3;
  }
  /* Topplinja og arbeidet har de samme kantene, og arbeidet står midtstilt. */
  .varden {
    --kant: max(var(--spacing-6), calc((100% - var(--varden-arbeid)) / 2));
  }
  .topp {
    --topplinje-kant: var(--kant);
    grid-area: topp;
    min-width: 0;
  }
  .flate {
    grid-area: flate;
    min-width: 0;
  }
  .varden:has(:global(.sporlesing)) {
    background: var(--surface);
  }
  .varden.innfelt {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      'strek'
      'topp'
      'flate';
  }
  .varden.toArk {
    --kant: max(var(--spacing-6), calc((100% - var(--varden-ramme)) / 2));
  }
  /* Topplinja og arbeidet deler `--kant` i alle visningene av saken, så logoen står stille
     når parten går mellom sporsiden, skjemaet og brevkontrollen. */
  @media (min-width: 1181px) {
    .varden.toArk {
      --kant: max(calc(var(--varden-sporrom) / 2), calc((100% - var(--varden-ramme)) / 2));
    }
    .varden.toArk:has(:global(.sporlesing)) {
      --kant: max(
        calc(var(--varden-sporrom) / 2),
        calc((100% - 2 * var(--varden-ark) - var(--varden-sporrom)) / 2)
      );
    }
    .varden.toArk:has(:global(.skjemaflate:not(.leser))) {
      --kant: max(
        calc(var(--varden-sporrom) / 2),
        calc((100% - var(--varden-ark) - var(--varden-skjemapanel) - var(--varden-sporrom)) / 2)
      );
    }
  }
  @media (max-width: 860px) {
    .varden,
    .varden.toArk {
      --kant: var(--spacing-4);
    }
  }
  /* Der panelet er felt inn: lenken til sakslisten, saken og sporene under topplinja, på én
     flate uten strek mellom radene (U-16 i BF-44, #2992). Raden for saken er 48 px og fanene 44 px
     med én tittellinje; en lang tittel brytes. */
  .saksrader {
    padding: 0 var(--kant);
    border-bottom: var(--rule);
    background: var(--surface);
    font-size: 14px;
  }
  /* Første linje i nummeret og tittelen står midt på lenken «Saker», som er 44 px høy. */
  .sakslinje {
    display: flex;
    align-items: flex-start;
    min-width: 0;
    padding-block: 2px;
  }
  .sakslinje .kode,
  .sakslinje h1 {
    align-self: baseline;
  }
  .sakslinje :global(.tilsakslisten + .kode),
  .sakslinje :global(.tilsakslisten + h1) {
    margin-left: var(--spacing-6);
  }
  .sakslinje .kode + h1 {
    margin-left: var(--spacing-2);
  }
  /* Catenda står til høyre på raden, og en lang tittel brytes før den (#2994). */
  .sakslinje .catenda {
    display: flex;
    flex: none;
    margin-left: auto;
    padding-left: var(--spacing-6);
  }
  .sakslinje .kode {
    flex: none;
    padding-top: 11px;
    color: var(--ink-3);
    font-size: 14px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  .sakslinje h1 {
    min-width: 0;
    padding-block: 11px var(--spacing-2);
    color: var(--ink);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.35;
    overflow-wrap: anywhere;
    text-wrap: pretty;
  }
  /* Streken under den valgte fanen ligger på skillelinja under radene. */
  .sporrad {
    display: flex;
    margin-bottom: -1px;
  }
  @media (max-width: 860px) {
    .varden {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto auto 1fr;
      grid-template-areas:
        'strek'
        'topp'
        'panel'
        'flate';
    }
    .panelkolonne {
      border-inline-end: 0;
      border-bottom: var(--rule);
    }
    .panel {
      position: static;
      height: auto;
    }
    .bunn {
      display: none;
    }
    /* «Vederlagsjustering» og «Krav om endringsordre» får ikke plass i tre kolonner på en
       telefon, så valgene bryter i rader (design-reviewet 01.11, #1450). */
    .panel :global(.valgene) {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
      gap: var(--spacing-2);
    }
    /* Den tette varianten står som like faner over arbeidet, med streken under den valgte
       (panel B i prototypen). */
    .panel :global(.tett .etikett) {
      display: none;
    }
    .panel :global(.tett .valgene) {
      display: grid;
      grid-template-columns: none;
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
      gap: 0;
      height: 100%;
    }
    .panel :global(.tett .valgene li) {
      display: flex;
    }
    /* Til høyre er det 6 px, så navnet, prikken for uleste og pennen for utkast står på én linje
       i en fane på 130 px (#2992). */
    .panel :global(.tett .valg) {
      justify-content: flex-start;
      padding: var(--spacing-3) 6px var(--spacing-3) var(--spacing-4);
      border-block: 0;
      overflow-wrap: anywhere;
    }
    .panel :global(.tett .valg[aria-current='page'])::before {
      inset: auto 0 0;
      width: auto;
      height: 3px;
    }
  }
</style>
