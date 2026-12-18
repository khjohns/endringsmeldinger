<!--
  Blokken «Varsler du kan sende» under tidslinja på sidene for vederlaget og fristen (U-1, U-2, U-4
  og U-8 i BF-52):
  ett varsel per rad med navnet, punktet i dempet skrift og en kompakt lenke som åpner skjemaet for
  varselet. Radene er varslene kjernen tilbyr (MM-U25, D-4), så byggherren ser ingen blokk (U-5).
  Et varsel som bare kan legges til, står som en linje som viser til «Legg til korrespondanse»
  øverst i brevtråden (svar 1 A i #2697).
-->
<script lang="ts">
  import Knapp from './Knapp.svelte';
  import { HANDLINGENE, VARSLENE } from './tekster';
  import type { Kravvarselhjemmel } from '#kjerne/typer.ts';

  let {
    varsler,
    bygget,
    onvelg,
    bareLeggeTil = false,
  }: {
    /** Nøklene kjernen tilbyr, som `sende_varsel:34.3.3`, med bestemmelsen. */
    varsler: { noekkel: string; hjemmel: Kravvarselhjemmel }[];
    /** Nøklene kalleren kan åpne et skjema for. */
    bygget: readonly string[];
    onvelg: (noekkel: string) => void;
    /** Kjernen tilbyr å legge til et varsel som ikke kan sendes. */
    bareLeggeTil?: boolean;
  } = $props();
  const uid = $props.id();
  let ikkeBygget = $state<string | null>(null);
</script>

{#if varsler.length || bareLeggeTil}
  <section class="kort" aria-labelledby={`${uid}-tittel`}>
    <h2 id={`${uid}-tittel`}>{VARSLENE.blokk}</h2>
    {#if varsler.length}
      <ul>
        {#each varsler as v (v.noekkel)}
          {@const navn = VARSLENE.navn(v.hjemmel)}
          <li data-handling={v.noekkel}>
            <span class="navn">{navn} <span class="punkt">{VARSLENE.punkt(v.hjemmel)}</span></span>
            <Knapp
              variant="lenke"
              kompakt
              dempet
              aria-label={VARSLENE.sendNavn(navn)}
              onclick={() =>
                bygget.includes(v.noekkel) ? onvelg(v.noekkel) : (ikkeBygget = v.noekkel)}
              >{VARSLENE.send}</Knapp
            >
          </li>
        {/each}
      </ul>
    {/if}
    {#if bareLeggeTil}<p class="leggtil">{VARSLENE.bareLeggeTil}</p>{/if}
    {#if varsler.some((v) => !bygget.includes(v.noekkel))}
      <!-- Den levende regionen står fra start, så teksten leses opp når den kommer (#1636). -->
      <p class="dempet" role="status">{ikkeBygget ? HANDLINGENE.ikkeBygget : ''}</p>
    {/if}
  </section>
{/if}

<style>
  .leggtil {
    padding: 0 var(--spacing-5) var(--spacing-4);
    font-size: 14px;
    color: var(--ink-2);
  }
  .kort {
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
  }
  h2 {
    padding: var(--spacing-4) var(--spacing-5) var(--spacing-2);
    font-size: 16px;
    font-weight: 600;
  }
  ul {
    padding: 0 var(--spacing-5) var(--spacing-2);
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: baseline;
    gap: var(--spacing-1) var(--spacing-4);
    padding: var(--spacing-3) 0;
    border-top: var(--rule-subtle);
  }
  /* Navnet er en rad, ikke en overskrift: bare tittelen på blokken er halvfet (system.md, #2911). */
  .navn {
    font-size: 14px;
    font-weight: 400;
    color: var(--ink);
  }
  /* Dempet skrift er --ink-3, ikke --ink-ghost, som har for lav kontrast for liten tekst (BF-52). */
  .punkt {
    margin-left: var(--spacing-1);
    font-size: 14px;
    font-weight: 400;
    color: var(--ink-3);
    white-space: nowrap;
  }
  .dempet {
    padding: 0 var(--spacing-5) var(--spacing-3);
    color: var(--ink-3);
    font-size: 14px;
  }
  @media (min-width: 1181px) {
    :global(.sporlesing) h2 {
      font-size: 18px;
      font-weight: 700;
    }
  }
</style>
