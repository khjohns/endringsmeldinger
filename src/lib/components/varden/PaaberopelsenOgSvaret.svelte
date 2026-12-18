<!--
  Kortet «Påberopelsen og svaret» under tråden på siden for forholdet (#3107, skissen
  `paaberopelsen-og-svaret.html`): byggherrens standpunkter i svaret på den gjeldende påberopelsen,
  med lagene brevet ga dem (OV-U32), og det tidligere svaret nederst, som i «Kravet og svaret».
  Begrunnelsen og beskrivelsen står bare i brevet.
-->
<script lang="ts">
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Kravkort from './Kravkort.svelte';
  import Tidligeresvar from './Tidligeresvar.svelte';
  import type { Brevet, Brevinnholdet, Sideprops } from './lesing';
  import { FORHOLDET, VEDERLAGET } from './tekster';

  let {
    u,
    paaberopelse,
    svar,
    standpunkter,
    gjeldendeSvar,
    sporvisning,
  }: {
    u: Utledning;
    /** Brevet med den gjeldende påberopelsen. */
    paaberopelse: Brevet;
    /** Brevet med byggherrens svar på den, eller `null` når den ikke er besvart. */
    svar: Brevet | null;
    standpunkter: Brevinnholdet['standpunkter'];
    /** Byggherrens gjeldende svar, også når det gjelder en eldre påberopelse (OV-U110). */
    gjeldendeSvar: Brevet | null;
    sporvisning: Sideprops['sporvisning'];
  } = $props();

  /** Et nytt lag begynner der vilkåret skifter, som i brevet (OV-U32). */
  const lagene = $derived(
    standpunkter.reduce<{ overskrift: string; linjer: typeof standpunkter }[]>((ut, l, j) => {
      const nytt = j > 0 && !!l.vilkaar?.length && l.vilkaar !== standpunkter[j - 1]?.vilkaar;
      if (!ut.length || nytt)
        ut.push({
          overskrift: nytt ? VEDERLAGET.lagetVilkaar(l.vilkaar!, l.heller) : FORHOLDET.standpunktet,
          linjer: [],
        });
      ut.at(-1)!.linjer.push(l);
      return ut;
    }, [])
  );
</script>

<Kravkort tittel={FORHOLDET.kortet} kilde={FORHOLDET.kilde(paaberopelse, svar)}>
  {#if svar}
    {#each lagene as lag, i (i)}
      <section class="lag" class:dempet={i > 0}>
        <h3>{lag.overskrift}</h3>
        <ul>
          {#each lag.linjer as l (l.standpunkt.id)}
            <li>{FORHOLDET.standpunkt(l.standpunkt, l.brev, l.ordene)}</li>
          {/each}
        </ul>
      </section>
    {/each}
  {:else}
    <p class="ikke-svart">{FORHOLDET.ikkeBesvart}</p>
  {/if}
  <Tidligeresvar {u} spor="forhold" {sporvisning} svarbrev={gjeldendeSvar} />
</Kravkort>

<style>
  .lag + .lag {
    margin-top: var(--spacing-5);
  }
  /* Som laget i «Kravet og svaret» (`Standpunktliste`). */
  h3 {
    margin-bottom: var(--spacing-2);
    font-size: 14px;
    font-weight: 600;
    color: var(--ink-3);
  }
  li {
    padding-block: var(--spacing-2);
    border-top: var(--rule-subtle);
    font-size: 14px;
    color: var(--ink);
    text-wrap: pretty;
  }
  .dempet li {
    color: var(--ink-2);
  }
  .ikke-svart {
    font-size: 14px;
    color: var(--ink-3);
  }
</style>
