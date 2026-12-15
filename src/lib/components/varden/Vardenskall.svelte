<!--
  Skallet i Varden: panelet til venstre som et saksomslag, med innholdet kalleren gir øverst og
  avsenderen nederst (panel B i `vederlagsoversikt.html`, #1899), og arbeidsflaten med topplinja.
  Saken og sakslisten bruker det samme skallet (#1450). Der panelet er felt inn, står sakens
  nummer i stien og sporene i en rad under den (U-16 i BF-44).
-->
<script lang="ts" module>
  /** Et ledd i stien i topplinja. Det siste leddet er siden brukeren står på. */
  export type Smule = { tekst: string; href?: string };
</script>

<script lang="ts">
  import '#lib/components/kontraktsbord/theme.css';
  import type { Snippet } from 'svelte';
  import osloLogo from '@oslokommune/punkt-assets/dist/logos/oslologo.svg?inline';
  import { kontraktFraProsjektet, kontraktsrader, type Kontrakt } from './kontrakt';
  import { medietreff } from './medie.svelte';
  import { SAKEN, initialer } from './tekster';

  let {
    sti = [],
    bruker = null,
    kontrakt,
    visKontrakten = true,
    bred = false,
    toArk = false,
    sakstittel = null,
    kontraktsforkortelse = null,
    panelnavn,
    panel,
    topplinje,
    sporrad,
    children,
  }: {
    /** Stien til siden, fra «Solfar» til saken (prototypen `grunnlagsoversikt.html`). */
    sti?: Smule[];
    /**
     * Den innloggede, med navnet fra sesjonen. Firmanavnet venter på at serveren leser teamet i
     * Catenda: kontraktssiden er ikke organisasjonen (CLAUDE.md, «Domenet»).
     */
    bruker?: { name: string } | null;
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
    /** Sakens tittel, som er skjult visuelt der panelet er felt inn. */
    sakstittel?: string | null;
    /** Kontraktens forkortelse i brevmerkingen, som «K201» (LV-U44). */
    kontraktsforkortelse?: string | null;
    /** Navnet på panelet for skjermleseren, som «Saksoversikt KOE-17». */
    panelnavn?: string;
    panel?: Snippet;
    /** Lenkene i topplinja, som gjelder hele saken eller prosjektet. */
    topplinje?: Snippet;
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

  // Avsenderen nederst har prosjektet og kontraktsformen når kontrakten ikke står over (panel B).
  const fotlinjer = $derived(kontrakt ?? kontraktFraProsjektet());
</script>

<div class="varden tema-varden" class:innfelt={panelInne} class:toArk>
  <!-- Streken løper over panelet og topplinja, også der panelet er felt inn (system.md, «Skallet»). -->
  <div class="toppstrek" aria-hidden="true"></div>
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
            {#if !visKontrakten && fotlinjer.prosjekt}<span class="prosjekt"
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
    <header>
      <!-- Der panelet er felt inn, er sakens tittel overskriften for siden, som i omslaget. -->
      {#if panelInne && sakstittel}<h1 class="visually-hidden">{sakstittel}</h1>{/if}
      <div class="topplinje">
        {#if sti.length}
          <nav class="sti" aria-label={SAKEN.stien}>
            <ol>
              {#each sti as smule, i (i)}
                <li class:merkenavn={i === 0}>
                  {#if i === 0}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      width="26"
                      height="26"
                      fill="var(--brand)"
                    >
                      <path
                        d="M1.65 11.7Q3.4 6.6 7.25 5.6"
                        fill="none"
                        stroke="var(--brand)"
                        stroke-width="2"
                        stroke-linecap="round"
                      />
                      <circle cx="12.35" cy="5.4" r="2.65" />
                    </svg>
                  {:else}<span class="skille" aria-hidden="true">/</span>{/if}
                  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
                  {#if smule.href}<a href={smule.href}>{smule.tekst}</a>{:else}<span
                      aria-current={i === sti.length - 1 ? 'page' : undefined}>{smule.tekst}</span
                    >{/if}
                </li>
              {/each}
            </ol>
          </nav>
        {/if}
        {@render topplinje?.()}
        {#if bruker?.name}
          <p class="bruker">
            <span class="initialer" aria-hidden="true">{initialer(bruker.name)}</span>
            <span class="navn">{bruker.name}</span>
          </p>
        {/if}
        {#if panelInne && sporrad}<div class="sporrad">{@render sporrad()}</div>{/if}
      </div>
    </header>
    {@render children()}
  </div>
</div>

<style>
  .varden {
    display: grid;
    grid-template-columns: 280px minmax(0, 1fr);
    grid-template-rows: auto 1fr;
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
    grid-column: 1 / -1;
    height: 3px;
    background: var(--brand);
  }
  .panelkolonne {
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
  .panel :global(.tett .valg) {
    min-height: 44px;
    padding: var(--spacing-3) var(--spacing-5);
    border-block: 1px solid transparent;
    border-left: 0;
    border-radius: 0;
  }
  .panel :global(.tett .valg[aria-current='page']) {
    border-block-color: var(--rule-color);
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
  .prototype {
    padding: var(--spacing-2) var(--spacing-5);
    border-top: var(--rule);
    color: var(--ink-3);
    font-size: 12px;
    line-height: 1.3;
  }
  /* Topplinja og arbeidet har de samme kantene, og arbeidet står midtstilt. */
  .flate {
    --kant: max(var(--spacing-6), calc((100% - var(--varden-arbeid)) / 2));
    min-width: 0;
  }
  .varden:has(:global(.sporlesing)) {
    background: var(--surface);
  }
  .varden.innfelt {
    grid-template-columns: minmax(0, 1fr);
  }
  .toArk .flate {
    --kant: max(var(--spacing-6), calc((100% - var(--varden-ramme)) / 2));
  }
  /* Topplinja og arbeidet deler `--kant` i alle visningene av saken, så logoen står stille
     når parten går mellom sporsiden, skjemaet og brevkontrollen. */
  @media (min-width: 1181px) {
    .toArk .flate {
      --kant: max(calc(var(--varden-sporrom) / 2), calc((100% - var(--varden-ramme)) / 2));
    }
    .toArk .flate:has(:global(.sporlesing)) {
      --kant: max(
        calc(var(--varden-sporrom) / 2),
        calc((100% - 2 * var(--varden-ark) - var(--varden-sporrom)) / 2)
      );
    }
    .toArk .flate:has(:global(.formdrakt .flate:not(.leser))) {
      --kant: max(
        calc(var(--varden-sporrom) / 2),
        calc((100% - var(--varden-ark) - var(--varden-skjemapanel) - var(--varden-sporrom)) / 2)
      );
    }
  }
  @media (max-width: 860px) {
    .flate,
    .toArk .flate {
      --kant: var(--spacing-4);
    }
  }
  .topplinje {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--spacing-6);
    min-height: var(--mockup-topbar-height);
    padding: 0 var(--kant);
    border-bottom: var(--rule);
    background: var(--surface);
    font-size: 14px;
  }
  .sti {
    margin-right: auto;
    min-width: 0;
  }
  .sti ol {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-1) var(--spacing-2);
    color: var(--ink-3);
  }
  .sti li {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
  }
  .sti a {
    color: var(--ink-2);
    text-decoration: none;
  }
  .sti a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
    border-radius: var(--r-felt);
  }
  .sti a:hover {
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .sti [aria-current] {
    color: var(--ink);
    font-weight: 500;
  }
  .sti .merkenavn :is(a, span) {
    color: var(--brand);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.025em;
  }
  .innfelt .topplinje {
    padding-top: var(--spacing-3);
    row-gap: var(--spacing-2);
  }
  .sporrad {
    display: flex;
    flex-basis: 100%;
    font-size: 14px;
  }
  .bruker {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
    margin-left: auto;
  }
  .initialer {
    display: grid;
    place-items: center;
    flex: none;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--brand);
    color: var(--on-brand);
    font-size: 12px;
    font-weight: 600;
  }
  .bruker .navn {
    font-weight: 600;
  }
  @media (max-width: 560px) {
    .sti {
      width: 100%;
    }
    .sti ol {
      flex-wrap: nowrap;
      gap: var(--spacing-1);
    }
    .sti li {
      gap: var(--spacing-1);
      overflow-wrap: anywhere;
    }
    .sti li:not(:first-child, :last-child) {
      min-width: 0;
    }
    .sti li:is(:first-child, :last-child) {
      flex: none;
      max-width: 40%;
    }
    .sti .merkenavn :is(a, span) {
      font-size: 18px;
    }
    .bruker .navn {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  }
  @media (max-width: 860px) {
    .varden {
      grid-template-columns: minmax(0, 1fr);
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
    .panel :global(.tett .valg) {
      justify-content: flex-start;
      padding: var(--spacing-3) var(--spacing-4);
      border-block: 0;
      overflow-wrap: anywhere;
    }
    .panel :global(.tett .valg[aria-current='page'])::before {
      inset: auto 0 0;
      width: auto;
      height: 3px;
    }
    .topplinje {
      flex-wrap: wrap;
      padding-block: var(--spacing-2);
    }
    /* Omslaget over har saksnummeret, så stien gjentar det ikke. */
    .varden:has(> .panelkolonne:not([hidden]) :global(.omslag)) .sti li:last-child {
      display: none;
    }
  }
  @media (min-width: 1181px) {
    /* Gi prosjektet plass før brukeren skyves til en egen rad. */
    .innfelt .sti {
      flex: 1 1 25rem;
    }
    .innfelt .sti ol {
      flex-wrap: nowrap;
      overflow-wrap: anywhere;
    }
    .innfelt .sti li:not(:last-child) {
      flex-shrink: 0;
      max-width: 30%;
    }
    .innfelt .topplinje {
      min-height: var(--varden-topplinje-innfelt);
      row-gap: var(--spacing-3);
    }
    .innfelt .sporrad {
      border-top: var(--rule-subtle);
    }
  }
</style>
