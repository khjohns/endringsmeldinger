<!--
  Stegviseren for skjemaet og brevkontrollen (#2190). I skrivesteget kan steget «Kontroller og send»
  velges, og det gjør det samme som knappen nederst i skjemaet (#3020).
-->
<script lang="ts">
  import { BREVSTEG } from './tekster';

  let {
    kontroll = false,
    element = $bindable(null),
    onkontroll,
  }: {
    kontroll?: boolean;
    element?: HTMLOListElement | null;
    /** Til brevkontrollen, som knappen nederst i skjemaet. */
    onkontroll?: () => void;
  } = $props();
</script>

<ol aria-label={BREVSTEG.stegene} tabindex="-1" bind:this={element}>
  <li aria-current={kontroll ? undefined : 'step'}>
    <span aria-hidden="true">1</span>{BREVSTEG.skriv}
  </li>
  <li aria-current={kontroll ? 'step' : undefined}>
    {#if onkontroll && !kontroll}
      <button type="button" onclick={onkontroll}
        ><span aria-hidden="true">2</span>{BREVSTEG.kontroller}</button
      >
    {:else}
      <span aria-hidden="true">2</span>{BREVSTEG.kontroller}
    {/if}
  </li>
</ol>

<style>
  ol {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-2) var(--spacing-5);
    padding: var(--spacing-3) var(--spacing-5);
    color: var(--ink-3);
    font-size: 14px;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--spacing-1);
  }
  span {
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    border: var(--rule-strong);
    border-radius: 100%;
    font-size: 12px;
  }
  button {
    display: flex;
    align-items: center;
    gap: var(--spacing-1);
    min-height: 24px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }
  button:hover {
    color: var(--ink);
  }
  button:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  [aria-current='step'] {
    color: var(--ink);
    font-weight: 600;
  }
  [aria-current='step'] span {
    background: var(--ink);
    color: var(--surface);
    border-color: var(--ink);
  }
</style>
