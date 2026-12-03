<!--
  Valget av korrespondansen motparten har lagt til, som korrespondansen som legges til er samme
  korrespondanse som (OV-U131). Står bare når motparten har lagt til korrespondanse fra samme
  avsender, og er valgfritt. Skjemaet for korrespondanse lagt til og varselet i kravskjemaet har det.
-->
<script lang="ts">
  import type { Part } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/utled.ts';
  import Valg from './Valg.svelte';
  import { brevene } from './lesing';
  import { motpartensKorrespondanse, type Korrespondansevalg } from './korrespondansen';
  import { LEGG_TIL, type Korrespondansehva } from './tekster';

  let {
    navn,
    u,
    part,
    avsender = null,
    hva = 'korrespondanse',
    valg = $bindable(),
  }: {
    navn: string;
    u: Utledning;
    /** Parten som legger korrespondansen til. */
    part: Part | null;
    /** Avsenderen av korrespondansen, eller `null` når det er parten selv (OV-U79). */
    avsender?: Part | null;
    /** Det korrespondansen er etter kontrakten, som bestemmer ordene (OV-U80). */
    hva?: Korrespondansehva;
    valg: Korrespondansevalg;
  } = $props();

  const motpart = $derived<Part>(part === 'TE' ? 'BH' : 'TE');
  const motpartens = $derived(motpartensKorrespondanse(brevene(u), part, avsender));
  // En korrespondanse som ikke lenger kan velges, er ikke valgt.
  $effect(() => {
    const samme = valg.samme;
    if (samme && !motpartens.some((b) => b.id === samme)) valg.samme = undefined;
  });
</script>

{#if motpartens.length}
  <Valg
    {navn}
    spoersmaal={LEGG_TIL.samme(motpart, hva)}
    valg={motpartens.map((b) => ({
      verdi: b.id,
      tekst: b.beskrivelse ?? LEGG_TIL.sammeValg(b),
      forklaring: LEGG_TIL.sammeSendt(b),
    }))}
    bind:verdi={() => valg.samme ?? null, (x: string | null) => (valg.samme = x ?? undefined)}
    hjelp={LEGG_TIL.sammeHjelp(motpart)}
    valgfri
    stablet
    lett
  />
{/if}
