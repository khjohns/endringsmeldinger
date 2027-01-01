<!--
  Byggherrens tidligere svar over spørsmålet om varselet i et brevskjema (VS-U178). «Vis til» setter
  en setning inn i begrunnelsen én gang, og byggherren kan endre den (VS-U180). Knappen står når
  brevet har et felt for begrunnelsen. I forespørselen om dager gjelder ett felt flere bestemmelser
  (VS-U181).
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { medSetningen, type Begrunnelsesfeltet, type SvarISkjemaet } from './innsigelser';
  import Svarliste from './Svarliste.svelte';
  import { henvisningssetningen, iUlikeBrev, SVARHISTORIKK } from './tekster';

  let {
    id,
    tidligere,
    naa = [],
    felt = null,
    innsigelse = false,
    utenSpoersmaal = false,
  }: {
    /** ID-en til svarene i korte linjer, som spørsmålet under viser til med `aria-describedby`. */
    id: string;
    tidligere: readonly SvarISkjemaet[];
    /** Brevene og dokumentene med varslene spørsmålet gjelder nå. */
    naa?: readonly string[];
    felt?: Begrunnelsesfeltet | null;
    /** Byggherren gjør gjeldende en innsigelse i svaret som skrives. */
    innsigelse?: boolean;
    /**
     * Brevet har ikke noe spørsmål om varselet, og feltet gjelder svar etter flere bestemmelser. Da
     * nevner tittelen og setningen punktet, og setningen byttes ikke ut etter et valg (VS-U181).
     */
    utenSpoersmaal?: boolean;
  } = $props();

  async function visTil(x: SvarISkjemaet) {
    if (!felt) return;
    const { id } = felt;
    felt.skriv(
      utenSpoersmaal
        ? medSetningen(felt.tekst, henvisningssetningen(x, true, true))
        : medSetningen(
            felt.tekst,
            henvisningssetningen(x, innsigelse),
            henvisningssetningen(x, !innsigelse)
          )
    );
    await tick();
    const el = document.getElementById(id);
    if (!(el instanceof HTMLTextAreaElement)) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }
</script>

{#if tidligere.length}
  <div class="historikk">
    <p id={`${id}-tittel`} class="tittel">
      {SVARHISTORIKK.tittel}<span class:visually-hidden={!utenSpoersmaal}
        >{SVARHISTORIKK.etter(tidligere[0]!.standpunkt.hjemmel)}</span
      >
    </p>
    <div class="flate">
      <Svarliste svar={tidligere} {naa} visTil={felt && visTil} merketAv={`${id}-tittel`} />
      <div {id} hidden>
        {#each tidligere as x (x.standpunkt.id)}
          <p>{SVARHISTORIKK.linje(x, iUlikeBrev(tidligere, naa))}</p>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  .tittel {
    margin-bottom: var(--spacing-2);
    font-size: 14px;
    color: var(--ink-3);
  }
  .flate {
    padding: var(--spacing-4);
    border-radius: var(--r-felt);
    background: var(--surface-inset);
  }
</style>
