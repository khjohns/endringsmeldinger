<!--
  Linja øverst i kravskjemaene for vederlaget og fristen som sier hvor totalentreprenøren varsler
  uten krav (svar 1 A i #2697, U-11 i BF-14, U-13 i BF-20). Kravskjemaet sender kravet, og varselet
  sendes fra blokken «Varsler du kan sende» eller legges til med «Legg til korrespondanse» på
  siden for sporet. Lenken går dit, og utkastet til kravet står.
-->
<script lang="ts">
  import type { Kravspor } from '#kjerne/typer.ts';
  import Knapp from './Knapp.svelte';
  import { VARSLENE } from './tekster';

  let {
    spor,
    kanSende,
    ontil,
  }: {
    spor: Kravspor;
    /** Kjernen tilbyr å sende varselet. Ellers kan det bare legges til (VS-U16, OV-U5). */
    kanSende: boolean;
    ontil: () => void;
  } = $props();
</script>

<p class="veien">
  {kanSende ? VARSLENE.iKravskjemaet.sende(spor) : VARSLENE.iKravskjemaet.registrere(spor)}
  <Knapp variant="lenke" kompakt onclick={ontil}>{VARSLENE.iKravskjemaet.lenke(spor)}</Knapp>
</p>

<style>
  .veien {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--spacing-1) var(--spacing-2);
    margin: 0;
    padding: var(--spacing-3) var(--spacing-6);
    border-bottom: var(--rule);
    font-size: 14px;
    color: var(--ink-2);
  }
  :global(.vederlagskrav) .veien {
    padding-inline: 0;
    border-top: var(--rule-subtle);
    border-bottom: var(--rule-subtle);
  }
</style>
