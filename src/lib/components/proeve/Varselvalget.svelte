<!--
  Varslene en kravpost bygger på (VS-U146 punkt 9), som én linje for hver bestemmelse. Er det ett
  varsel å velge, er det valgt på forhånd, og valget åpnes med «Endre». Prøvekode (#3498).
-->
<script lang="ts">
  import { DETTE_BREVET } from '#kjerne/proeve/kommando.ts';
  import type { Varsel, Vederlagshjemmel } from '#kjerne/proeve/format.ts';
  import type { Saken } from '#kjerne/proeve/leser.ts';
  import Avkrysninger from '#lib/components/varden/Avkrysninger.svelte';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import { dato, VARSELNAVN } from '#lib/components/varden/tekster/index.ts';
  import { brevnummeret } from './sak.svelte';

  let {
    id,
    posten,
    hjemmel,
    saken,
    mulige,
    valgt = $bindable(),
    feil,
  }: {
    id: string;
    posten: string;
    hjemmel: Vederlagshjemmel;
    saken: Saken;
    /** Varslene i saken etter bestemmelsen. */
    mulige: readonly Varsel[];
    valgt: string[];
    feil: string | null;
  } = $props();

  let aapen = $state(false);
  const stedet = (v: Varsel) =>
    `Gitt i brev ${brevnummeret(saken, v.sted.hendelse)} av ${dato(v.sted.dato)}`;
  const linjen = $derived(
    [
      ...mulige.filter((v) => valgt.includes(v.id)).map(stedet),
      ...(valgt.includes(DETTE_BREVET) ? ['Gis i dette brevet'] : []),
    ].join(', og ')
  );
</script>

<div class="varsel">
  <div class="linje">
    <h4>{VARSELNAVN[hjemmel]} <span class="merke">pkt.&nbsp;{hjemmel}</span></h4>
    <p>{linjen || 'Ikke valgt'}</p>
    {#if mulige.length && !aapen}
      <span class="endre">
        <Knapp
          variant="lenke"
          kompakt
          dempet
          aria-label={`Endre ${VARSELNAVN[hjemmel].toLowerCase()} for ${posten}`}
          onclick={() => (aapen = true)}>Endre</Knapp
        >
      </span>
    {/if}
  </div>
  {#if aapen || feil}
    <Avkrysninger
      {id}
      spoersmaal={`Hvilket varsel bygger ${posten} på?`}
      hjelp="Velg begge hvis noe i kravposten er nytt siden varselet."
      stablet
      valg={[
        ...mulige.map((v) => ({ verdi: v.id, tekst: stedet(v) })),
        { verdi: DETTE_BREVET, tekst: 'I dette brevet' },
      ]}
      erValgt={(v) => valgt.includes(v)}
      onendre={(v, ja) => (valgt = ja ? [...valgt, v] : valgt.filter((x) => x !== v))}
      {feil}
    />
  {/if}
</div>

<style>
  .varsel {
    display: grid;
    gap: var(--spacing-3);
    padding: var(--spacing-3) 0;
    border-bottom: var(--rule-subtle);
  }
  .linje {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 2px var(--spacing-3);
  }
  h4 {
    font-size: 14px;
    font-weight: 600;
  }
  .merke {
    margin-left: var(--spacing-1);
    color: var(--ink-3);
    font-weight: 400;
  }
  p {
    grid-column: 1;
    color: var(--ink-2);
    font-size: 14px;
  }
  .endre {
    grid-area: 1 / 2 / span 2;
    align-self: center;
  }
</style>
