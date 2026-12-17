<!--
  Rammen om panelet i høyre kolonne i et skjema som blir et brev: stegviseren og utkaststempelet
  i hodet, og stiplet kant (system.md, «Utkastet er brevet mens det skrives», og «Krav om
  vederlagsjustering»). Kortet i panelet står uten egen ramme. Under 1181 px står stegviseren og
  stempelet over arket (`Skjemasteg`), så panelet har ikke hodet.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { SMAL, medietreff } from './medie.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Utkaststempel from './Utkaststempel.svelte';

  let {
    element = $bindable(null),
    fast = false,
    stegene,
    merke,
    onkontroll,
    children,
  }: {
    element?: HTMLElement | null;
    /** Panelet følger rullingen. */
    fast?: boolean;
    /** Skjemaet har stegviseren, fordi brevet sendes herfra. */
    stegene: boolean;
    /** Stempelet når brevet ikke sendes herfra (`Utkaststempel`). */
    merke?: string;
    /** Steget «Kontroller og send» i stegviseren gjør det samme som knappen i skjemaet (#3020). */
    onkontroll?: () => void;
    /** Innholdet under hodet. Uten innhold er panelet bare hodet. */
    children?: Snippet;
  } = $props();
  const smal = medietreff(SMAL);
</script>

<div class="feste" class:fast bind:this={element}>
  {#if !smal.treff}
    <div class="panelhode">
      <Utkaststempel tekst={merke} />
      {#if stegene}<Skjemasteg iHodet {onkontroll} />{/if}
    </div>
  {/if}
  {@render children?.()}
</div>

<style>
  /* Over tidslinja, som ruller under: den åpne chevronen er rotert og ville ellers ligget
     øverst og tatt klikkene i panelet. */
  .feste.fast {
    position: sticky;
    top: var(--spacing-4);
    z-index: 1;
  }
  .feste {
    background: var(--surface);
    border: 1px dashed var(--draft);
    padding: clamp(16px, 1.8vw, 28px);
  }
  .feste > :global(.kort) {
    border: 0;
    border-radius: 0;
    overflow-wrap: anywhere;
  }
  .panelhode {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--spacing-2);
    margin-bottom: var(--spacing-4);
  }
  .panelhode:last-child {
    margin-bottom: 0;
  }
</style>
