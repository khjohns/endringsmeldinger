<!--
  Rammen om panelet i høyre kolonne i et skjema som blir et brev: stegviseren øverst og, i drakten,
  utkaststempelet ved den og stiplet kant (system.md, «Utkastet er brevet mens det skrives», og
  «Krav om vederlagsjustering»). Under 1181 px står stegviseren over arket og stempelet ved
  tittelen, så panelet har ikke hodet. I drakten (`Formdrakt`) har panelet stempelet i hodet og
  stiplet kant, og kortet i det står uten egen ramme.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { iDrakten } from './Formdrakt.svelte';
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
  const paaDrakten = iDrakten();
  const drakt = $derived(paaDrakten());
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

<div class="feste" class:fast class:drakt bind:this={element}>
  {#if !smal.treff}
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
  .feste.fast:not(.drakt)::before {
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
  .feste.drakt > :global(.kort) {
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
