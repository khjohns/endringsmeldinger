<!--
  «Subsidiært» over et spørsmål i svaret, som dempet tekst (#3024). Ordet åpner det i et
  tidligere svar som rammer standpunktet, én forutsetning per linje i brevets rekkefølge
  (#1391, #1400). Hva en forutsetning er, og hvordan den skrives,
  er sporets eget (`Svarskjema<F>`, #1778).
-->
<script lang="ts" generics="F">
  import type { Snippet } from 'svelte';
  import { SKJEMA } from './tekster';
  import Utfelling from './Utfelling.svelte';

  let {
    id,
    liste,
    punkt,
    tekst = SKJEMA.subsidiaert,
  }: {
    /** Spørsmålet viser til lista med `aria-describedby`, også når den er lukket. */
    id: string;
    tekst?: string;
    liste: F[];
    punkt: Snippet<[F]>;
  } = $props();
</script>

{#if liste.length}
  <div class="subsidiaert">
    <Utfelling {id} {tekst}>
      <p>{SKJEMA.gjelderHvis}</p>
      <ul>
        {#each liste as f, i (i)}
          <li>{@render punkt(f)} {SKJEMA.ikkeFoererFrem}</li>
        {/each}
      </ul>
    </Utfelling>
  </div>
{/if}

<style>
  /* Subsidiært har ingen farge og ingen flate: dempet tekst som «Valgfri» og henvisningen (#197,
     #3024). Ordet står nærmere spørsmålet under enn det som står over (U-8). */
  .subsidiaert {
    margin-bottom: calc(-1 * var(--spacing-1));
  }
  p {
    font-weight: 600;
    color: var(--ink);
  }
  ul {
    margin: var(--spacing-1) 0 0;
    padding-left: var(--spacing-5);
    list-style: disc;
  }
  .subsidiaert :global(a) {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
