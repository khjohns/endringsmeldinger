<!--
  Sakene i rapporten som én tabell fra 800 px (U-3, U-5, U-6 og U-12 i BF-53): hvert forhold er en
  gruppe som kan åpnes, med delsummen i kolonnen den summerer, og sumraden har tallene for hele
  prosjektet.
-->
<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import type { Rapportgruppe, Rapportsummer } from '#kjerne/utledning/rapport.ts';
  import { GRUPPENES_NAVN } from '#lib/kontroll/rapport.ts';
  import Rapportcelle from './Rapportcelle.svelte';
  import Rapportsak from './Rapportsak.svelte';
  import {
    antalletSaker,
    delsum,
    gjelderVederlaget,
    KOLONNENE,
    type Kolonne,
    type Kolonnevalg,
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
    navnetAv,
  }: {
    visning: Rapportvisning;
    /** Summene for hele prosjektet. */
    summer: Rapportsummer;
    valg: Kolonnevalg;
    aapne: ReadonlySet<Rapportgruppe>;
    veksle: (gruppe: Rapportgruppe) => void;
    sakslenke: (sakId: string) => string;
    gaaTil: (sakId: string) => void;
    /** ID-en til overskriften tabellen har navnet fra. */
    navnetAv: string;
  } = $props();

  const kolonner = $derived(KOLONNENE[valg]);
  const vederlaget = $derived(kolonner.filter(gjelderVederlaget));
  const todelt = $derived(kolonner.includes('iBrevet'));
  const fristen = $derived(kolonner.length - vederlaget.length);

  const HODENE: Record<Kolonne, string> = {
    krevdVederlag: RAPPORTEN.krevd,
    svarVederlag: RAPPORTEN.svar,
    enighetVederlag: RAPPORTEN.enighet,
    iBrevet: RAPPORTEN.iBrevet,
    telles: RAPPORTEN.telles,
    krevdFrist: RAPPORTEN.krevd,
    svarFrist: RAPPORTEN.svar,
    enighetFrist: RAPPORTEN.enighet,
    fristIEo: RAPPORTEN.iEndringsordre,
  };
  const hodet = (k: Kolonne) => (k === 'telles' && !todelt ? RAPPORTEN.iEndringsordre : HODENE[k]);
  const foerst = (k: Kolonne) => k === 'krevdVederlag' || k === 'krevdFrist';
</script>

{#snippet sum(s: Rapportsummer)}
  {#each kolonner as k (k)}
    {@const d = delsum(s, k)}
    <td class:foerst={foerst(k)}
      >{#if d}<Rapportcelle verdier={[d]} />{/if}</td
    >
  {/each}
{/snippet}

{#snippet raden(r: Rapportrad)}
  <tr class="sak" class:barn={r.under}>
    <th scope="row"><Rapportsak rad={r} {sakslenke} {gaaTil} /></th>
    {#each kolonner as k (k)}
      <td class:foerst={foerst(k)}><Rapportcelle verdier={visning.celle(r, k, valg)} /></td>
    {/each}
  </tr>
{/snippet}

<table class={valg} aria-labelledby={navnetAv}>
  <colgroup>
    <col />
    {#each kolonner as k (k)}<col class={k} />{/each}
  </colgroup>
  <thead>
    <tr class="over">
      <td></td>
      {#if vederlaget.length}
        <th scope="colgroup" class="foerst" colspan={vederlaget.length - (todelt ? 2 : 0)}
          >{RAPPORTEN.vederlag} <small>{RAPPORTEN.krEksMva}</small></th
        >
      {/if}
      {#if todelt}<th scope="colgroup" class="eo" colspan="2">{RAPPORTEN.iEndringsordre}</th>{/if}
      {#if fristen}
        <th scope="colgroup" class="foerst" colspan={fristen}>{RAPPORTEN.fristforlengelse}</th>
      {/if}
    </tr>
    <tr>
      <th scope="col" class="sakshode">{RAPPORTEN.sak}</th>
      {#each kolonner as k (k)}<th scope="col" class:foerst={foerst(k)}>{hodet(k)}</th>{/each}
    </tr>
  </thead>
  {#each visning.grupper as g (g.gruppe)}
    {@const aapen = aapne.has(g.gruppe)}
    <tbody>
      <tr class="gruppe">
        <th scope="row">
          <button
            type="button"
            aria-expanded={aapen}
            aria-controls="gruppe-{g.gruppe}"
            onclick={() => veksle(g.gruppe)}
            ><ChevronRight size={16} aria-hidden="true" />{GRUPPENES_NAVN[g.gruppe]}</button
          >
          <span class="antall">{antalletSaker(g.summer)}</span>
        </th>
        {@render sum(g.summer)}
      </tr>
    </tbody>
    <tbody id="gruppe-{g.gruppe}" hidden={!aapen}>
      {#each g.rader as r (r.sakId)}{@render raden(r)}{/each}
    </tbody>
  {/each}
  {#if visning.utenforGruppene.length}
    <tbody>
      {#each visning.utenforGruppene as r (r.sakId)}{@render raden(r)}{/each}
    </tbody>
  {/if}
  <tbody>
    <tr class="sum">
      <th scope="row">{RAPPORTEN.heleProsjektet}</th>
      {@render sum(summer)}
    </tr>
  </tbody>
</table>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 14px;
  }
  .samlet col:not(:first-child) {
    width: 15%;
  }
  .frist col.krevdFrist {
    width: 15%;
  }
  .frist col.svarFrist {
    width: 20%;
  }
  .frist col:is(.enighetFrist, .fristIEo) {
    width: 14%;
  }
  .vederlag col {
    width: 14%;
  }
  .vederlag col.svarVederlag {
    width: 16%;
  }
  .vederlag col.enighetVederlag {
    width: 12%;
  }
  .vederlag col.telles {
    width: 13%;
  }
  .alle col {
    width: 116px;
  }
  .alle col.krevdVederlag {
    width: 128px;
  }
  .alle col.svarVederlag {
    width: 160px;
  }
  .alle col:is(.iBrevet, .telles, .krevdFrist, .fristIEo) {
    width: 100px;
  }
  .alle col.svarFrist {
    width: 136px;
  }
  table col:first-child {
    width: auto;
  }
  th,
  td {
    padding: 10px 12px;
    font-weight: 400;
    text-align: right;
    vertical-align: top;
    overflow-wrap: break-word;
  }
  tr > :first-child {
    text-align: left;
  }
  .foerst {
    border-left: var(--rule-subtle);
  }
  thead th {
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 600;
    vertical-align: bottom;
  }
  thead tr:last-child {
    border-bottom: var(--rule);
  }
  .over th {
    padding-bottom: 0;
    color: var(--ink);
    font-size: 14px;
    text-align: left;
  }
  .over th.eo {
    color: var(--ink-3);
    font-size: 12px;
    text-align: right;
  }
  small {
    margin-left: var(--spacing-1);
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 400;
  }
  .gruppe {
    border-top: var(--rule);
    border-bottom: var(--rule-subtle);
    background: var(--surface-warm);
  }
  .gruppe > *,
  .sum > * {
    padding-block: 12px;
  }
  .gruppe td,
  .sum > * {
    font-weight: 600;
  }
  .gruppe button {
    position: relative;
    display: inline-flex;
    align-items: baseline;
    gap: var(--spacing-2);
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }
  /* Treffflaten er større enn teksten (WCAG 2.5.8). */
  .gruppe button::after {
    content: '';
    position: absolute;
    inset: -12px -12px -30px;
  }
  .gruppe button:hover {
    color: var(--brand);
  }
  .gruppe button :global(svg) {
    flex: none;
    align-self: center;
    transition: rotate 140ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  .gruppe button[aria-expanded='true'] :global(svg) {
    rotate: 90deg;
  }
  .gruppe button:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .antall {
    display: block;
    margin: 2px 0 0 24px;
    color: var(--ink-3);
    font-size: 12px;
  }
  .sak {
    border-bottom: var(--rule-subtle);
  }
  .sak:hover {
    background: var(--surface-warm);
  }
  .barn th {
    padding-left: 36px;
  }
  .sum {
    border-top: 2px solid var(--ink);
  }
  @media (max-width: 1259px) {
    th,
    td {
      padding-inline: 8px;
    }
    .vederlag col:is(.krevdVederlag, .iBrevet) {
      width: 15.5%;
    }
    .vederlag col.svarVederlag {
      width: 14.5%;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .gruppe button :global(svg) {
      transition: none;
    }
  }
</style>
