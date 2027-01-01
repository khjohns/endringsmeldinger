<!--
  Forklaringen i svaret på vederlagskravet om et varsel etter punkt 34.3.3 eller 34.4 som svaret ikke
  gjelder, fordi kravposten har fast sum (VS-U189). Lenken åpner svaret på varselet eller et innlegg om
  det, og utkastet til svaret på kravet står. Byggherren kan sende svaret på kravet uten å ta stilling.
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
  import { INNLEGGET, SKJEMA, VARSEL_UTENFOR_SVARET, VARSELSVARET } from './tekster';

  let {
    u,
    tilbudte,
    flere,
    onhandling,
    oninnlegg,
  }: {
    u: Utledning;
    tilbudte: Kjernesakkontekst['tilbudte'];
    /** Kravet har flere kravposter, så teksten sier hvilken det gjelder. */
    flere: boolean;
    /** Åpner skjemaet for handlingen med nøkkelen. */
    onhandling?: (noekkel: string) => void;
    /** Åpner et innlegg som viser til brevet eller dokumentet. */
    oninnlegg?: (gjelder: string) => void;
  } = $props();

  const T = VARSEL_UTENFOR_SVARET;
  const varslene = $derived(varslerUtenforKravet(u));
  function lenken(v: VarselUtenforKravet): { tekst: string; aapne: () => void } | null {
    const sted = varslene.length > 1 ? brevet(u, v.sted) : null;
    if (v.besvares === 'innlegg')
      return oninnlegg && tilbudte.some((h) => h.type === 'sende_innlegg')
        ? { tekst: T.lenken(INNLEGGET.send, 'om', sted), aapne: () => oninnlegg(v.sted) }
        : null;
    const h = tilbudte.find(
      (x) => (x.type === 'svare' || x.type === 'revidere') && x.gjelder === v.id
    );
    return h && onhandling
      ? {
          tekst: T.lenken(
            VARSELSVARET[h.type === 'svare' ? 'svar' : 'nyttSvar'](v.hjemmel),
            'i',
            sted
          ),
          aapne: () => onhandling(h.noekkel),
        }
      : null;
  }
</script>

{#if varslene.length}
  <div class="utenfor">
    <Melding art="info" levende={false}>
      {#if varslene.length > 1}<strong>{T.flere}</strong>{/if}
      <div class="varslene">
        {#each varslene as v (v.id)}
          {@const lenke = lenken(v)}
          <div>
            <p>
              {T.gjelderIkke(
                v,
                v.poster.map((p) => (flere ? p.betegnelse : SKJEMA.kravposten)),
                brevet(u, v.sted)!
              )}
              {v.innsigelse ? T.fortsattInnsigelse : T.besvares[v.besvares]}
            </p>
            {#if lenke}
              <Knapp variant="lenke" kompakt iFlukt onclick={lenke.aapne}>{lenke.tekst}</Knapp>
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
