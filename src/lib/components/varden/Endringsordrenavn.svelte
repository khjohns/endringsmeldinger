<!--
  Endringsordren med nummeret som lenke til den, som «Endringsordre EO-1», og «Endringsordren» så lenge
  nummeret ikke er kjent.
-->
<script lang="ts">
  import type { EndringsordrenISaken } from './endringsordresvaret';
  import { ENDRINGSORDREN } from './tekster';

  let {
    eo,
    tekst = ENDRINGSORDREN.navnet,
    tabindex,
  }: {
    eo: EndringsordrenISaken | null;
    tekst?: { foerNummeret: string; utenNummer: string };
    tabindex?: number;
  } = $props();
</script>

{#if eo}
  <!-- Nummeret brytes ikke fra ordet foran. -->
  <!-- eslint-disable svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
  {tekst.foerNummeret}&nbsp;{#if eo.href}<a href={eo.href} {tabindex}>{eo.kode}</a
    >{:else}{eo.kode}{/if}
{:else}
  {tekst.utenNummer}
{/if}

<style>
  a {
    color: var(--brand);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  a:hover {
    text-decoration-thickness: 2px;
  }
</style>
