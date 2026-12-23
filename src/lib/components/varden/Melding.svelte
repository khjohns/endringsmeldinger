<!--
  En status eller en forklaring på nøytral flate (system.md, «Meldingene har tre former»). En status har ikon og
  overskrift, og en forklaring har ikke ikon. En feil har kant og ikon i --danger. Kalleren eier
  teksten.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { CircleAlert, CircleCheck, Info } from 'lucide-svelte';
  import { delt } from './meldingstekst';

  let {
    art,
    levende = true,
    ikon = false,
    tekst,
    handling,
    underStatus = false,
    element = $bindable(null),
    children,
    ...rest
  }: {
    /** `feil` leses opp straks (role="alert"); de andre er status. */
    art: 'feil' | 'kvittering' | 'info';
    /** `false` når meldingen står i en levende region som finnes fra før, så den ikke leses to ganger. */
    levende?: boolean;
    /** Info-ikonet på en statusmelding. En forklaring har ikke ikon (system.md, #3386). */
    ikon?: boolean;
    /** Teksten med den første setningen som overskrift. Uten den eier `children` hele innholdet. */
    tekst?: string;
    /** Lenken til slutt i `tekst`. */
    handling?: Snippet;
    /** En forklaring rett under en status: teksten begynner på samme sted i begge. */
    underStatus?: boolean;
    element?: HTMLElement | null;
    children?: Snippet;
    [k: string]: unknown;
  } = $props();
  const deler = $derived(tekst === undefined ? null : delt(tekst));
</script>

<div
  class="melding"
  class:under-status={underStatus}
  role={levende ? (art === 'feil' ? 'alert' : 'status') : undefined}
  data-art={art}
  bind:this={element}
  {...rest}
>
  {#if art === 'feil'}
    <CircleAlert size={18} aria-hidden="true" />
  {:else if art === 'kvittering'}
    <CircleCheck size={18} aria-hidden="true" />
  {:else if ikon}
    <Info size={18} aria-hidden="true" />
  {/if}
  <div class="tekst">
    {#if deler}
      <strong>{deler.overskrift}</strong>
      {#if deler.resten || handling}<p>{deler.resten} {@render handling?.()}</p>{/if}
    {/if}
    {@render children?.()}
  </div>
</div>

<style>
  .melding {
    display: flex;
    gap: var(--spacing-3);
    padding: var(--spacing-3) var(--spacing-4);
    border-left: 3px solid var(--ink);
    background: var(--meldingsflate, var(--surface-inset));
    color: var(--ink);
    font-size: 14px;
  }
  .melding[data-art='feil'] {
    border-left-color: var(--danger);
  }
  .melding:focus {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .melding[data-art='feil'] > :global(svg) {
    color: var(--danger);
  }
  .melding > :global(svg) {
    flex: none;
    margin-top: 1px;
  }
  .tekst {
    min-width: 0;
  }
  /* Ikonet er 18 px. */
  .under-status .tekst {
    padding-left: calc(18px + var(--spacing-3));
  }
  .tekst > :global(strong) {
    display: block;
    font-weight: 600;
  }
  .tekst > :global(* + p) {
    margin-top: var(--spacing-1);
  }
  /* En lenke i meldingen skilles fra teksten med understrek, ikke bare med farge (WCAG 1.4.1). */
  .tekst :global(a) {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
