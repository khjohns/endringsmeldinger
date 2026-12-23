<!--
  Merknaden i sporhodet når sporet er trukket, med brevet trekket står i (#2642). Siden
  for forholdet og sidene for vederlaget og fristen har den samme merknaden. Trekket av
  påberopelsen trekker kravene (GR-U5).
-->
<script lang="ts">
  import { erTrukket } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Brevet } from './lesing';
  import { FORHOLDET, KRAVET_TRUKKET } from './tekster';

  let { u, spor, brev }: { u: Utledning; spor: Spor; brev: Brevet[] } = $props();

  const trekket = (s: Spor) => brev.findLast((b) => b.art === 'trekk' && b.spor.includes(s));
  // Kravets eget trekk først. Ellers er kravet trukket med påberopelsen (GR-U5).
  const tekst = $derived.by(() => {
    if (!erTrukket(u, spor)) return null;
    if (spor === 'forhold') return FORHOLDET.trukket(trekket('forhold') ?? null);
    const eget = trekket(spor);
    const medPaaberopelsen = eget ? undefined : trekket('forhold');
    return medPaaberopelsen
      ? KRAVET_TRUKKET.medPaaberopelsen(medPaaberopelsen)
      : KRAVET_TRUKKET.kravet(eget ?? null);
  });
</script>

{#if tekst}<p role="note">{tekst}</p>{/if}

<style>
  p {
    margin-top: var(--spacing-2);
    padding: var(--spacing-2) var(--spacing-3);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
