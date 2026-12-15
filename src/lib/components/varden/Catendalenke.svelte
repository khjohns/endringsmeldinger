<!--
  Lenken til saken i Catenda, på raden med «Saker»: i omslaget, i raden for saken der panelet er
  felt inn, og over tittelen på mobil (#2994). Den har samme tyngde og farge som «Saker», og
  navnet «Åpne saken i Catenda» for skjermleseren. Uten kommentarene fra Catenda til #1627 er
  avgjort (U-15 i BF-44).
-->
<script lang="ts">
  import { ExternalLink } from 'lucide-svelte';
  import { FORHOLDET, SAKEN } from './tekster';

  let { href }: { href: string } = $props();
</script>

<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lenken går ut av appen -->
<a
  class="catendalenke"
  {href}
  target="_blank"
  rel="noopener"
  aria-label={`${SAKEN.iCatenda} ${FORHOLDET.nyFane}`}
  >{SAKEN.catenda}<ExternalLink size={16} aria-hidden="true" /></a
>

<style>
  .catendalenke {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    color: var(--ink-2);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.5;
    white-space: nowrap;
    text-decoration: none;
  }
  .catendalenke :global(svg) {
    flex: none;
  }
  .catendalenke:hover {
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .catendalenke:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
    border-radius: var(--r-felt);
  }
</style>
