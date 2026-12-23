<!--
  Et brev der leveringen til Catenda er stanset, i kvitteringen og i tråden (LV-U16, LV-U94, skjerm E
  i prototypen `bf-01-svar.html`). Meldingen er en status i blekk, som et usikkert utfall: brevet er
  sendt, så det er ikke en feil (system.md, «Meldingene har tre former»).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Part } from '#kjerne/typer.ts';
  import Melding from './Melding.svelte';
  import { LEVERINGEN } from './tekster';

  let {
    avsender = null,
    children,
  }: {
    /** Avsenderen når begge parter leser, som i tråden. `null` i kvitteringen, der avsenderen leser. */
    avsender?: Part | null;
    /** Det kvitteringen sier i tillegg, etter veiledningen. */
    children?: Snippet;
  } = $props();
</script>

<Melding art="info" ikon levende={false} data-stanset>
  <strong>{LEVERINGEN.stanset}</strong>
  <p>{LEVERINGEN.ikkeLevert}{avsender === null ? ` ${LEVERINGEN.ikkeSperret}` : ''}</p>
  <p>{LEVERINGEN.veiledning(avsender)}</p>
  {@render children?.()}
</Melding>
