<!--
  Regnestykket bak nøkkeltallet leseren har valgt, som en setning med sakene som lenker (U-5 og U-15 i
  BF-53). Statusområdet står fast, så skjermleseren melder når utvalget endres (WCAG 4.1.3).
-->
<script lang="ts">
  import Knapp from './Knapp.svelte';
  import Rapportledd from './Rapportledd.svelte';
  import type { Tekstledd } from './rapportutvalg';
  import { RAPPORTEN } from './tekster';

  let {
    ledd,
    gaaTil,
    onfjern,
  }: {
    ledd: readonly Tekstledd[] | null;
    gaaTil: (sakId: string) => void;
    onfjern: () => void;
  } = $props();
</script>

<div class="regnestykke" class:aapen={ledd}>
  <p role="status">
    {#if ledd}<Rapportledd {ledd} {gaaTil} />{/if}
  </p>
  {#if ledd}<Knapp variant="lenke" kompakt onclick={onfjern}>{RAPPORTEN.fjernUtvalget}</Knapp>{/if}
</div>

<style>
  .aapen {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-2);
    margin-top: var(--spacing-3);
    padding: var(--spacing-3) var(--spacing-4);
    border-radius: var(--r-kort);
    background: var(--surface-inset);
    color: var(--ink-2);
  }
  p {
    max-width: 110ch;
    text-wrap: pretty;
  }
</style>
