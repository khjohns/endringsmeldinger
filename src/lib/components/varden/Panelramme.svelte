<!--
  Rammen om panelet i høyre kolonne i et skjema som blir et brev: stegviseren øverst og, i drakten,
  utkaststempelet ved den og stiplet kant (system.md, «Utkastet er brevet mens det skrives», og
  «Krav om vederlagsjustering»). Under 1181 px står stegviseren over arket og stempelet ved
  tittelen, så panelet har ikke hodet (`hode`).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Utkaststempel from './Utkaststempel.svelte';

  let {
    element = $bindable(null),
    fast,
    drakt,
    hode,
    stegene,
    merke,
    children,
  }: {
    element?: HTMLElement | null;
    /** Panelet følger rullingen. */
    fast: boolean;
    /** Uttrykket fra #2910 (`Formdrakt`): stempelet i hodet og stiplet kant. */
    drakt: boolean;
    /** Stegviseren og stempelet står i panelet, over 1180 px. */
    hode: boolean;
    /** Skjemaet har stegviseren, fordi brevet sendes herfra. */
    stegene: boolean;
    /** Stempelet når brevet ikke sendes herfra (`Utkaststempel`). */
    merke?: string;
    children: Snippet;
  } = $props();
</script>

<div class="feste" class:fast class:drakt bind:this={element}>
  {#if hode}
    {#if drakt}
      <div class="panelhode">
        <Utkaststempel tekst={merke} />
        {#if stegene}<Skjemasteg iHodet />{/if}
      </div>
    {:else if stegene}<Skjemasteg />{/if}
  {/if}
  {@render children()}
</div>

<style>
  /* Over tidslinja, som ruller under: den åpne chevronen er rotert og ville ellers ligget
     øverst og tatt klikkene i panelet. */
  .feste.fast {
    position: sticky;
    top: var(--spacing-4);
    z-index: 1;
  }
  /* Dekker stripa over panelet og mellomrommet under stegene, så tidslinja ikke synes der når
     den ruller under (#2493). Nederst slutter flaten før hjørnene i panelet. */
  .feste.fast::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--spacing-4)) 0 var(--r-kort);
    z-index: -1;
    background: var(--canvas);
  }
  .feste.drakt {
    background: var(--surface);
    border: 1px dashed var(--draft);
    padding: clamp(16px, 1.8vw, 28px);
  }
  .feste.drakt.fast::before {
    background: var(--surface);
    inset: 0;
  }
  .panelhode {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--spacing-2);
    margin-bottom: var(--spacing-4);
  }
</style>
