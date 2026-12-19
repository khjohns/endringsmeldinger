<!--
  Oppgjørsformen med feltet den tar, i en post om vederlaget: fast sum med beløpet, enhetsprisene
  med valget av kontraktens eller justerte (punkt 34.3.2) og regningsarbeid med overslaget. Felles
  for totalentreprenørens kravpost og den særskilte posten (OV-U106) og byggherrens post i
  endringsordren (EO-U43, #3000), så postene ser like ut i begge skjemaene. Feltene som bare ett
  skjema har, som PNS, kommer i `children`, i samme rutenett som beløpet.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Oppgjoersform } from '#kjerne/typer.ts';
  import Knapperad from './Knapperad.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import { KRAVSKJEMA } from './tekster';

  type Felt = 'form' | 'justert' | 'beloep' | 'anslag' | 'overslag';

  let {
    valg = $bindable(),
    id,
    feil,
    justering = false,
    tekster,
    oninput,
    children,
  }: {
    valg: {
      form: Oppgjoersform | null;
      beloep: string;
      anslag?: string;
      overslag: string;
      justert?: boolean | null;
    };
    /** ID-en til feltet, som oppsummeringen over feilene lenker til. */
    id: (felt: Felt) => string;
    feil: (felt: Felt) => string | null;
    /** Valget av kontraktens eller justerte enhetspriser (punkt 34.3.2). */
    justering?: boolean;
    /** Etiketten og hjelpeteksten per felt. Uten `anslag` har enhetsprisene ikke noe beløp. */
    tekster: {
      beloep: string;
      beloepHjelp: string;
      anslag?: string;
      anslagHjelp?: string;
      overslag: string;
      overslagHjelp: string;
    };
    oninput?: () => void;
    children?: Snippet;
  } = $props();
</script>

{#snippet beloepsfelt(
  felt: 'beloep' | 'anslag' | 'overslag',
  etikett: string,
  hjelp: string,
  paakrevd: boolean
)}
  <Linjefelt
    id={id(felt)}
    {etikett}
    {hjelp}
    enhet="kr"
    bredde="tall"
    inputmode="decimal"
    bind:verdi={() => valg[felt] ?? '', (t) => (valg[felt] = t)}
    feil={feil(felt)}
    {paakrevd}
    valgfri={!paakrevd}
    {oninput}
  />
{/snippet}

<Knapperad
  navn={id('form')}
  spoersmaal={KRAVSKJEMA.form}
  valg={KRAVSKJEMA.former}
  bind:verdi={
    () => valg.form,
    (v) => {
      valg.form = v;
      oninput?.();
    }
  }
  feil={feil('form')}
/>
<div class="belop-og-pns">
  {#if valg.form === 'tilbud'}
    {@render beloepsfelt('beloep', tekster.beloep, tekster.beloepHjelp, true)}
  {:else if valg.form === 'enhetspriser'}
    {#if justering}
      <Knapperad
        navn={id('justert')}
        spoersmaal={KRAVSKJEMA.justert}
        hjemmel={['34.3.2']}
        valg={KRAVSKJEMA.justeringer}
        bind:verdi={
          () => valg.justert ?? null,
          (v) => {
            valg.justert = v;
            oninput?.();
          }
        }
        feil={feil('justert')}
      />
    {/if}
    {#if tekster.anslag}
      {@render beloepsfelt('anslag', tekster.anslag, tekster.anslagHjelp ?? '', false)}
    {/if}
  {:else if valg.form === 'regningsarbeid'}
    {@render beloepsfelt('overslag', tekster.overslag, tekster.overslagHjelp, false)}
  {/if}
  {@render children?.()}
</div>

<style>
  .belop-og-pns {
    display: grid;
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
    gap: var(--spacing-4);
  }
  .belop-og-pns :global(.felt) {
    min-width: 0;
  }
  .belop-og-pns :global(.felt > .dempet) {
    order: 1;
  }
  .belop-og-pns :global(.inndata) {
    width: 100%;
  }
  .belop-og-pns :global(fieldset) {
    grid-column: 1/-1;
  }
  @media (max-width: 700px) {
    .belop-og-pns {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
