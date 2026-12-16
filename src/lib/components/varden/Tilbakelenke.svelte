<!--
  Lenken tilbake til en annen visning, med `ArrowLeft` foran teksten: «Saker», «Tilbake til saken»
  og «Tilbake til utkastet» (system.md, «Navigasjonsikonene», #2992). Med `href` er den en lenke,
  ellers en knapp.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ArrowLeft } from 'lucide-svelte';

  let {
    href,
    onclick,
    children,
  }: {
    /** Kalleren gir lenken løst. */
    href?: string;
    onclick?: (e: MouseEvent) => void;
    children: Snippet;
  } = $props();
</script>

{#if href}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
  <a class="tilbakelenke" {href} {onclick}
    ><ArrowLeft size={16} aria-hidden="true" />{@render children()}</a
  >
{:else}
  <button class="tilbakelenke" type="button" {onclick}
    ><ArrowLeft size={16} aria-hidden="true" />{@render children()}</button
  >
{/if}

<style>
  .tilbakelenke {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    /* Pila har luft i ikonet, så streken står på aksen med teksten under. */
    margin-left: -3px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink-2);
    font: inherit;
    font-weight: 500;
    text-align: left;
    text-decoration: none;
    cursor: pointer;
  }
  .tilbakelenke :global(svg) {
    flex: none;
  }
  .tilbakelenke:hover {
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .tilbakelenke:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
    border-radius: var(--r-felt);
  }
</style>
