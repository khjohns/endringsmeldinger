<!--
  Det partene har sagt i et dokument lagt til (OV-U150 punkt 2 og 4): hva det er, hva det gjelder,
  hvem som har sagt det, og hva det svarer på. Står i lista over det som ikke er sendt som brev, og
  ved dokumentet i høyre kolonne.
-->
<script lang="ts">
  import type { Dokumentpunkt } from '#kjerne/typer.ts';
  import type { Brevet } from './lesing';
  import { DOKUMENTENE } from './tekster';

  let {
    punkter,
    alle,
  }: {
    punkter: readonly Dokumentpunkt[];
    /** Brevene i saken, for det punktene svarer på. */
    alle: readonly Brevet[];
  } = $props();
</script>

<ul class="punkter">
  {#each punkter as p (p.id)}
    <li>
      <b>{DOKUMENTENE.punktet(p)}</b>
      <span
        ><span aria-hidden="true">·</span>
        {DOKUMENTENE.gjelder(p)}, {DOKUMENTENE.fra(p.avsender)}</span
      >
      {#if p.svarer_paa}
        {@const paa = p.svarer_paa}
        <span class="paa"
          >{DOKUMENTENE.svarerPaa(alle.find((b) => b.id === paa.hendelse) ?? null, paa.dato)}</span
        >
      {/if}
    </li>
  {/each}
</ul>

<style>
  .punkter {
    display: grid;
    gap: var(--spacing-2);
    font-size: 14px;
    color: var(--ink-2);
  }
  b {
    font-weight: 600;
    color: var(--ink);
  }
  .paa {
    display: block;
  }
</style>
