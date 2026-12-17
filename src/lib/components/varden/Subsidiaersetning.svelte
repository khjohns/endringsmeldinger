<!--
  Setningen under svaret som gjør svarene under subsidiære (#3024). Spørsmålene under har ordet
  «Subsidiært» (`Gjelderhvis.svelte`).
-->
<script lang="ts">
  import { SKJEMA } from './tekster';

  let {
    vis,
    gjelder = null,
  }: {
    vis: boolean;
    /** Kravposten eller fristen, når svaret bare gjør svarene om den subsidiære. */
    gjelder?: string | null;
  } = $props();
</script>

{#if vis}
  <p class="subsidiaersetning">{SKJEMA.svareneUnderSubsidiaere(gjelder)}</p>
{/if}

<style>
  .subsidiaersetning {
    margin: 0;
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
