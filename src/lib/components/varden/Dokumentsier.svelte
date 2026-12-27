<!--
  Linja der saken ellers sier at noe ikke er besvart: et dokument sier noe annet, og det endrer ikke
  utfallet (OV-U150 punkt 4).
-->
<script lang="ts">
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { iDokument } from '#lib/kjernesak/kontekst.svelte.ts';
  import { DOKUMENTENE } from './tekster';

  let { u, spor, ikkeBesvart }: { u: Utledning; spor: Spor; ikkeBesvart: string } = $props();
</script>

{iDokument(u, spor).svar ? DOKUMENTENE.sier.besvart.linje : ikkeBesvart}
