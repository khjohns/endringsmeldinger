<!--
  Tidslinja «Varsler og datoer» under tråden på sidene for sporene (BF-52): varslene som er gitt,
  datoene partene har oppgitt og akseptfristene, uten brevene. På siden for forholdet gjelder den
  hele saken (U-9). Den står når sporet har et varsel, en dato eller en frist (U-6).
-->
<script lang="ts">
  import type { Regelsett } from '#kjerne/regler/regelsett.ts';
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Tidslinje from './Tidslinje.svelte';
  import type { Brevet } from './lesing';
  import { VARSLENE } from './tekster';
  import {
    akseptfristene,
    datoeneITidslinja,
    innsigelseslinjene,
    varsellinjeneIFristen,
    varsellinjeneISaken,
    varsellinjeneIVederlaget,
  } from './varsellinjene';

  let {
    u,
    alle,
    spor,
    regler,
    onles,
  }: {
    u: Utledning;
    alle: readonly Brevet[];
    /** Sporet siden gjelder. Forholdet gir tidslinja for hele saken. */
    spor: Spor;
    regler?: Regelsett;
    onles?: (id: string, beholdFokus?: boolean) => void;
  } = $props();

  const varsler = $derived(
    spor === 'forhold'
      ? varsellinjeneISaken(u, alle, regler)
      : spor === 'frist'
        ? varsellinjeneIFristen(u, alle)
        : varsellinjeneIVederlaget(u, alle)
  );
  const innsigelser = $derived(spor === 'frist' ? [] : innsigelseslinjene(u, alle));
  const datoer = $derived(
    datoeneITidslinja(u, spor === 'forhold' ? ['forhold', 'vederlag', 'frist'] : [spor])
  );
  const frister = $derived(
    akseptfristene(u, spor === 'forhold' ? ['vederlag', 'frist'] : [spor], alle)
  );
</script>

{#if varsler.length || innsigelser.length || datoer.length || frister.length}
  <Tidslinje
    aapen={false}
    fasteFrister
    tittel={VARSLENE.tittel}
    brev={[]}
    {datoer}
    {frister}
    {varsler}
    {innsigelser}
    {onles}
  />
{/if}
