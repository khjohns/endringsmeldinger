<!--
  Et brev der leveringen til Catenda er stanset, i kvitteringen og i tråden (LV-U16, LV-U94, skjerm E
  i prototypen `bf-01-svar.html`). Meldingen har kant i blekk, som et usikkert utfall: brevet er
  sendt, så det er ikke en feil (system.md, «En feil har én form»).
-->
<script lang="ts">
  import type { Part } from '#kjerne/typer.ts';
  import Melding from './Melding.svelte';
  import { LEVERINGEN } from './tekster';

  let {
    avsender = null,
  }: {
    /** Avsenderen når begge parter leser, som i tråden. `null` i kvitteringen, der avsenderen leser. */
    avsender?: Part | null;
  } = $props();
</script>

<Melding art="info" levende={false} data-stanset>
  <p><strong>{LEVERINGEN.stanset}</strong></p>
  <p>{LEVERINGEN.ikkeLevert}{avsender === null ? ` ${LEVERINGEN.ikkeSperret}` : ''}</p>
  <p>{LEVERINGEN.veiledning(avsender)}</p>
</Melding>

<style>
  p + p {
    margin-top: var(--spacing-1);
  }
</style>
