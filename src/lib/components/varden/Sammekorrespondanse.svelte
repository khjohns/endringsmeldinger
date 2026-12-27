<!--
  Valget av dokumentet motparten har lagt til, som er samme korrespondanse som dokumentet som legges
  til (OV-U131). Står bare når motparten har lagt til et dokument der en av de samme avsenderne har
  sagt noe, og er valgfritt.
-->
<script lang="ts">
  import type { Part } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Valg from './Valg.svelte';
  import { brevene } from './lesing';
  import { motpartensKorrespondanse, type Korrespondansevalg } from './korrespondansen';
  import { LEGG_TIL, type Korrespondansehva } from './tekster';

  let {
    navn,
    u,
    part,
    avsendere,
    hva = 'korrespondanse',
    valg = $bindable(),
  }: {
    navn: string;
    u: Utledning;
    /** Parten som legger korrespondansen til. */
    part: Part | null;
    /** Partene som har sagt noe i dokumentet (`avsenderne`). */
    avsendere: readonly Part[];
    /** Det korrespondansen er etter kontrakten, som bestemmer ordene (OV-U80). */
    hva?: Korrespondansehva;
    valg: Korrespondansevalg;
  } = $props();

  const motpart = $derived<Part>(part === 'TE' ? 'BH' : 'TE');
  const motpartens = $derived(motpartensKorrespondanse(brevene(u), part, avsendere));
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
