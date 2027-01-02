<!--
  Sakene i rapporten som liste under 800 px (U-12 i BF-53): gruppehodet har delsummene med navnet
  ved siden av verdien, og hver sak har det krevde synlig og svarene bak «Svar og sammenfall».
-->
<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import type { Rapportgruppe, Rapportsummer } from '#kjerne/utledning/rapport.ts';
  import Rapportcelle from './Rapportcelle.svelte';
  import Rapportgruppeknapp from './Rapportgruppeknapp.svelte';
  import Rapportsak from './Rapportsak.svelte';
  import type { Rapportvalg } from './rapportvalg';
  import {
    delsum,
    delsummenStaar,
    ikkeITallet,
    inngaarITallet,
    sumradenStaar,
    type Kolonne,
    type Rapportrad,
    type Rapportvisning,
  } from './rapporten';
  import { RAPPORTEN } from './tekster';

  let {
    visning,
    summer,
    valg,
    aapne,
    veksle,
    sakslenke,
    gaaTil,
  }: {
    visning: Rapportvisning;
    /** Summene for hele prosjektet. */
    summer: Rapportsummer;
    valg: Rapportvalg;
    aapne: ReadonlySet<Rapportgruppe>;
    veksle: (gruppe: Rapportgruppe) => void;
    sakslenke: (sakId: string) => string;
    gaaTil: (sakId: string) => void;
  } = $props();

  const SUMMENE: [string, Kolonne][] = [
    [RAPPORTEN.vederlagUtenforEo, 'krevdVederlag'],
    [RAPPORTEN.vederlagIEo, 'telles'],
    [RAPPORTEN.fristUtenforEo, 'krevdFrist'],
    [RAPPORTEN.fristIEo, 'fristIEo'],
  ];
  const SVARENE = [
    ['vederlag', RAPPORTEN.vederlag, 'svarVederlag', 'enighetVederlag'],
    ['frist', RAPPORTEN.frist, 'svarFrist', 'enighetFrist'],
  ] as const;
  /** Svaret og enigheten i hvert spor. Et krav uten svar står som setning i stedet. */
  const svarene = (r: Rapportrad) =>
    SVARENE.flatMap(([spor, navn, svar, enighet]) => [
      {
        navn: `${navn}: ${RAPPORTEN.svar.toLowerCase()}`,
        verdier: r.koe?.[spor].uten_svar ? [] : visning.celle(r, svar, 'liste'),
      },
      {
        navn: `${navn}: ${RAPPORTEN.enighet.toLowerCase()}`,
        verdier: visning.celle(r, enighet, 'liste'),
      },
    ]).filter((s) => s.verdier.length);
</script>

{#snippet summene(s: Rapportsummer)}
  <dl class="summer">
    {#each SUMMENE as [navn, kolonne] (kolonne)}
      {@const d = delsummenStaar(valg, kolonne) ? delsum(s, kolonne) : null}
      {#if d}<div>
          <dt>{navn}</dt>
          <dd><Rapportcelle verdier={[d]} /></dd>
        </div>{/if}
    {/each}
  </dl>
{/snippet}

{#snippet raden(r: Rapportrad)}
  {@const krevdeller = r.eo
    ? ([
        [RAPPORTEN.telles, 'telles'],
        [RAPPORTEN.frist, 'fristIEo'],
      ] as const)
    : ([
        [RAPPORTEN.vederlag, 'krevdVederlag'],
        [RAPPORTEN.frist, 'krevdFrist'],
      ] as const)}
  <li class="sak" class:barn={r.under}>
    <Rapportsak rad={r} {sakslenke} {gaaTil} />
    {#if r.eo || r.koe?.gruppe}
      <dl class="fakta">
        {#each krevdeller as [navn, kolonne] (kolonne)}
          <div class:merket={inngaarITallet(r, kolonne, valg.utvalg)}>
            <dt>{navn}</dt>
            <dd>
              <Rapportcelle
                stolpe={false}
                verdier={visning.celle(r, kolonne, 'liste')}
                merknad={ikkeITallet(r, kolonne, valg.utvalg)}
              />
            </dd>
          </div>
        {/each}
      </dl>
    {/if}
    {#if r.koe}
      {@const svar = svarene(r)}
      {#each visning.utenSvar(r.koe) as setning (setning)}<p class="uten">{setning}</p>{/each}
      {#if svar.length}
        <details>
          <summary><ChevronRight size={16} aria-hidden="true" />{RAPPORTEN.svarOgEnighet}</summary>
          <dl class="fakta">
            {#each svar as s (s.navn)}
              <div>
                <dt>{s.navn}</dt>
                <dd><Rapportcelle verdier={s.verdier} /></dd>
              </div>
            {/each}
          </dl>
        </details>
      {/if}
    {/if}
  </li>
{/snippet}

{#snippet radene(rader: Rapportrad[])}
  {#each rader as r (r.sakId)}{@render raden(r)}{/each}
{/snippet}

{#if valg.gruppert}{#each visning.grupper as g (g.gruppe)}
    {@const aapen = aapne.has(g.gruppe)}
    <section aria-labelledby="gruppenavn-{g.gruppe}">
      <div class="gruppe">
        <h3 id="gruppenavn-{g.gruppe}">
          <Rapportgruppeknapp gruppe={g.gruppe} {aapen} {veksle} />
        </h3>
        {#if g.rader.length < g.antall}
          <p class="vises">{RAPPORTEN.vises(g.rader.length, g.antall)}</p>
        {/if}
        {@render summene(g.summer)}
      </div>
      <ul id="gruppe-{g.gruppe}" hidden={!aapen}>
        {@render radene(g.rader)}
      </ul>
    </section>
  {/each}{:else}
  <ul>{@render radene(visning.utenGrupper.krav)}</ul>
  {#if visning.utenGrupper.endringsordrer.length}
    <h3 class="underhode">{RAPPORTEN.endringsordrene}</h3>
    <ul>{@render radene(visning.utenGrupper.endringsordrer)}</ul>
  {/if}
{/if}
{#if valg.gruppert && visning.utenforGruppene.length}
  <ul>
    {@render radene(visning.utenforGruppene)}
  </ul>
{/if}
{#if sumradenStaar( valg, SUMMENE.map(([, kolonne]) => kolonne) )}
  <section class="hele" aria-labelledby="hele-prosjektet">
    <h3 id="hele-prosjektet">{RAPPORTEN.heleProsjektet}</h3>
    {@render summene(summer)}
  </section>
{/if}

<style>
  /* Flaten går ut til kanten av skjermen, og teksten står på samme akse som resten av siden. */
  .gruppe {
    margin: 0 calc(-1 * var(--rapportkant));
    padding: var(--spacing-1) var(--rapportkant) 10px;
    border-top: var(--rule);
    border-bottom: var(--rule-subtle);
    background: var(--surface-warm);
  }
  h3 {
    font-size: 14px;
    font-weight: 600;
  }
  h3 :global(button) {
    width: 100%;
    min-height: 44px;
  }
  summary:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  dl,
  dd {
    margin: 0;
  }
  .summer {
    display: grid;
    gap: var(--spacing-1);
    margin-left: 24px;
  }
  .summer div {
    display: flex;
    justify-content: space-between;
    gap: var(--spacing-3);
  }
  .summer dt {
    color: var(--ink-2);
    font-size: 12px;
    line-height: 21px;
  }
  .summer dd {
    max-width: 55%;
    font-size: 14px;
    font-weight: 600;
    text-align: right;
  }
  .sak {
    padding: 12px 0;
    border-bottom: var(--rule-subtle);
    font-size: 14px;
  }
  .barn {
    padding-left: var(--spacing-4);
  }
  .fakta {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--spacing-2) var(--spacing-4);
    margin-top: var(--spacing-2);
  }
  /* Samme flate og strek som nøkkeltallet feltet er med i. */
  .fakta .merket {
    margin: calc(-1 * var(--spacing-1)) calc(-1 * var(--spacing-2));
    padding: var(--spacing-1) var(--spacing-2);
    background: var(--surface-selected);
    box-shadow: inset 0 -2px 0 var(--ink);
  }
  /* Flaten går 4 px ned, så teksten under trenger luft. */
  .fakta:has(.merket) {
    margin-bottom: var(--spacing-2);
  }
  .vises {
    margin: 0 0 var(--spacing-1) 24px;
    color: var(--ink-2);
    font-size: 12px;
    font-weight: 500;
  }
  .underhode {
    padding: var(--spacing-6) 0 var(--spacing-2);
    border-bottom: var(--rule);
  }
  .fakta dt {
    color: var(--ink-3);
    font-size: 12px;
  }
  .uten {
    margin-top: var(--spacing-1);
    color: var(--ink-2);
    font-size: 12px;
  }
  summary {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-1);
    min-height: 44px;
    color: var(--brand);
    font-weight: 500;
    cursor: pointer;
  }
  summary:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  details[open] > summary :global(svg) {
    rotate: 90deg;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .hele {
    padding: 12px 0;
    border-top: 2px solid var(--ink);
  }
  .hele .summer {
    margin: var(--spacing-1) 0 0;
  }
</style>
