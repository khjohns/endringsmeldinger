<!--
  Tekst i brevblanketten der beløp, dager, postnumre, bestemmelser og koder ikke deles ved
  linjeskift (#3165). `hel` holder hele teksten samlet. `deles` lar de lange faste ordene deles med bindestrek i smale kolonner.
-->
<script lang="ts">
  import { delbar, holdtSammen } from './blanketten';

  let {
    tekst,
    deles = false,
    hel = false,
  }: { tekst: string; deles?: boolean; hel?: boolean } = $props();
</script>

{#each hel ? ['', tekst] : holdtSammen(tekst) as d, i (i)}{#if i % 2}<span class="samlet">{d}</span
    >{:else}{deles ? delbar(d) : d}{/if}{/each}

<style>
  .samlet {
    white-space: nowrap;
  }
  /* Ved 320 px (WCAG 1.4.10) kan teksten deles, så ingenting går ut av boksen. */
  @container (max-width: 260px) {
    .samlet {
      white-space: normal;
    }
  }
</style>
