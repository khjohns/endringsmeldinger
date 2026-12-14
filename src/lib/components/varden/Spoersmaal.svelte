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
    /** ID-en til seksjonen, som panelet lenker til. */
    anker?: string;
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
      <h3 {id}>
        {#if tillegg}{`${tittel} · `}<span class="num">{tillegg}</span>{:else}{tittel}{/if}
      </h3>
      {#if hjemmel}<Hjemmel id={`${id}-hjemmel`} numre={hjemmel} />{/if}
    </div>
  {/if}
  {@render children()}
</section>

<style>
  .spoersmaal {
    position: relative;
    padding: var(--seksjon-luft, var(--spacing-5) var(--spacing-6));
    border-bottom: var(--rule);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  /* I drakten står streken i margen, så seksjonen ikke flytter seg. */
  .spoersmaal.aktiv::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 var(--seksjon-strek, 0);
    width: 3px;
    background: var(--ink);
  }
  .sp-hode {
    display: flex;
    flex-wrap: var(--seksjon-bryt, nowrap);
    align-items: baseline;
    gap: var(--spacing-3);
  }
  h3 {
    font-size: var(--seksjon-tittel, 16px);
    font-weight: var(--seksjon-vekt, 600);
    color: var(--ink);
  }
  .num {
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
</style>
