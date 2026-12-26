<!-- Kortet i stedet for brevet når det ikke kan godkjennes, eller når det alt er behandlet (U-17 og U-20 i BF-56). -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    tittel,
    tekst,
    overskrift = $bindable(null),
    children,
  }: {
    tittel: string;
    tekst: readonly string[];
    /** Får fokus når kortet erstatter brevet. */
    overskrift?: HTMLElement | null;
    children?: Snippet;
  } = $props();
</script>

<section class="stans">
  <h2 tabindex="-1" bind:this={overskrift}>{tittel}</h2>
  {#each tekst as t, i (i)}<p>{t}</p>{/each}
  {#if children}<div class="knapper">{@render children()}</div>{/if}
</section>

<style>
  .stans {
    display: grid;
    justify-items: start;
    gap: var(--spacing-3);
    max-width: 640px;
    margin-inline: auto;
    padding: 30px;
    border: var(--rule);
    border-radius: var(--r-kort);
    background: var(--surface);
    font-size: 15px;
    overflow-wrap: anywhere;
  }
  h2 {
    font-size: 20px;
    font-weight: 700;
    line-height: 1.3;
    letter-spacing: var(--sperring-20);
  }
  h2:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .knapper {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-3);
    margin-top: var(--spacing-2);
  }
  @media (max-width: 600px) {
    .stans {
      padding: var(--spacing-5) var(--spacing-4);
    }
  }
</style>
