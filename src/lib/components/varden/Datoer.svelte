<!--
  Boksen med datoen ved spørsmålet om varselet i svarskjemaene, som en setning. Byggherren vurderer
  selv om varselet kom i tide.
-->
<script lang="ts">
  let { tekst }: { tekst: string } = $props();
</script>

<div class="datoer"><p>{tekst}</p></div>

<style>
  .datoer {
    padding: var(--spacing-3) var(--spacing-4);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
    font-size: 14px;
  }
</style>
