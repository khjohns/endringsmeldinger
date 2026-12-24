<!--
  Panelet til venstre i saken: saksomslaget med saken, sporene og partene, og det samme for et
  skjema før saken finnes (panel B i `vederlagsoversikt.html`, #1899, #2994). Avsenderen nederst
  og bredden eies av `Vardenskall`.
-->
<script lang="ts" module>
  /**
   * Det panelet viser fra skjemaet for ny sak: tittelen, navnet på forholdet TE har valgt og
   * kontraktsforkortelsen før sendingen.
   */
  export type NySakIPanelet = {
    tittel: string;
    forhold: string | null;
    kontraktsforkortelse: string | null;
    /** Skjemaet er endringsordren, som ikke har spor (BF-06, #3000). */
    endringsordre?: boolean;
  };
</script>

<script lang="ts">
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Spor } from '#kjerne/typer.ts';
  import type { Betegnelse } from '#kjerne/utledning/visning.ts';
  import { Pencil } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import { medietreff } from './medie.svelte';
  import Catendalenke from './Catendalenke.svelte';
  import TilSakslisten from './TilSakslisten.svelte';
  import { kontraktsrader, type Kontrakt } from './kontrakt';
  import { forholdetISaken } from './lesing';
  import { SPORGRUPPENE, type Sporlinje, type Sporlinjer } from './sporlinjer';
  import { SAKEN, SAKSLISTE, SPORNAVN, TRAADEN } from './tekster';

  let {
    kjernesak,
    skjemaet,
    linjer,
    valgt,
    kontrakt,
    sakskode,
    saksliste,
    onvelg,
  }: {
    kjernesak: Kjernesakkontekst;
    /** Det panelet viser fra skjemaet for ny sak, eller `null` når saken finnes. */
    skjemaet: NySakIPanelet | null;
    /** De samme opplysningene om sporene som raden i topplinja leser, eller `null` for EO-saken. */
    linjer: Sporlinjer | null;
    valgt: Spor;
    kontrakt: Kontrakt;
    sakskode: string | null;
    /** Lenken til sakslisten, over sakstittelen (#1473, #2987). */
    saksliste?: string;
    onvelg: (spor: Spor) => void;
  } = $props();

  const u = $derived(kjernesak.utledning);
  const catendalenke = $derived(kjernesak.sak?.catenda_lenke ?? null);
  // Forholdet heter det TE påberoper i sporlista, som i sporhodet (OV-U78).
  const forholdsnavn = $derived((u && forholdetISaken(u)?.navn) ?? SPORNAVN.forhold);
  const parter = $derived(
    (['TE', 'BH'] as const).flatMap((part) =>
      kontraktsrader(kontrakt, [part === 'TE' ? 'entreprenoer' : 'byggherre']).map(
        ([etikett, navn]) => [part, etikett, navn] as const
      )
    )
  );

  // Tilstanden styrer bare blekket i panelet, aldri en farge (system.md, «Skallet»).
  const sportilstand = (kode: Betegnelse | null) =>
    kode === 'ingen_varsel_eller_krav'
      ? 'tomt'
      : kode === 'enige' || kode === 'trukket' || kode === 'paalegg_frafalt'
        ? 'avklart'
        : 'aapent';

  // På smal skjerm står sporene som faner som rulles sidelengs; den valgte rulles fram (#2021).
  let sporene = $state<HTMLElement | null>(null);
  const faner = medietreff('(max-width: 860px)');
  $effect(() => {
    if (!faner.treff || !sporene) return;
    void valgt;
    const fane = sporene.querySelector<HTMLElement>('[aria-current="page"]');
    if (!fane) return;
    // Bare sidelengs i fanene, så siden ikke hopper (code-review i #2021).
    const f = fane.getBoundingClientRect();
    const n = sporene.getBoundingClientRect();
    if (f.left < n.left) sporene.scrollLeft += f.left - n.left;
    else if (f.right > n.right) sporene.scrollLeft += f.right - n.right;
  });
</script>

{#snippet sporgruppene(spor: Snippet<[Spor]>)}
  {#each SPORGRUPPENE as gruppe (gruppe.id)}
    <div class="gruppe">
      <p class="etikett" id={`spor-${gruppe.id}`}>{gruppe.etikett}</p>
      <ul class="valgene" aria-labelledby={`spor-${gruppe.id}`}>
        {#each gruppe.spor as s (s)}
          <li>{@render spor(s)}</li>
        {/each}
      </ul>
    </div>
  {/each}
{/snippet}

{#snippet sporIsaken(s: Spor, l: Sporlinje)}
  <button
    type="button"
    class="valg {sportilstand(l.kode)}"
    class:forholdet={s === 'forhold'}
    aria-current={valgt === s ? 'page' : undefined}
    onclick={() => onvelg(s)}
  >
    <span class="navn">{s === 'forhold' ? forholdsnavn : SPORNAVN[s]}</span>
    <span class="kortnavn">{TRAADEN.sporet[s]}</span>
    <span class="ulestprikk" class:synlig={l.uleste > 0} aria-hidden="true"></span>
    {#if l.betegnelse || l.brev}<span class="st"
        >{#if l.betegnelse}<span class="betegnelse">{l.betegnelse}</span
          >{/if}{#if l.betegnelse && l.brev}<span class="prikk" aria-hidden="true">·</span><span
            class="visually-hidden">{SAKEN.skilleForSkjermleseren}</span
          >{/if}{#if l.brev}<span class="brevet">{l.brev}</span>{/if}</span
      >{/if}
    {#each l.tillegg as t (t)}<span class="st2">{t}</span>{/each}
    {#if l.uleste}<span class="uleste"
        ><span class="visually-hidden">{SAKEN.skilleForSkjermleseren}</span>{TRAADEN.antallUleste(
          l.uleste
        )}</span
      >{/if}
    {#if l.utkast}{@render utkastmerket(valgt === s)}{/if}
  </button>
{/snippet}

<!-- Før sendingen er sporene ikke valg ennå, og kravene har ingen status (U-13 i BF-05). -->
{#snippet sporFoerSendingen(s: Spor, forhold: string | null)}
  {#if s === 'forhold'}
    <div class="valg utenhandling aapent forholdet" aria-current="page">
      <span class="navn" class:ikkevalgt={!forhold}>{forhold ?? SPORNAVN.forhold}</span>
      <span class="kortnavn">{TRAADEN.sporet[s]}</span>
      {@render utkastmerket(false)}
    </div>
  {:else}
    <div class="valg utenhandling tomt">
      <span class="navn">{SPORNAVN[s]}</span>
      <span class="kortnavn">{TRAADEN.sporet[s]}</span>
    </div>
  {/if}
{/snippet}

{#snippet partene()}
  {#if parter.length}
    <section class="parter" aria-label={SAKEN.partene}>
      <dl>
        {#each parter as [part, etikett, navn] (part)}
          <div>
            <dt>{etikett}</dt>
            <dd>
              <span class="partnavn">{navn}</span>
              <!-- Ringen er nøkkelen mot ringene i brevtråden (system.md, «Skallet»). -->
              <span class="ring" class:fylt={part === 'BH'} aria-hidden="true">{part}</span>
            </dd>
          </div>
        {/each}
      </dl>
    </section>
  {/if}
{/snippet}

<!-- Merket «Utkast» i panelet, og under 861 px pennen med samme navn (#2992). -->
{#snippet utkastmerket(skjult: boolean)}
  <span class="utkast" class:skjult
    ><span class="merke-utkast">{SAKEN.utkast}</span><span class="utkastikon"
      ><Pencil size={12} aria-hidden="true" /><span class="visually-hidden">{SAKEN.utkast}</span
      ></span
    ></span
  >
{/snippet}

{#if skjemaet}
  {@const tittel = skjemaet.tittel.trim()}
  <header class="omslag">
    {#if saksliste}<div class="navrad"><TilSakslisten href={saksliste} /></div>{/if}
    <p class="sakstittel" class:tom={!tittel}>{tittel || SAKSLISTE.utenTittel}</p>
  </header>
  <!-- Skjemaet for endringsordren viser sakene selv, og EO-saken har ingen spor (#3000). -->
  {#if !skjemaet.endringsordre}
    <div class="sporene tett" role="group" aria-label={SAKEN.sporene}>
      {#snippet foerSendingen(s: Spor)}{@render sporFoerSendingen(s, skjemaet.forhold)}{/snippet}
      {@render sporgruppene(foerSendingen)}
    </div>
  {/if}
  {@render partene()}
{:else if u && kjernesak.saksbilde}
  <!-- «Saker» og Catenda på én rad, midt på merket i topplinja (#2994). -->
  <header class="omslag">
    {#if saksliste || catendalenke}<div class="navrad">
        {#if saksliste}<TilSakslisten href={saksliste} />{/if}
        {#if catendalenke}<span class="catenda"><Catendalenke href={catendalenke} /></span>{/if}
      </div>{/if}
    {#if sakskode}<p class="kode">{sakskode}</p>{/if}
    <h1 class="sakstittel">{kjernesak.saksbilde.tittel ?? SAKSLISTE.utenTittel}</h1>
    {#if u.ikkeVurderteBrev.length}<p class="merknad">{SAKEN.dokumentasjonIkkeSendt}</p>{/if}
  </header>

  <!-- Forholdet og kravene som bygger på det, i hver sin gruppe, rett under saken, og partene
         under sporene (oppdragsgiver 06.11, #1631, #2994). -->
  {#if linjer}
    <nav class="sporene tett" aria-label={SAKEN.sporene} bind:this={sporene}>
      {#snippet iSaken(s: Spor)}{@render sporIsaken(s, linjer[s])}{/snippet}
      {@render sporgruppene(iSaken)}
    </nav>
  {/if}
  {@render partene()}
{/if}

<style>
  /* Saksomslaget: saken, sporene og partene, med teksten på samme akse og et inntrukket skille
     under saken og før partene (system.md, «Skallet», #2994). */
  .omslag {
    margin: 0 var(--spacing-5);
    padding-bottom: var(--spacing-4);
    border-bottom: var(--rule-subtle);
  }
  .omslag:not(:has(.navrad)) {
    padding-top: var(--spacing-4);
  }
  /* Raden er like høy som topplinja, så «Saker» står midt på merket (#2994). */
  .navrad {
    display: flex;
    align-items: center;
    gap: var(--spacing-4);
    min-height: 60px;
  }
  .navrad .catenda {
    display: flex;
    margin-left: auto;
  }
  .kode + .sakstittel {
    margin-top: var(--spacing-1);
  }
  .sakstittel {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.35;
    letter-spacing: -0.01em;
    text-wrap: pretty;
  }
  .sakstittel.tom,
  .valg[aria-current='page'] .navn.ikkevalgt {
    color: var(--ink-3);
    font-weight: 500;
  }
  .sporene .valg.utenhandling {
    cursor: default;
  }
  .sporene .valg.utenhandling.tomt:hover {
    background: none;
  }
  .kode {
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;
  }
  .merknad {
    margin-top: var(--spacing-3);
    color: var(--ink-3);
    font-size: 12px;
  }
  /* Partene står nederst, over avsenderen, og ledig høyde står mellom sporene og partene. På en
     lav skjerm følger de sporene, og panelet ruller (#2994). */
  .parter {
    margin: auto var(--spacing-5) 0;
    padding: var(--spacing-4) 0;
    border-top: var(--rule-subtle);
  }
  .parter dl {
    display: grid;
    gap: var(--spacing-3);
  }
  .parter div {
    position: relative;
    min-width: 0;
    padding-right: 32px;
  }
  .parter dt {
    color: var(--ink-3);
    font-size: 12px;
    line-height: 1.3;
  }
  .partnavn {
    display: block;
    overflow: hidden;
    color: var(--ink);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .ring {
    position: absolute;
    top: 50%;
    right: 0;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border: 1px solid var(--ink-3);
    border-radius: 9999px;
    background: var(--surface);
    color: var(--ink-2);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1;
    transform: translateY(-50%);
  }
  .ring.fylt {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--surface);
  }
  /* Gruppene skilles med luft, ikke linjer (#2994). */
  .sporene {
    display: flex;
    flex-direction: column;
    padding: var(--spacing-4) 0 var(--spacing-6);
  }
  .gruppe + .gruppe {
    margin-top: var(--spacing-5);
  }
  /* 8 px fra overskriften til første rad, så flaten til valgt spor ikke når overskriften. */
  .sporene .etikett {
    margin: 0;
    padding: 0 var(--spacing-5) var(--spacing-2);
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
  }
  .navn {
    font-size: 14px;
    line-height: 1.35;
    text-wrap: pretty;
  }
  .st,
  .st2,
  .uleste {
    margin-top: var(--spacing-1);
    font-size: 12px;
    line-height: 1.4;
    font-variant-numeric: tabular-nums;
  }
  .prikk {
    margin-inline: var(--spacing-1);
    color: var(--ink-4);
  }
  .brevet,
  .st2 {
    color: var(--ink-3);
    font-weight: 400;
  }
  /* «● 1 ulest», med prikken fra fanene. Prikken er tom for skjermleseren (#2994). */
  .uleste {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--ink);
    font-weight: 600;
    line-height: 1.3;
  }
  .uleste::before {
    content: '';
    flex: none;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--brand);
  }
  .valg .utkast {
    margin-top: var(--spacing-1);
  }
  /* Panelet til venstre viser merket bare når et annet spor er valgt («Utkastet»). */
  .valg .utkast.skjult,
  .ulestprikk,
  .utkastikon {
    display: none;
  }
  .ulestprikk.synlig {
    visibility: visible;
  }
  /* Blekket etter tilstanden, uten farge (system.md, «Skallet»). */
  .aapent .navn {
    color: var(--ink);
    font-weight: 600;
  }
  /* Statuslinja er sekundær, også i det valgte sporet (#2994). */
  .aapent .betegnelse {
    color: var(--ink-2);
    font-weight: 500;
  }
  .avklart .navn {
    color: var(--ink-2);
    font-weight: 500;
  }
  .avklart .betegnelse {
    color: var(--ink-3);
    font-weight: 500;
  }
  .tomt .navn {
    color: var(--ink-3);
    font-weight: 500;
  }
  .tomt .betegnelse {
    color: var(--ink-4);
    font-weight: 400;
  }
  .valg[aria-current='page'] .navn {
    color: var(--ink);
    font-weight: 600;
  }
  .valg[aria-current='page'] .betegnelse {
    color: var(--ink-2);
    font-weight: 500;
  }
  /* På smal skjerm står sporene som faner over arbeidet (panel B i prototypen). */
  .kortnavn {
    display: none;
  }
  /* Der panelet står over arbeidet, er sporene tre like faner uten rulling, og bare navnet, de
     uleste og merket «Utkast» står, som i topplinja der panelet er felt inn. Partene og
     betegnelsen står i saken og i sporet. */
  @media (max-width: 860px) {
    /* «Saker» og saksnummeret på én linje, med tittelen under (#2992). */
    /* Catenda står til høyre på raden med «Saker» og nummeret, over tittelen (#2994). */
    .omslag,
    .omslag:not(:has(.navrad)) {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: var(--spacing-6);
      margin: 0;
      padding: var(--spacing-1) var(--spacing-4) var(--spacing-3);
      border-bottom: 0;
    }
    .navrad {
      display: contents;
    }
    .navrad .catenda {
      order: 1;
    }
    .omslag .sakstittel,
    .omslag .merknad {
      order: 2;
      flex-basis: 100%;
    }
    .kode + .sakstittel {
      margin-top: 0;
    }
    /* På raden med «Saker» har nummeret samme størrelse som i raden for saken (#2992). */
    .kode {
      font-size: 14px;
      font-weight: 500;
    }
    .parter,
    .merknad,
    .st,
    .st2 {
      display: none;
    }
    .sporene {
      display: grid;
      grid-template-columns: 1fr 2fr;
      padding: 0;
    }
    .sporene .gruppe {
      margin: 0;
    }
    /* Fanene har navnet, prikken for uleste og pennen for utkast på én linje, så høyden er den
       samme i alle tilstander. Antallet uleste står for skjermleseren (#2992). */
    .sporene .valg {
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 6px;
    }
    .sporene .uleste {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: 0;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .sporene .ulestprikk {
      display: block;
      flex: none;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--brand);
      visibility: hidden;
    }
    .sporene .ulestprikk.synlig {
      visibility: visible;
    }
    .sporene .utkast {
      display: inline-flex;
      margin: 0 0 0 -2px;
    }
    .sporene .utkast.skjult {
      display: inline-flex;
      visibility: hidden;
    }
    .sporene .utkast .merke-utkast {
      display: none;
    }
    .sporene .utkastikon {
      display: inline-flex;
      color: var(--draft);
    }
    .gruppe + .gruppe {
      border-left: var(--rule-subtle);
    }
    /* Den første fanen heter «Forholdet» i alle bredder med vannrette faner, som i raden der
       panelet er felt inn. Det konkrete forholdet står i panelet som står (#2994). */
    .forholdet .navn {
      display: none;
    }
    .forholdet .kortnavn {
      display: block;
    }
    .kortnavn {
      font-size: 14px;
      line-height: 1.35;
    }
    .aapent .kortnavn {
      color: var(--ink);
      font-weight: 600;
    }
    .avklart .kortnavn {
      color: var(--ink-2);
      font-weight: 500;
    }
    .tomt .kortnavn {
      color: var(--ink-3);
      font-weight: 500;
    }
    .valg[aria-current='page'] .kortnavn {
      color: var(--ink);
      font-weight: 600;
    }
  }
  /* Navnet, prikken og pennen står på én linje, så prikken og pennen aldri står alene under
     navnet. Pennen kan gå inn i polstringen til høyre. Under 375 px får fanen bryte (#2994). */
  @media (min-width: 375px) and (max-width: 860px) {
    .sporene .valg {
      flex-wrap: nowrap;
    }
    .sporene :is(.navn, .kortnavn) {
      flex-shrink: 0;
    }
  }
  @media (max-width: 560px) {
    .navn {
      display: none;
    }
    .kortnavn {
      display: block;
    }
  }
</style>
