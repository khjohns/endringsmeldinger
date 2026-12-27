<!--
  Linja der saken ellers sier at noe ikke er besvart: kravet er trukket eller falt bort, eller et
  dokument sier noe annet, og det endrer ikke utfallet (OV-U150 punkt 4).
-->
<script lang="ts">
  import { bortfalletISporet } from '#lib/kjernesak/kontekst.svelte.ts';
  import { erKravspor, type Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { besvartIDokument } from './dokumentlista';
  import { DOKUMENTENE, KRAVET_TRUKKET } from './tekster';

  let { u, spor, ikkeBesvart }: { u: Utledning; spor: Spor; ikkeBesvart: string } = $props();
  const bortfallet = $derived(erKravspor(spor) ? bortfalletISporet(u, spor) : null);
  const linja = $derived(
    bortfallet
      ? bortfallet.art === 'trekk'
        ? KRAVET_TRUKKET.kravet(null)
        : KRAVET_TRUKKET.faltBort
      : besvartIDokument(u, spor)
        ? DOKUMENTENE.sier.besvart.linje
        : ikkeBesvart
  );
</script>

{linja}
