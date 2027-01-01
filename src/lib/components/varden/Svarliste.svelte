<!--
  Byggherrens sendte svar om varslene, med datoen, brevet, standpunktet, kravet det gjaldt og
  begrunnelsen i brevet (VS-U178). `visTil` legger til knappen «Vis til» ved hvert svar.
-->
<script lang="ts">
  import type { SvarISkjemaet } from './innsigelser';
  import Knapp from './Knapp.svelte';
  import { brevref, dato, iUlikeBrev, kl, SVARHISTORIKK } from './tekster';

  let {
    svar,
    naa = [],
    visTil = null,
    merketAv,
  }: {
    svar: readonly SvarISkjemaet[];
    /** Se `Svarhistorikk`. */
    naa?: readonly string[];
    visTil?: ((x: SvarISkjemaet) => void) | null;
    /** ID-en til teksten som gir lista navn. */
    merketAv?: string;
  } = $props();

  const flereVarselbrev = $derived(iUlikeBrev(svar, naa));
  /** Klokkeslettet skiller to brev sendt samme dag. */
  const klokken = (x: SvarISkjemaet) =>
    x.brev.nummer !== null && svar.some((y) => y.dato === x.dato && y.dokument !== x.dokument)
      ? `, ${kl(x.brev.registrert)}`
      : '';
</script>

<ol role="list" aria-labelledby={merketAv}>
  {#each svar as x (x.standpunkt.id)}
    {@const merknad = SVARHISTORIKK.merknad(x, flereVarselbrev)}
    {@const begrunnelse = SVARHISTORIKK.begrunnelse(x)}
    <li>
      <p class="naar">
        {dato(x.dato)} <span class="dempet">{brevref(x.brev)}{klokken(x)}</span>
      </p>
      <div class="svaret">
        <p><strong>{SVARHISTORIKK.standpunkt(x)}</strong></p>
        <p class="dempet">{SVARHISTORIKK.gjaldt(x)}</p>
        {#if merknad}<p class="dempet">{merknad}</p>{/if}
        {#if begrunnelse}<p class="begrunnelse">{begrunnelse}</p>{/if}
      </div>
      {#if visTil}
        <div class="handling">
          <Knapp variant="lenke" kompakt iFlukt onclick={() => visTil(x)}
            >{SVARHISTORIKK.visTil}<span class="visually-hidden"
              >{SVARHISTORIKK.visTilNavnet(x)}</span
            ></Knapp
          >
        </div>
      {/if}
    </li>
  {/each}
</ol>

<style>
  ol {
    display: grid;
    gap: var(--spacing-4);
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
    container-type: inline-size;
  }
  /* Kolonnen for «Vis til» står fra start, så teksten ikke flytter seg når knappen kommer. */
  li {
    display: grid;
    grid-template-columns: 8.5em minmax(0, 1fr) 3.5rem;
    gap: 0 var(--spacing-4);
  }
  .naar .dempet {
    display: block;
  }
  .svaret {
    overflow-wrap: anywhere;
  }
  strong {
    font-weight: 600;
    color: var(--ink);
  }
  .dempet {
    color: var(--ink-3);
  }
  .begrunnelse {
    margin-top: var(--spacing-1);
    white-space: pre-line;
  }
  .handling {
    justify-self: end;
  }
  @container (max-width: 460px) {
    li {
      grid-template-columns: minmax(0, 1fr) 3.5rem;
    }
    .naar .dempet {
      display: inline;
      margin-left: var(--spacing-2);
    }
    .svaret {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
</style>
