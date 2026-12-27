<!--
  Merknaden i sporhodet når sporet er trukket, eller når avslaget på forholdet eller innsigelsen
  etter punkt 32.2 er godtatt, med brevet det står i (#2642, VS-U146 punkt 12 og 20). Siden for forholdet og sidene for vederlaget og fristen har
  den samme merknaden. Trekket av påberopelsen trekker kravene (GR-U5).
-->
<script lang="ts">
  import {
    avsluttetAvTe,
    bortfalletISporet,
    enighetenOm,
    erTrukket,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { KRAVSPOR, type Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Brevet } from './lesing';
  import { FORHOLDET, KRAVET_TRUKKET } from './tekster';

  let { u, spor, brev }: { u: Utledning; spor: Spor; brev: Brevet[] } = $props();

  const brevet = (id: string | undefined) => brev.find((b) => b.id === id) ?? null;
  function godtattAvslag(): string | null {
    if (spor !== 'forhold') {
      const aksepten = bortfalletISporet(u, spor);
      if (aksepten?.art === 'godtatt_innsigelse')
        return KRAVET_TRUKKET.medInnsigelsen(brevet(aksepten.dokument));
      return aksepten?.art === 'aksept'
        ? KRAVET_TRUKKET.medAvslaget(brevet(aksepten.dokument))
        : null;
    }
    const { forhold } = u.spor;
    if (!avsluttetAvTe(u) || !forhold.sisteSvar) return godtattInnsigelse();
    return FORHOLDET.avslagetGodtatt(brevet(enighetenOm(forhold, forhold.sisteSvar)?.holder));
  }
  function godtattInnsigelse(): string | null {
    const falt = KRAVSPOR.filter((s) => bortfalletISporet(u, s)?.art === 'godtatt_innsigelse');
    const siste = falt.length ? bortfalletISporet(u, falt.at(-1)!) : null;
    return siste && KRAVET_TRUKKET.medInnsigelsen(brevet(siste.dokument), falt);
  }
  // Brevet kravet eller påberopelsen falt bort ved, ikke trekket av et tidligere krav (OV-U144).
  const tekst = $derived.by(() => {
    if (!erTrukket(u, spor)) return godtattAvslag();
    // Uten et sendt krav er det ingen krav å si er trukket (GR-U25).
    const trekket = bortfalletISporet(u, spor);
    if (!trekket) return null;
    const trekkbrevet = brevet(trekket.dokument);
    if (spor === 'forhold') return FORHOLDET.trukket(trekkbrevet);
    // Kravet falt bort med aksepten av svaret på forholdet, og påberopelsen er trukket etterpå.
    if (trekket.art !== 'trekk') {
      const paaberopelsen = bortfalletISporet(u, 'forhold');
      return FORHOLDET.trukket(brevet(paaberopelsen?.dokument));
    }
    return trekket.spor === 'forhold' && trekkbrevet
      ? KRAVET_TRUKKET.medPaaberopelsen(trekkbrevet)
      : KRAVET_TRUKKET.kravet(trekkbrevet);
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
