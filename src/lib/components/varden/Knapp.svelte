<!--
  Knappen i Varden: 6 px radius, minst 44 px høy. En handling parten kan gjøre nå, er alltid
  aktiv; knappen er `aria-disabled` bare mens en sending pågår (MM-U32). Med `href` er den en
  lenke med samme form, for en handling som åpner en annen side.
  `Button` i primitives er 36 px.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    variant = 'sekundaer',
    kompakt = false,
    iFlukt = false,
    dempet = false,
    opptatt = false,
    onclick,
    href,
    children,
    ...rest
  }: {
    /** `fare` bare for å bekrefte en handling som ikke kan gjøres om (system.md). */
    variant?: 'primaer' | 'sekundaer' | 'lenke' | 'fare';
    /** En lenkeknapp på en linje med 24 px høyde, med treffflaten utover linja (WCAG 2.5.8). */
    kompakt?: boolean;
    /** En lenkeknapp uten luft på sidene, i flukt med teksten den står under. */
    iFlukt?: boolean;
    /** En lenkeknapp som står alene på en fast plass og begynner med et verb: uten understrek til
     * pekeren eller fokus kommer (system.md, «Knapper, skjemaer og feilmeldinger»). */
    dempet?: boolean;
    opptatt?: boolean;
    /** Kalleren gir lenken løst. */
    href?: string;
    onclick?: () => void;
    children: Snippet;
    [k: string]: unknown;
  } = $props();
</script>

{#if href}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
  <a
    class="knapp knapp-{variant}"
    class:kompakt
    class:i-flukt={iFlukt}
    class:dempet
    {href}
    {...rest}>{@render children()}</a
  >
{:else}
  <button
    type="button"
    class="knapp knapp-{variant}"
    class:kompakt
    class:i-flukt={iFlukt}
    class:dempet
    aria-disabled={opptatt ? 'true' : undefined}
    aria-busy={opptatt ? 'true' : undefined}
    onclick={() => {
      if (!opptatt) onclick?.();
    }}
    {...rest}
  >
    {@render children()}
  </button>
{/if}

<style>
  .knapp {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--spacing-2);
    min-height: 44px;
    padding: var(--spacing-2) var(--spacing-5);
    border-radius: var(--r-knapp);
    font: inherit;
    font-weight: 500;
    text-decoration: none;
    cursor: pointer;
    transition: background-color 150ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  .knapp-primaer {
    min-height: 48px;
    background: var(--brand);
    color: var(--on-brand);
    border: 1px solid var(--brand);
  }
  .knapp-primaer:hover {
    background: var(--brand-hover);
  }
  .knapp-sekundaer {
    background: var(--surface);
    color: var(--ink);
    border: 1.5px solid var(--ink);
  }
  .knapp-sekundaer:hover {
    background: var(--surface-inset);
  }
  /* Teksten følger primærknappen, som snur med temaet; rødt er lyst i mørk modus. */
  .knapp-fare {
    background: var(--danger);
    color: var(--on-brand);
    border: 1px solid var(--danger);
  }
  .knapp-fare:hover {
    background: color-mix(in srgb, var(--danger) 88%, var(--ink));
  }
  .knapp-fare:active {
    background: color-mix(in srgb, var(--danger) 76%, var(--ink));
  }
  /* Bare teksten i en knapp med flate er midtstilt; lenken står til venstre når den brytes (#2703). */
  .knapp-lenke {
    min-height: 44px;
    padding: 0 var(--spacing-2);
    text-align: left;
    background: none;
    border: 0;
    color: var(--brand);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .knapp-lenke.i-flukt {
    justify-content: flex-start;
    padding-inline: 0;
  }
  .knapp-lenke.kompakt {
    position: relative;
    min-height: 24px;
    padding: 0;
    font-size: 14px;
  }
  .knapp-lenke.kompakt::after {
    content: '';
    position: absolute;
    inset: -10px -4px;
  }
  .knapp-lenke.dempet:not(:hover, :focus-visible) {
    font-weight: 400;
    text-decoration: none;
  }
  .knapp-lenke:hover {
    background: none;
    text-decoration-thickness: 2px;
  }
  .knapp-sekundaer:active {
    background: var(--surface-selected);
  }
  .knapp-primaer:active {
    background: var(--brand-active);
  }
  .knapp[aria-disabled='true'] {
    background: var(--surface-inset);
    color: var(--ink-3);
    border-color: var(--rule-strong-color);
    cursor: not-allowed;
  }
  .knapp:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    .knapp {
      transition: none;
    }
  }
</style>
