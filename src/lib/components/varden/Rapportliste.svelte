<!--
  Sakene i rapporten som liste under 800 px (U-12 i BF-53): gruppehodet har delsummene med navnet
  ved siden av verdien, og hver sak har det krevde synlig og svarene bak «Svar og enighet».
-->
<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import type { Rapportgruppe, Rapportsummer } from '#kjerne/utledning/rapport.ts';
  import { GRUPPENES_NAVN } from '#lib/kontroll/rapport.ts';
  import Rapportcelle from './Rapportcelle.svelte';
  import Rapportsak from './Rapportsak.svelte';
  import { delsum, type Kolonne, type Rapportrad, type Rapportvisning } from './rapporten';
  import { RAPPORTEN } from './tekster';

  let {
    visning,
    summer,
    aapne,
    veksle,
    sakslenke,
    gaaTil,
  }: {
    visning: Rapportvisning;
    /** Summene for hele prosjektet. */
    summer: Rapportsummer;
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
  const SVARENE: [string, Kolonne, Kolonne][] = [
    [RAPPORTEN.vederlag, 'svarVederlag', 'enighetVederlag'],
    [RAPPORTEN.frist, 'svarFrist', 'enighetFrist'],
  ];
</script>

{#snippet summene(s: Rapportsummer)}
  <dl class="summer">
    {#each SUMMENE as [navn, kolonne] (kolonne)}
      {@const d = delsum(s, kolonne)}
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
          <div>
            <dt>{navn}</dt>
            <!-- Kolonnen «Svar ikke registrert» står som setning under, så `valg` er ikke «Samlet» for et krav. -->
            <dd>
              <Rapportcelle
                stolpe={false}
                verdier={visning.celle(r, kolonne, r.eo ? 'samlet' : 'alle')}
              />
            </dd>
          </div>
        {/each}
      </dl>
    {/if}
    {#if r.koe}
      {@const koe = r.koe}
      {#each visning.utenSvar(koe) as setning (setning)}<p class="uten">{setning}</p>{/each}
      {@const svarene = SVARENE.flatMap(([navn, svar, enighet]) => [
        {
          navn: `${navn}: ${RAPPORTEN.svar.toLowerCase()}`,
          verdier: koe[svar === 'svarVederlag' ? 'vederlag' : 'frist'].uten_svar
            ? []
            : visning.celle(r, svar, 'alle'),
        },
        {
          navn: `${navn}: ${RAPPORTEN.enighet.toLowerCase()}`,
          verdier: visning.celle(r, enighet, 'alle'),
        },
      ]).filter((s) => s.verdier.length)}
      {#if svarene.length}
        <details>
          <summary>{RAPPORTEN.svarOgEnighet}</summary>
          <dl class="fakta">
            {#each svarene as s (s.navn)}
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

{#each visning.grupper as g (g.gruppe)}
  {@const aapen = aapne.has(g.gruppe)}
  <section aria-labelledby="gruppenavn-{g.gruppe}">
    <div class="gruppe">
      <h3 id="gruppenavn-{g.gruppe}">
        <button
          type="button"
          aria-expanded={aapen}
          aria-controls="gruppe-{g.gruppe}"
          onclick={() => veksle(g.gruppe)}
          ><ChevronRight size={16} aria-hidden="true" />{GRUPPENES_NAVN[g.gruppe]}</button
        >
      </h3>
      {@render summene(g.summer)}
    </div>
    <ul id="gruppe-{g.gruppe}" hidden={!aapen}>
      {#each g.rader as r (r.sakId)}{@render raden(r)}{/each}
    </ul>
  </section>
{/each}
{#if visning.utenforGruppene.length}
  <ul>
    {#each visning.utenforGruppene as r (r.sakId)}{@render raden(r)}{/each}
  </ul>
{/if}
<section class="hele" aria-labelledby="hele-prosjektet">
  <h3 id="hele-prosjektet">{RAPPORTEN.heleProsjektet}</h3>
  {@render summene(summer)}
</section>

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
  button {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
    width: 100%;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  button :global(svg) {
    flex: none;
    transition: rotate 140ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  button[aria-expanded='true'] :global(svg) {
    rotate: 90deg;
  }
  button:focus-visible,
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
    min-height: 44px;
    color: var(--brand);
    font-weight: 500;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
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
  @media (prefers-reduced-motion: reduce) {
    button :global(svg) {
      transition: none;
    }
  }
</style>
