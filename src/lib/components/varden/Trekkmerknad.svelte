<!--
  Merknaden i sporhodet når sporet er trukket, med brevet trekket står i (#2642). Siden
  for forholdet og sidene for vederlaget og fristen har den samme merknaden. Trekket av
  påberopelsen trekker kravene (GR-U5).
-->
<script lang="ts">
  import { bortfalletISporet, erTrukket } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Brevet } from './lesing';
  import { FORHOLDET, KRAVET_TRUKKET } from './tekster';

  let { u, spor, brev }: { u: Utledning; spor: Spor; brev: Brevet[] } = $props();

  // Brevet kravet eller påberopelsen falt bort ved, ikke trekket av et tidligere krav (OV-U144).
  const tekst = $derived.by(() => {
    if (!erTrukket(u, spor)) return null;
    // Uten et sendt krav er det ingen krav å si er trukket (GR-U25).
    const trekket = bortfalletISporet(u, spor);
    if (!trekket) return null;
    const brevet = brev.find((b) => b.id === trekket.dokument) ?? null;
    if (spor === 'forhold') return FORHOLDET.trukket(brevet);
    // Kravet falt bort med aksepten av avslaget, og påberopelsen er trukket etterpå.
    if (trekket.art === 'aksept') {
      const paaberopelsen = bortfalletISporet(u, 'forhold');
      return FORHOLDET.trukket(brev.find((b) => b.id === paaberopelsen?.dokument) ?? null);
    }
    return trekket.spor === 'forhold' && brevet
      ? KRAVET_TRUKKET.medPaaberopelsen(brevet)
      : KRAVET_TRUKKET.kravet(brevet);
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
