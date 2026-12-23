<!--
  Datoene for et varsel eller et krav TE har lagt til som korrespondanse, under brevet i tråden
  (U-1 og U-5 i BF-50): ved brevet med varselet eller kravet datoen som gjelder med brevet den
  kommer fra, og tidligere rettinger, med «Rett datoen» når kjernen tilbyr
  den. Ved brevet med rettingen datoen den retter fra og til, og brevet som rettet den på nytt.
-->
<script lang="ts">
  import Melding from './Melding.svelte';
  import Knapp from './Knapp.svelte';
  import type { Datolinjene } from './lesing';
  import { RETTING, dato } from './tekster';

  let {
    linjene,
    rettbare,
    onrett,
    bareRettet = false,
  }: {
    linjene: Datolinjene;
    /** Varslene og kravene kjernen tilbyr TE å rette datoen for (`rette_datoen:<id>`). */
    rettbare: readonly string[];
    onrett?: (gjelder: string) => void;
    /** Bare datoen som gjelder etter en retting, som i den lukkede raden for korrespondanse lagt til. */
    bareRettet?: boolean;
  } = $props();
</script>

{#each linjene.lagtTil as r (r.gjelder)}
  {@const gjelder = r.datoene.at(-1)!}
  {@const rettet = r.datoene.length > 1}
  {@const kanRette = !!onrett && rettbare.includes(r.gjelder)}
  {#if rettet || kanRette}
    <div class="datolinje">
      {#if rettet}
        <p>
          {RETTING.gjelder(r.det, linjene.flereVarslerEllerKrav)}
          <b>{dato(gjelder.dato)}</b>{RETTING.kilde(gjelder.brev)}{bareRettet
            ? ''
            : RETTING.historikken(r.datoene)}
        </p>
      {/if}
      {#if kanRette}
        <Knapp
          variant="lenke"
          kompakt
          aria-label={RETTING.rettNavn(r.det)}
          onclick={() => onrett?.(r.gjelder)}>{RETTING.rett}</Knapp
        >
      {/if}
    </div>
  {/if}
{/each}
{#if linjene.retting && !bareRettet}
  {@const { rettingene: r, plass } = linjene.retting}
  {@const neste = r.datoene[plass + 1]}
  <p class="datolinje">
    {RETTING.retter(r.det, r.brev, r.datoene[plass - 1]!.dato, r.datoene[plass]!.dato)}
    {#if neste}{RETTING.rettetIgjen(neste.brev)}{/if}
  </p>
{/if}

{#if !bareRettet && linjene.vedSvaret.length}
  <Melding art="info" levende={false}>
    {#each linjene.vedSvaret as d, i (i)}
      <p>{RETTING.vedSvaret(d.det, d.dato, d.brev, d.rettetI)}</p>
    {/each}
  </Melding>
{/if}

<style>
  .datolinje {
    font-size: 14px;
    color: var(--ink-2);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    row-gap: var(--spacing-1);
  }
  .datolinje b {
    font-weight: 600;
    color: var(--ink);
    white-space: nowrap;
  }
  /* Lenkene ved datoen og ved brevet står tett, så treffflatene deles der de møtes (#2591). */
  .datolinje :global(.knapp.kompakt::after) {
    inset: -2px -4px;
  }
</style>
