<!--
  Teksten i en label eller et spørsmål over et valgfritt felt, med «Valgfri» til høyre på linja
  (system.md, «Et valgfritt felt har «Valgfri» til høyre», oppdragsgiver 16.11). Får ordet ikke
  plass på linja, står det rett etter det siste ordet i teksten (#3338). Skjermleseren leser
  «<label>, Valgfri».
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { SKJEMA } from './tekster';

  let {
    children,
    iTittel = false,
  }: {
    children: Snippet;
    /** I en tittel som er like bred som teksten, som i `Fold`, står ordet alltid rett etter den. */
    iTittel?: boolean;
  } = $props();
</script>

<!-- prettier-ignore -->
<span class="linje" class:i-tittel={iTittel}><span class="rad">{@render children()}<span class="etter"><span class="visually-hidden">,</span>&#32;<span class="valgfri">{SKJEMA.valgfri}</span></span></span></span>

<style>
  .linje {
    display: block;
    container-type: inline-size;
  }
  /* Så bred som teksten på én linje, og hele linja når teksten brytes. Avstanden fra `rad` til
     kanten av `linje` er da 0, så ordet flyttes bare når alt står på én linje. */
  .rad {
    display: inline-block;
    max-width: 100%;
  }
  .etter {
    white-space: nowrap;
  }
  .valgfri {
    position: relative;
    left: calc(100cqi - 100%);
    margin-left: var(--spacing-2);
    font-size: 14px;
    font-weight: 400;
    color: var(--ink-3);
  }
  .i-tittel {
    container-type: normal;
  }
  .i-tittel .valgfri {
    left: 0;
  }
</style>
