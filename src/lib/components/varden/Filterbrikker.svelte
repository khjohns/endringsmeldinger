<!--
  Filtre som slås av og på, én om gangen, med antallet i brikken (T-4 i BF-53). Trykker leseren på
  filteret som er valgt, vises alt igjen.
-->
<script lang="ts" generics="T extends string">
  let {
    navn,
    valg,
    verdi,
    onvelg,
  }: {
    /** Navnet på gruppen for skjermleseren. */
    navn: string;
    valg: readonly { verdi: T; tekst: string; antall: number }[];
    verdi: T | null;
    onvelg: (verdi: T | null) => void;
  } = $props();
</script>

<div class="brikker" role="group" aria-label={navn}>
  {#each valg as v (v.verdi)}
    <button
      type="button"
      aria-pressed={v.verdi === verdi}
      onclick={() => onvelg(v.verdi === verdi ? null : v.verdi)}
      >{v.tekst} <span class="antall">{v.antall}</span></button
    >
  {/each}
</div>

<style>
  .brikker {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-2);
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 var(--spacing-3);
    border: 1px solid var(--control-border-color);
    border-radius: var(--r-knapp);
    background: var(--surface);
    color: var(--ink-2);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }
  button:hover {
    background: var(--surface-inset);
    color: var(--ink);
  }
  button[aria-pressed='true'] {
    border-color: var(--ink);
    background: var(--surface-selected);
    color: var(--ink);
  }
  button:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .antall {
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 400;
  }
</style>
