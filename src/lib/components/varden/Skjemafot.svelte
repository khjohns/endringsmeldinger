<!--
  Foten i et skjema som blir et brev: knappen til brevkontrollen med «Forkast utkast» ved siden
  av, under en linje etter det siste punktet (#3020, #3065). Sendehindringen står under knappen
  (`Sendeknapp`). `foer` og `etter` er en linje over og under raden.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    knapp,
    foer,
    etter,
    children,
  }: {
    /** Knappen til brevkontrollen, eller ingen når skjemaet ikke kan sendes nå. */
    knapp?: Snippet;
    foer?: Snippet;
    etter?: Snippet;
    /** «Forkast utkast». */
    children: Snippet;
  } = $props();
</script>

<div class="skjemafot">
  {@render foer?.()}
  <div class="rad">
    {#if knapp}<div class="handling">{@render knapp()}</div>{/if}
    {@render children()}
  </div>
  {@render etter?.()}
</div>

<style>
  .skjemafot {
    display: grid;
    gap: var(--spacing-2);
    margin-top: var(--spacing-6);
    padding: var(--spacing-6) 0 var(--spacing-4);
    border-top: var(--rule);
  }
  .rad {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-3) var(--spacing-4);
  }
  .handling {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
  }
</style>
