<!--
  Tekst i brevblanketten der beløp, dager, postnumre, bestemmelser og koder ikke deles ved
  linjeskift (#3165). `hel` holder hele teksten samlet. `deles` lar de lange faste ordene deles med bindestrek i smale kolonner.
  En kode som er bredere enn feltet, deles helst etter en bindestrek.
-->
<script lang="ts">
  import { delbar, holdtSammen, kodedelene } from './blanketten';

  let {
    tekst,
    deles = false,
    hel = false,
  }: { tekst: string; deles?: boolean; hel?: boolean } = $props();
</script>

{#snippet samlet(d: string)}{@const koden = kodedelene(d)}{#if koden}<span class="samlet kode"
      >{#each koden as del, i (i)}{#if i}<wbr />{/if}{del}{/each}</span
    >{:else}<span class="samlet">{d}</span>{/if}{/snippet}

{#each hel ? ['', tekst] : holdtSammen(tekst) as d, i (i)}{#if i % 2}{@render samlet(
      d
    )}{:else}{deles ? delbar(d) : d}{/if}{/each}

<style>
  .samlet {
    white-space: nowrap;
  }
  .kode {
    display: inline-block;
    max-width: 100%;
    overflow-wrap: break-word;
    white-space: normal;
  }
  /* Ved 320 px (WCAG 1.4.10) kan teksten deles, så ingenting går ut av boksen. */
  @container (max-width: 260px) {
    .samlet {
      white-space: normal;
    }
  }
</style>
