<!-- Det byggherren faktisk sa i tidligere brev etter samme bestemmelse (VS-U178). -->
<script lang="ts">
  import type { SvarISkjemaet } from './innsigelser';
  import { SKJEMA } from './tekster';

  let {
    id,
    tidligere,
    tittel = null,
    naa = [],
  }: {
    /** Spørsmålet under viser til teksten med `aria-describedby`. */
    id: string;
    tidligere: readonly SvarISkjemaet[];
    /** Navnet på varselet, når spørsmålet ikke har en egen overskrift. */
    tittel?: string | null;
    /** Brevene og dokumentene med varslene spørsmålet gjelder nå. */
    naa?: readonly string[];
  } = $props();
  // Kilden skiller varslene når et tidligere svar gjaldt et annet enn det spørsmålet gjelder.
  const flereKilder = $derived(
    new Set([...naa, ...tidligere.flatMap((x) => x.varselbrev.map((b) => b.id))]).size > 1
  );
</script>

{#if tidligere.length}
  <div {id} class="innsigelsen">
    {#each tidligere as x, i (x.standpunkt.id)}
      <p>
        {#if tittel && i === 0}<strong>{tittel}</strong>{/if}
        {SKJEMA.tidligereSvar(x)}
        {#if flereKilder && x.varselbrev.length}{SKJEMA.omVarselbrev(x)}{/if}
      </p>
    {/each}
  </div>
{/if}

<style>
  .innsigelsen {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
  }
</style>
