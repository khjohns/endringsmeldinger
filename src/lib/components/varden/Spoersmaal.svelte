<!--
  Et spørsmål i et skjema: overskriften med bestemmelsen i NS 8407 som dempet tekst (OV-U75,
  «Høyst tre nivåer av flater» i `system.md`), feltene under (#1925, #2035). Uten
  tittel står bare feltene, når valget har spørsmålet selv.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Hjemmel from './Hjemmel.svelte';

  let {
    id,
    tittel,
    tillegg,
    hjemmel,
    aktiv = false,
    anker,
    handling,
    children,
  }: (
    | {
        /** ID-en til overskriften, som navngir spørsmålet. */
        id: string;
        tittel: string;
      }
    | { id?: undefined; tittel?: undefined }
  ) & {
    /** Et tall etter tittelen, som det samlede beløpet. */
    tillegg?: string;
    /** Punktene i NS 8407, uten «pkt.». */
    hjemmel?: readonly string[];
    aktiv?: boolean;
    anker?: string;
    /** En dempet lenkeknapp til høyre for overskriften. Hjemmelen står da på linja under (#3142). */
    handling?: Snippet;
    children: Snippet;
  } = $props();
</script>

<section
  id={anker}
  class="spoersmaal"
  class:aktiv
  aria-labelledby={tittel ? (hjemmel ? `${id} ${id}-hjemmel` : id) : undefined}
>
  {#if tittel}
    <div class="sp-hode">
      <!-- Overskriften tar imot fokus når handlingen ved den forsvinner (WCAG 2.4.3). -->
      <h3 {id} tabindex="-1">
        {#if tillegg}{`${tittel} · `}<span class="num">{tillegg}</span>{:else}{tittel}{/if}
      </h3>
      {#if handling}<span class="handling">{@render handling()}</span>
      {:else if hjemmel}<Hjemmel id={`${id}-hjemmel`} numre={hjemmel} />{/if}
      {#if handling && hjemmel}<span class="under-hodet"
          ><Hjemmel id={`${id}-hjemmel`} numre={hjemmel} /></span
        >{/if}
    </div>
  {/if}
  {@render children()}
</section>

<style>
  .spoersmaal {
    position: relative;
    padding: var(--spacing-6) 0;
    border-bottom: var(--rule);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  .spoersmaal.aktiv::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 calc(-1 * var(--spacing-3));
    width: 3px;
    background: var(--ink);
  }
  .sp-hode {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--spacing-1) var(--spacing-3);
  }
  .handling {
    margin-left: auto;
  }
  /* Hjemmelen på en egen linje rett under overskriften, i flukt med den til venstre. */
  .under-hodet {
    flex-basis: 100%;
  }
  h3 {
    font-size: 20px;
    font-weight: 700;
    color: var(--ink);
  }
  .num {
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
</style>
