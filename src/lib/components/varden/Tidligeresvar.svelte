<!--
  Det tidligere svaret nederst i kortet «Kravet og svaret» og «Påberopelsen og svaret» (#3107): det byggherrens
  gjeldende svar senker (S-1 i #2014, HF-U29 punkt 8, HF-U33), og enighetene om eldre svar med om
  det gjeldende svaret stemmer med dem (S-2 i #2014, OV-U110). Står ingenting, vises ingenting.
-->
<script lang="ts">
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Melding from './Melding.svelte';
  import type { Brevet, Sideprops } from './lesing';
  import { brevrefStor, TIDLIGERE_SVAR } from './tekster';
  import { linjeneOmEldreSvar, senkningslinjer } from './tidligeresvar';

  let {
    u,
    spor,
    sporvisning,
    svarbrev,
  }: {
    u: Utledning;
    spor: Spor;
    sporvisning: Sideprops['sporvisning'];
    /** Brevet med byggherrens gjeldende svar. */
    svarbrev: Brevet | null;
  } = $props();
  const uid = $props.id();

  const svaret = $derived(svarbrev ? brevrefStor(svarbrev) : null);
  const senkning = $derived(
    sporvisning && svaret ? senkningslinjer(u, spor, sporvisning.senkning, svaret) : []
  );
  const enigheter = $derived(
    sporvisning ? linjeneOmEldreSvar(u, spor, sporvisning.enigheterOmEldreSvar, svaret) : []
  );
</script>

{#if senkning.length || enigheter.length}
  <section class="tidligere" aria-labelledby={`${uid}-tittel`}>
    <h3 id={`${uid}-tittel`}>{TIDLIGERE_SVAR.tittel}</h3>
    <Melding art="info" levende={false}>
      {#each senkning as linje, i (i)}<p>{linje}</p>{/each}
      {#each enigheter as linjer, i (i)}<p>{linjer.join(' ')}</p>{/each}
    </Melding>
  </section>
{/if}

<style>
  .tidligere {
    margin-top: var(--spacing-5);
  }
  h3 {
    margin-bottom: var(--spacing-2);
    font-size: 14px;
    font-weight: 600;
  }
  p + p {
    margin-top: var(--spacing-2);
  }
</style>
