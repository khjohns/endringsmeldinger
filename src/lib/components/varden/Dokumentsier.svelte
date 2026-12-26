<!--
  Linja der saken ellers sier at noe ikke er besvart: et dokument sier noe annet, og det endrer ikke
  utfallet (OV-U150 punkt 4).
-->
<script lang="ts">
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { besvartIDokument } from './dokumentlista';
  import { DOKUMENTENE } from './tekster';

  let { u, spor, ikkeBesvart }: { u: Utledning; spor: Spor; ikkeBesvart: string } = $props();
</script>

{besvartIDokument(u, spor) ? DOKUMENTENE.sier.besvart.linje : ikkeBesvart}
