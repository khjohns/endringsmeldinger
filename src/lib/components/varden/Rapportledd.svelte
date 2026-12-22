<!--
  En tekst i rapporten med saker leseren kan gå til (U-5 og U-16 i BF-53): linja under tittelen og
  regnestykket bak et nøkkeltall. En kode fører til raden for saken i rapporten.
-->
<script lang="ts">
  import type { Tekstledd } from './rapportutvalg';

  let { ledd, gaaTil }: { ledd: readonly Tekstledd[]; gaaTil: (sakId: string) => void } = $props();
</script>

{#each ledd as del, i (i)}{#if typeof del === 'string'}{del}{:else if 'fet' in del}<strong
      >{del.fet}</strong
    >{:else}<a
      href="#rad-{del.sakId}"
      onclick={(e) => {
        e.preventDefault();
        gaaTil(del.sakId);
      }}>{del.kode}</a
    >{/if}{/each}

<style>
  strong {
    color: var(--ink);
    font-weight: 600;
  }
  a {
    color: var(--ink-2);
    text-decoration: underline;
    text-underline-offset: 2px;
    white-space: nowrap;
  }
  a:hover {
    color: var(--ink);
  }
  a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
</style>
