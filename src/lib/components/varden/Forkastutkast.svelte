<!--
  «Forkast utkast» nederst i utkastet, med en dialog som spør først (oppdragsgiver 06.11 og 07.11,
  PR 1650). Den trygge knappen heter «Behold utkastet», og «Forkast utkast» er rød, fordi
  handlingen ikke kan gjøres om. Fokus går tilbake til lenken når dialogen lukkes uten forkasting.
  Knappene står som `system.md` sier, og alle skjemaene har de samme knappene (designvalget 17.11
  i #2119, oppdragsgiver 27.11 i #2493). Skjemaet for ny sak har «Avbryt» på lenken (S2 i #1414)
  og sin egen tittel og tekst. Dokumentet som ikke hører til saken, bruker den samme dialogen med
  sine egne knapper (OV-U150 punkt 2).
-->
<script lang="ts">
  import Knapp from './Knapp.svelte';
  import { BREVUTKAST, SKJEMA } from './tekster';

  let {
    tekst,
    onforkast,
    knapp = SKJEMA.forkast,
    tittel = BREVUTKAST.forkastSpoersmaal,
    behold = SKJEMA.behold,
    bekreft = SKJEMA.forkast,
    iTeksten = false,
    navn,
  }: {
    tekst: string;
    onforkast: () => void;
    /** Lenkeknappen som åpner dialogen. */
    knapp?: string;
    /** Spørsmålet øverst i dialogen. */
    tittel?: string;
    /** Den trygge knappen. */
    behold?: string;
    /** Den røde knappen. */
    bekreft?: string;
    /** Lenkeknappen står på en linje i teksten, ikke nederst i et skjema. */
    iTeksten?: boolean;
    /** Navnet på lenkeknappen for skjermleseren, når flere har den samme teksten. */
    navn?: string;
  } = $props();
  const uid = $props.id();

  let dialog = $state<HTMLDialogElement | null>(null);
  let forkastet = false;

  function forkast() {
    forkastet = true;
    dialog?.close();
    onforkast();
  }
</script>

<Knapp
  variant="lenke"
  iFlukt={!iTeksten}
  kompakt={iTeksten}
  id={`${uid}-forkast`}
  aria-label={navn}
  onclick={() => {
    forkastet = false;
    dialog?.showModal();
  }}>{knapp}</Knapp
>

<dialog
  class="bekreft"
  bind:this={dialog}
  aria-labelledby={`${uid}-tittel`}
  aria-describedby={`${uid}-tekst`}
  onclose={() => {
    if (!forkastet) document.getElementById(`${uid}-forkast`)?.focus();
  }}
>
  <h2 id={`${uid}-tittel`}>{tittel}</h2>
  <p id={`${uid}-tekst`}>{tekst}</p>
  <div class="knapper">
    <Knapp onclick={() => dialog?.close()}>{behold}</Knapp>
    <Knapp variant="fare" onclick={forkast}>{bekreft}</Knapp>
  </div>
</dialog>

<style>
  /* Den globale nullstillingen tar bort marginen som midtstiller dialogen. */
  .bekreft {
    margin: auto;
    max-width: min(28rem, calc(100vw - 2 * var(--spacing-4)));
    padding: var(--spacing-6);
    border: var(--rule);
    border-radius: var(--r-kort);
    background: var(--surface);
    color: var(--ink);
  }
  .bekreft::backdrop {
    background: rgb(0 0 0 / 0.35);
  }
  h2 {
    font-size: 16px;
    font-weight: 600;
  }
  p {
    margin-top: var(--spacing-2);
    font-size: 14px;
    color: var(--ink-2);
  }
  .knapper {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-3);
    margin-top: var(--spacing-5);
  }
  /* Knappene står ved siden av hverandre ned til 390 px (designvalget 17.11 i #2119); på en
     smalere skjerm brytes de heller enn å gå utenfor dialogen. */
  @media (max-width: 480px) {
    .bekreft {
      max-width: calc(100vw - 2 * var(--spacing-3));
      padding: var(--spacing-5);
    }
  }
</style>
