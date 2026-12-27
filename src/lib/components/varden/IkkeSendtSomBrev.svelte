<!--
  Lista over det partene har sagt i dokumenter, og som ikke er sendt som brev (OV-U150 punkt 4).
  Begge parter ser den samme lista. På siden for forholdet gjelder den hele saken, som brevtråden.
-->
<script lang="ts">
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Dokumentpunkter from './Dokumentpunkter.svelte';
  import Knapp from './Knapp.svelte';
  import Kravkort from './Kravkort.svelte';
  import { ikkeSendtSomBrev } from './dokumentlista';
  import type { Brevet } from './lesing';
  import { DOKUMENTENE, TRAADEN } from './tekster';

  let {
    u,
    alle,
    spor,
    onles,
  }: {
    u: Utledning;
    /** Brevene i saken (`brevene(u)`). */
    alle: readonly Brevet[];
    spor: Spor;
    /** Åpner dokumentet i tråden. */
    onles?: (id: string) => void;
  } = $props();

  const lista = $derived(ikkeSendtSomBrev(u, alle, spor));
</script>

{#if lista.length}
  <Kravkort tittel={DOKUMENTENE.tittel}>
    <p class="om">{DOKUMENTENE.om}</p>
    <ul class="lista">
      {#each lista as { brev, punkter } (brev.id)}
        {@const tittel = TRAADEN.hva(brev)}
        <li>
          {#if onles}
            <Knapp
              variant="lenke"
              iFlukt
              aria-label={DOKUMENTENE.vis(tittel)}
              onclick={() => onles(brev.id)}>{tittel}</Knapp
            >
          {:else}<p class="tittel">{tittel}</p>{/if}
          <p class="om">{DOKUMENTENE.dokumentet(brev)}</p>
          <div class="punktene"><Dokumentpunkter {punkter} {alle} /></div>
        </li>
      {/each}
    </ul>
  </Kravkort>
{/if}

<style>
  .om {
    font-size: 14px;
    color: var(--ink-3);
    text-wrap: pretty;
  }
  .lista {
    margin-top: var(--spacing-3);
  }
  .lista > li {
    padding-block: var(--spacing-3);
    border-top: var(--rule-subtle);
    overflow-wrap: anywhere;
  }
  .lista > li:last-child {
    padding-bottom: 0;
  }
  .tittel {
    font-weight: 600;
  }
  .punktene {
    margin-top: var(--spacing-2);
  }
</style>
