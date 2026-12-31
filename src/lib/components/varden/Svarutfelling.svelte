<!--
  De tidligere svarene om et varsel på siden for saken, bak «2 tidligere svar» (VS-U178). Begge
  parter leser dem slik de står i brevene.
-->
<script lang="ts">
  import type { SvarISkjemaet } from './innsigelser';
  import Svarliste from './Svarliste.svelte';
  import { SVARHISTORIKK } from './tekster';
  import Utfelling from './Utfelling.svelte';

  let {
    svar,
    vedStandpunktet = false,
  }: {
    /** Svar etter samme bestemmelse. */
    svar: readonly SvarISkjemaet[];
    /** Standpunktet over sier hvilken bestemmelse det gjelder. */
    vedStandpunktet?: boolean;
  } = $props();
  const uid = $props.id();
</script>

{#if svar.length}
  {@const etter = SVARHISTORIKK.etter(svar[0]!.standpunkt.hjemmel)}
  <Utfelling
    id={`${uid}-svarene`}
    tekst={`${SVARHISTORIKK.antall(svar.length)}${vedStandpunktet ? '' : etter}`}
    skjultTillegg={vedStandpunktet ? etter : undefined}
  >
    <Svarliste {svar} />
  </Utfelling>
{/if}
