<!--
  Drakten fra #2910 for et skjema som blir et brev: klassen `formdrakt`, egenskapene for seksjonene
  og den åpne posten, og flaten og foten i posten. Komponentene som følger drakten, leser klassen
  (`:global(.formdrakt)`). Rammen er `display: contents`, så den ikke endrer oppsettet.
-->
<script lang="ts" module>
  import { getContext, setContext, type Snippet } from 'svelte';

  const NOEKKEL = Symbol('formdrakt');

  /** Om komponenten står i drakten. Kalles mens komponenten initialiseres. */
  export function iDrakten(): () => boolean {
    return getContext<(() => boolean) | undefined>(NOEKKEL) ?? (() => false);
  }
</script>

<script lang="ts">
  let { paa = true, children }: { paa?: boolean; children: Snippet } = $props();
  setContext(NOEKKEL, () => paa);
</script>

<div class="arket" class:formdrakt={paa}>{@render children()}</div>

<style>
  .arket {
    display: contents;
  }
  .formdrakt {
    --seksjon-luft: var(--spacing-6) 0;
    --seksjon-tittel: 20px;
    --seksjon-vekt: 700;
    --seksjon-bryt: wrap;
    --seksjon-strek: calc(-1 * var(--spacing-3));
    --seksjon-kant: 0;
    --post-luft: var(--spacing-4);
  }
  @media (min-width: 701px) {
    .formdrakt {
      --post-luft: var(--spacing-6);
    }
  }
  /* Den åpne posten, foten med «Ferdig» og «Legg til» er like i kravskjemaene og svarskjemaene
     (#2949, #2945). Hvert skjema har sin egen markup og sitt eget innhold i posten. */
  .formdrakt :global(.aapen-post) {
    margin-block: var(--spacing-2);
    padding: var(--post-luft);
    border-bottom: 0;
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
  }
  .formdrakt :global(.postfot) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-3);
  }
  .formdrakt :global(.postfot .knapp-primaer) {
    min-height: 44px;
  }
  .formdrakt :global(.leggtil .knapp:not(:hover)) {
    text-decoration: none;
  }
  .formdrakt :global(.leggtil svg) {
    flex: none;
  }
</style>
