<!--
  Forklaringen i svaret på vederlagskravet om et varsel etter punkt 34.3.3 eller 34.4 som svaret ikke
  gjelder, fordi kravposten har fast sum (#3710). Lenken åpner svaret på varselet, og utkastet til
  svaret på kravet står. Byggherren kan sende svaret på kravet uten å ta stilling.
-->
<script lang="ts">
  import {
    varslerUtenforKravet,
    type Kjernesakkontekst,
    type VarselUtenforKravet,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Knapp from './Knapp.svelte';
  import Melding from './Melding.svelte';
  import { brevet } from './lesing';
  import { SKJEMA, VARSEL_UTENFOR_SVARET, VARSELSVARET } from './tekster';

  let {
    u,
    tilbudte,
    flere,
    onhandling,
  }: {
    u: Utledning;
    tilbudte: Kjernesakkontekst['tilbudte'];
    /** Kravet har flere kravposter, så teksten sier hvilken det gjelder. */
    flere: boolean;
    /** Åpner skjemaet for handlingen med nøkkelen. */
    onhandling?: (noekkel: string) => void;
  } = $props();

  const varslene = $derived(varslerUtenforKravet(u));
  const handlingen = (v: VarselUtenforKravet) =>
    tilbudte.find((h) =>
      v.besvares === 'innlegg'
        ? h.type === 'sende_innlegg'
        : (h.type === 'svare' || h.type === 'revidere') && h.gjelder === v.id
    );
  const lenketekst = (v: VarselUtenforKravet, type: string) =>
    v.besvares === 'innlegg'
      ? VARSEL_UTENFOR_SVARET.skrivInnlegg
      : type === 'svare'
        ? VARSELSVARET.svar(v.hjemmel)
        : VARSELSVARET.nyttSvar(v.hjemmel);
</script>

{#if varslene.length}
  <div class="utenfor">
    <Melding art="info" levende={false}>
      <div class="varslene">
        {#each varslene as v (v.id)}
          {@const handling = handlingen(v)}
          <div>
            <p>
              {VARSEL_UTENFOR_SVARET.gjelderIkke(
                v.hjemmel,
                v.poster.map((p) => (flere ? p.betegnelse : SKJEMA.kravposten)),
                brevet(u, v.sted)!
              )}
              {VARSEL_UTENFOR_SVARET.besvares[v.besvares]}
            </p>
            {#if handling && onhandling}
              <Knapp variant="lenke" kompakt iFlukt onclick={() => onhandling(handling.noekkel)}
                >{lenketekst(v, handling.type)}</Knapp
              >
            {/if}
          </div>
        {/each}
      </div>
    </Melding>
  </div>
{/if}

<style>
  .utenfor {
    margin-block: var(--spacing-5);
  }
  .varslene {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  p {
    margin: 0;
  }
</style>
