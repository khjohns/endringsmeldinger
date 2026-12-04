<!--
  Det tidligere svaret i kortet «Kravet og svaret», under byggherrens standpunkt, og som eget kort
  på siden for forholdet, som ikke har det kortet (`kort`): det byggherrens
  gjeldende svar senker (S-1 i #2014, HF-U29 punkt 8, HF-U33), og enighetene om eldre svar med om
  det gjeldende svaret stemmer med dem (S-2 i #2014, OV-U110). Står ingenting, vises ingenting.
-->
<script lang="ts">
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/utled.ts';
  import Kravkort from './Kravkort.svelte';
  import Melding from './Melding.svelte';
  import type { Brevet, Sideprops } from './lesing';
  import { brevrefStor, TIDLIGERE_SVAR } from './tekster';
  import { enighetslinjer, senkningslinjer } from './tidligeresvar';

  let {
    u,
    spor,
    sporvisning,
    svarbrev,
    kort = false,
  }: {
    u: Utledning;
    spor: Spor;
    sporvisning: Sideprops['sporvisning'];
    /** Brevet med byggherrens gjeldende svar. */
    svarbrev: Brevet | null;
    kort?: boolean;
  } = $props();
  const uid = $props.id();

  const svaret = $derived(svarbrev ? brevrefStor(svarbrev) : null);
  const senkning = $derived(
    sporvisning && svaret ? senkningslinjer(u, spor, sporvisning.senkning, svaret) : []
  );
  const enigheter = $derived(
    sporvisning ? enighetslinjer(u, spor, sporvisning.enigheterOmEldreSvar, svaret) : []
  );
</script>

{#snippet merknaden()}
  <Melding art="info" levende={false}>
    {#if senkning.length}<p>{senkning.join(' ')}</p>{/if}
    {#each enigheter as linjer, i (i)}<p>{linjer.join(' ')}</p>{/each}
  </Melding>
{/snippet}

{#if (senkning.length || enigheter.length) && kort}
  <Kravkort tittel={TIDLIGERE_SVAR.tittel}>{@render merknaden()}</Kravkort>
{:else if senkning.length || enigheter.length}
  <section class="tidligere" aria-labelledby={`${uid}-tittel`}>
    <h3 id={`${uid}-tittel`}>{TIDLIGERE_SVAR.tittel}</h3>
    {@render merknaden()}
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
