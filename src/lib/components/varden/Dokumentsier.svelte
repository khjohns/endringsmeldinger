<!--
  Linja der saken ellers sier at noe ikke er besvart: kravet er trukket eller falt bort,
  endringsordren er svaret eller omfatter saken, eller et dokument sier noe annet, og det endrer ikke
  utfallet (OV-U150 punkt 4).
-->
<script lang="ts">
  import { bortfalletISporet, iDokument } from '#lib/kjernesak/kontekst.svelte.ts';
  import { erKravspor, type Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Endringsordrenavn from './Endringsordrenavn.svelte';
  import { endringsordrenFor, type EndringsordrenISaken } from './endringsordresvaret';
  import { DOKUMENTENE, ENDRINGSORDREN, KRAVET_TRUKKET } from './tekster';

  let {
    u,
    spor,
    ikkeBesvart,
    endringsordren = null,
  }: {
    u: Utledning;
    spor: Spor;
    ikkeBesvart: string;
    endringsordren?: EndringsordrenISaken | null;
  } = $props();
  const bortfallet = $derived(erKravspor(spor) ? bortfalletISporet(u, spor) : null);
  const iEndringsordren = $derived(endringsordrenFor(u, spor));
</script>

{#if bortfallet}
  {bortfallet.art === 'trekk' ? KRAVET_TRUKKET.kravet(null) : KRAVET_TRUKKET.faltBort}
{:else if iEndringsordren}
  <Endringsordrenavn eo={endringsordren} />
  {iEndringsordren === 'svaret' ? ENDRINGSORDREN.erSvaret(spor) : ENDRINGSORDREN.omfatterSaken}
{:else}
  {iDokument(u, spor).svar ? DOKUMENTENE.sier.besvart.linje : ikkeBesvart}
{/if}
