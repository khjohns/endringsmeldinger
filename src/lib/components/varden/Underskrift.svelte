<!--
  «Med vennlig hilsen» og navnet brevet har på plassen til underskriften, nederst i et skjema som
  sendes herfra (LV-U90, #2701). Uten navn står ingenting.
-->
<script lang="ts">
  import type { Part } from '#kjerne/typer.ts';
  import { HILSENEN } from './Brev.svelte';

  let { navn, avsender }: { navn: string | null; avsender: Part } = $props();
</script>

{#if navn}
  <div class="underskrift" class:bh={avsender === 'BH'}>
    <p>{HILSENEN}</p>
    <p class="navn">{navn}</p>
  </div>
{/if}

<style>
  .underskrift {
    padding: var(--spacing-5) var(--spacing-6);
    border-top: var(--rule);
    font-family: var(--font-brev);
  }
  .underskrift.bh {
    font-family: var(--font-brev-bh);
  }
  .navn {
    margin-top: var(--spacing-8);
  }
  :global(.formdrakt) .underskrift {
    padding-inline: 0;
    border: 0;
  }
</style>
