<!--
  Vederlaget eller fristen uten varsel eller krav fra totalentreprenøren, i hodet på siden for
  sporet (U-2 i BF-51, OV-U125): betegnelsen, linja om det saken har, og handlingene kalleren gir.
  Sier et dokument at det er varslet eller krevd, står det i stedet (OV-U150 punkt 4). Ingen frist og ingen melding (OV-U126).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { harVarselEllerKrav, iDokument } from '#lib/kjernesak/kontekst.svelte.ts';
  import { BETEGNELSE, DOKUMENTENE, TOMT_SPOR } from './tekster';

  let { u, spor, handlinger }: { u: Utledning; spor: 'vederlag' | 'frist'; handlinger?: Snippet } =
    $props();
  // OV-U150 punkt 4.
  const sier = $derived(harVarselEllerKrav(iDokument(u, spor)) ? DOKUMENTENE.sier.varslet : null);
</script>

<div class="tomt">
  <p class="betegnelse">{sier?.betegnelse ?? BETEGNELSE.ingen_varsel_eller_krav}</p>
  <p class="linje">{sier?.linje ?? TOMT_SPOR.linje(spor)}</p>
  {#if handlinger}<div class="handlinger">{@render handlinger()}</div>{/if}
</div>

<style>
  .tomt {
    display: grid;
    gap: var(--spacing-1);
    margin-top: var(--spacing-3);
  }
  .betegnelse {
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }
  .linje {
    font-size: 14px;
    color: var(--ink-2);
  }
  .handlinger {
    margin-top: var(--spacing-3);
  }
</style>
