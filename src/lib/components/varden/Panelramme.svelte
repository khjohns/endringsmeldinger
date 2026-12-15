<!--
  Rammen om panelet i høyre kolonne i et skjema som blir et brev: stegviseren og utkaststempelet
  i hodet, og stiplet kant (system.md, «Utkastet er brevet mens det skrives», og «Krav om
  vederlagsjustering»). Kortet i panelet står uten egen ramme. Under 1181 px står stegviseren over
  arket og stempelet ved tittelen, så panelet har ikke hodet.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fokuser } from './mangler';
  import { SMAL, medietreff } from './medie.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Utkaststempel from './Utkaststempel.svelte';

  let {
    element = $bindable(null),
    fast = false,
    stegene,
    merke,
    children,
  }: {
    element?: HTMLElement | null;
    /** Panelet følger rullingen. */
    fast?: boolean;
    /** Skjemaet har stegviseren, fordi brevet sendes herfra. */
    stegene: boolean;
    /** Stempelet når brevet ikke sendes herfra (`Utkaststempel`). */
    merke?: string;
    children: Snippet;
  } = $props();
  const smal = medietreff(SMAL);

  /**
   * Ruller panelet inn og flytter fokus til overskriften i det, når knappen som ruller, forsvinner
   * med linja nederst (#2959, WCAG 2.4.3). Overskriften har `tabindex="-1"`.
   */
  export function vis() {
    element?.scrollIntoView({ block: 'start' });
    return fokuser(() => element?.querySelector<HTMLElement>('h2[tabindex="-1"]'));
  }
</script>

<div class="feste" class:fast bind:this={element}>
  {#if !smal.treff}
    <div class="panelhode">
      <Utkaststempel tekst={merke} />
      {#if stegene}<Skjemasteg iHodet />{/if}
    </div>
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
</style>
