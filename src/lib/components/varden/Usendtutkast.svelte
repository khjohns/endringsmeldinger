<!--
  Et utkast som ikke kan sendes lenger: grunnen, det parten har skrevet, så teksten kan kopieres, og
  «Forkast utkast» (svaret 24.12 i #3344, #2104).
-->
<script lang="ts">
  import Forkastutkast from './Forkastutkast.svelte';
  import Melding from './Melding.svelte';
  import { USENDT } from './tekster';
  import type { Usendttekst } from './usendt';

  let {
    tittel,
    forklaring,
    tekstene,
    element = $bindable(null),
    onforkast,
  }: {
    tittel: string;
    forklaring: string;
    tekstene: readonly Usendttekst[];
    /** Får fokus når skjemaet forsvinner under parten. */
    element?: HTMLElement | null;
    /** Uten den kan ikke utkastet forkastes her. */
    onforkast?: () => void;
  } = $props();
  const uid = $props.id();
</script>

<section
  class="usendt"
  tabindex="-1"
  aria-labelledby={`${uid}-tittel`}
  aria-describedby={`${uid}-forklaring`}
  bind:this={element}
>
  <h2 id={`${uid}-tittel`}>{tittel}</h2>
  <Melding art="info" levende={false} id={`${uid}-forklaring`}>{forklaring}</Melding>
  {#if tekstene.length}
    <div class="ark">
      <h3>{USENDT.teksten}</h3>
      <dl>
        {#each tekstene as t, i (i)}
          <div>
            <dt>{t.navn}</dt>
            <dd>{t.tekst}</dd>
          </div>
        {/each}
      </dl>
    </div>
  {/if}
  {#if onforkast}
    <div><Forkastutkast tekst={USENDT.forkast} {onforkast} /></div>
  {/if}
</section>

<style>
  .usendt {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
    /* Bredden på midtpanelet (system.md, «Meldinger over arbeidet», #3313). */
    max-width: var(--midtpanel, 100%);
  }
  .usendt:focus {
    outline: none;
  }
  h2 {
    font-size: 24px;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: var(--sperring-24);
    text-wrap: balance;
  }
  .ark {
    padding: var(--spacing-5) var(--spacing-6);
    border: 1px dashed var(--draft-border);
    border-radius: var(--r-felt);
    background: var(--surface);
  }
  h3 {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.35;
  }
  dl {
    display: grid;
    gap: var(--spacing-4);
    margin-top: var(--spacing-4);
  }
  dt {
    color: var(--ink-3);
    font-size: 14px;
    line-height: 1.4;
  }
  dd {
    margin-top: var(--spacing-1);
    font-size: 16px;
    line-height: 1.5;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
</style>
