<!--
  Veiledningen ved kravet og svaret i brevtråden (#3417). Den står bare i det åpne brevet: fristen
  for svaret ved det siste kravet til byggherren har svart i et brev eller en endringsordre, og punkt 5 ved byggherrens siste svar,
  for totalentreprenøren. Siden gir brevene og det som er eget for sporet.
-->
<script lang="ts">
  import type { Part } from '#kjerne/typer.ts';
  import Knapp from './Knapp.svelte';
  import Melding from './Melding.svelte';
  import { dagenSendt, registreringene, type Brevet } from './lesing';
  import { VEILEDNINGEN } from './tekster';

  let {
    b,
    aapen,
    part,
    traad,
    erKrav,
    kravTil,
    svarfrist,
    besvartIEndringsordren,
    oninnlegg,
  }: {
    b: Brevet;
    aapen: boolean;
    part?: Part;
    /** Brevene i tråden, i den rekkefølgen de kom inn i saken. */
    traad: readonly Brevet[];
    erKrav: (b: Brevet) => boolean;
    /** Kravene brevet svarer på, tom når svaret ikke viser til noe krav, og `null` når det ikke er et svar. */
    kravTil: (b: Brevet) => readonly Brevet[] | null;
    /** Hva kontrakten krever av byggherrens svar i sporet. */
    svarfrist: string;
    /** Brevet med kravet endringsordren svarer på. */
    besvartIEndringsordren?: string;
    oninnlegg?: (brev: string) => void;
  } = $props();

  // Et eldre brev kan være lagt til etter et nyere.
  const ordnet = $derived(traad.toSorted((x, y) => dagenSendt(x).localeCompare(dagenSendt(y))));
  const sisteKrav = $derived(ordnet.findLast(erKrav));
  const sisteSvar = $derived(ordnet.findLast((x) => kravTil(x) !== null));
  const besvart = $derived(
    !!sisteKrav &&
      (sisteKrav.id === besvartIEndringsordren ||
        ordnet.some((x, i) => {
          const krav = kravTil(x);
          return (
            krav &&
            (krav.length ? krav.some((k) => k.id === sisteKrav.id) : i > ordnet.indexOf(sisteKrav))
          );
        }))
  );
</script>

<!-- VS-U97 E6: Datoen for utsagnet, også når partene oppgir ulike datoer. -->
{#snippet datoene(x: Brevet, hva: 'krav' | 'svar')}
  {#if x.art === 'registrert'}
    {#each registreringene(x) as r (r.id)}
      {#if r.sendt}<p>{VEILEDNINGEN.utsagn(hva, r.sendt, r.lagtTilAv)}</p>{/if}
    {/each}
  {:else}
    <p>{VEILEDNINGEN.utsagn(hva, x.registrert)}</p>
  {/if}
{/snippet}

{#if aapen && b.id === sisteKrav?.id && !besvart}
  <Melding art="info" levende={false}>
    {@render datoene(b, 'krav')}
    <p>{svarfrist}</p>
    {#if b.art === 'registrert' && part === 'BH' && oninnlegg}
      <Knapp variant="lenke" kompakt onclick={() => oninnlegg?.(b.id)}
        >{VEILEDNINGEN.innleggOmKravet}</Knapp
      >
    {/if}
  </Melding>
{/if}
{#if aapen && part === 'TE' && b.id === sisteSvar?.id}
  <Melding art="info" levende={false}>
    {#each kravTil(b) ?? [] as k (k.id)}{@render datoene(k, 'krav')}{/each}
    {@render datoene(b, 'svar')}
    <p>{VEILEDNINGEN.sentSvar}</p>
    {#if oninnlegg}
      <Knapp variant="lenke" kompakt onclick={() => oninnlegg?.(b.id)}
        >{VEILEDNINGEN.innleggOmSvaret}</Knapp
      >
    {/if}
  </Melding>
{/if}
