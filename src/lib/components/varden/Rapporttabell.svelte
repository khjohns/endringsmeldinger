<!--
  Sakene i rapporten som én tabell fra 800 px (U-3, U-5, U-6 og U-12 i BF-53): hvert forhold er en
  gruppe som kan åpnes, med delsummen i kolonnen den summerer, og sumraden har tallene for hele
  prosjektet.
-->
<script lang="ts">
  import type { Rapportgruppe, Rapportsummer } from '#kjerne/utledning/rapport.ts';
  import Rapportcelle from './Rapportcelle.svelte';
  import Rapportgruppeknapp from './Rapportgruppeknapp.svelte';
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
  }: {
    visning: Rapportvisning;
    /** Summene for hele prosjektet. */
    summer: Rapportsummer;
    valg: Kolonnevalg;
    aapne: ReadonlySet<Rapportgruppe>;
    veksle: (gruppe: Rapportgruppe) => void;
    sakslenke: (sakId: string) => string;
    gaaTil: (sakId: string) => void;
  } = $props();

  const kolonner = $derived(KOLONNENE[valg]);
  const vederlaget = $derived(kolonner.filter(gjelderVederlaget));
  const todelt = $derived(kolonner.includes('iBrevet'));
  /** Kolonnene i en `colgroup` per overskrift, så «Krevd» hører til vederlaget eller fristen. */
  const kolonnegruppene = $derived(
    [
      vederlaget.slice(0, todelt ? -2 : undefined),
      todelt ? vederlaget.slice(-2) : [],
      kolonner.slice(vederlaget.length),
    ].filter((g) => g.length)
  );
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
  const foerst = (k: Kolonne) => kolonnegruppene.some((g) => g[0] === k);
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

<table class={valg} aria-labelledby="sakene">
  <colgroup><col class="sakene" /></colgroup>
  {#each kolonnegruppene as g (g[0])}
    <colgroup>
      {#each g as k (k)}<col class={k} />{/each}
    </colgroup>
  {/each}
  <thead>
    <tr class="over">
      <td></td>
      {#if vederlaget.length}
        <th scope="colgroup" class="foerst" colspan={vederlaget.length - (todelt ? 2 : 0)}
          >{RAPPORTEN.vederlag} <small>{RAPPORTEN.krEksMva}</small></th
        >
      {/if}
      {#if todelt}<th scope="colgroup" class="foerst" colspan="2">{RAPPORTEN.iEndringsordre}</th
        >{/if}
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
          <Rapportgruppeknapp gruppe={g.gruppe} {aapen} {veksle} />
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
  .samlet col:not(.sakene) {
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
  .vederlag col.krevdVederlag {
    width: 15%;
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
    width: 90px;
  }
  .alle col.krevdVederlag {
    width: 136px;
  }
  .alle col.svarVederlag {
    width: 144px;
  }
  .alle col:is(.enighetVederlag, .iBrevet) {
    width: 102px;
  }
  .alle col.telles {
    width: 110px;
  }
  .alle col.svarFrist {
    width: 130px;
  }
  .alle col.fristIEo {
    width: 137px;
  }
  table col.sakene {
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
  .alle :is(th, td) {
    padding-inline: 8px;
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
  /* Treffflaten er større enn teksten (WCAG 2.5.8). */
  .gruppe :global(button::after) {
    content: '';
    position: absolute;
    inset: -12px -12px -30px;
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
</style>
