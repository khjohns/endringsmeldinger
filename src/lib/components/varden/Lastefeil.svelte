<!-- En side eller liste som ikke kunne hentes: beklagelsen, detaljene og «Prøv igjen» (`system.md`). -->
<script lang="ts">
  import Knapp from './Knapp.svelte';
  import { SAKEN } from './tekster';

  let {
    tittel,
    beklager,
    feil,
    onproevIgjen,
  }: { tittel: string; beklager: string; feil: string; onproevIgjen?: () => void } = $props();
</script>

<div role="alert">
  <h2>{tittel}</h2>
  <p>{beklager}</p>
  <p class="detaljer">{SAKEN.lastefeilDetaljer(feil)}</p>
  {#if onproevIgjen}<Knapp onclick={onproevIgjen}>{SAKEN.proevIgjen}</Knapp>{/if}
</div>

<style>
  div {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--spacing-2);
    padding: 40px 16px;
    color: var(--ink-3);
    text-align: center;
  }
  h2 {
    color: var(--ink);
    font-size: 20px;
    font-weight: 700;
  }
  .detaljer {
    font-size: 12px;
  }
</style>
