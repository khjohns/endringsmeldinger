<!--
  Innloggingen med Catenda (#2965), med merket og illustrasjonen fra
  `docs/design/termino/eksempler/Innlogging.png` (#3048). Illustrasjonen er dekorativ.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { gaaTilInnlogging } from '#lib/api/auth.ts';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import { OM_TERMINO_STI } from '#lib/components/om-varden/sti.ts';
  import Terminomerke from '#lib/components/varden/Terminomerke.svelte';
  import illustrasjon480 from '#lib/assets/termino/innlogging-480.webp';
  import illustrasjon960 from '#lib/assets/termino/innlogging-960.webp';

  const retursti = $derived(page.url.searchParams.get('return_to') || '/');

  const omTermino = $derived(
    retursti === '/'
      ? resolve(OM_TERMINO_STI)
      : `${resolve(OM_TERMINO_STI)}?return_to=${encodeURIComponent(retursti)}`
  );

  let aapner = $state(false);
  // Varselet gjelder bare forsøket som sendte brukeren hit, ikke et senere forsøk.
  let visFeil = $state(page.url.searchParams.has('error'));
  let hjelp = $state<HTMLDialogElement>();

  function loggInn() {
    aapner = true;
    visFeil = false;
    gaaTilInnlogging(retursti);
  }

  // Kommer brukeren tilbake fra Catenda med «Tilbake», kan nettleseren vise siden fra
  // hurtigbufferen med knappen som venter.
  onMount(() => {
    const tilbake = (e: PageTransitionEvent) => {
      if (e.persisted) aapner = false;
    };
    window.addEventListener('pageshow', tilbake);
    return () => window.removeEventListener('pageshow', tilbake);
  });
</script>

<svelte:head><title>Logg inn – Termino</title></svelte:head>

<div class="termino side">
  <main class="kort">
    <!-- Merket og undertittelen står på himmelen bare når kortet er stablet (oppdragsgiver 17.12). -->
    <div class="illustrasjon">
      <div class="hode">
        <Terminomerke />
        <p>Krav og endringer i totalentrepriser</p>
      </div>
      <img
        src={illustrasjon960}
        srcset="{illustrasjon480} 480w, {illustrasjon960} 960w"
        sizes="(max-width: 720px) 440px, 448px"
        width="960"
        height="960"
        alt=""
      />
    </div>
    <section aria-labelledby="logg-inn-tittel">
      <div class="merke"><Terminomerke /></div>
      <h1 id="logg-inn-tittel">Logg inn</h1>
      <p class="ingress">
        {retursti === '/'
          ? 'Bruk Catenda-kontoen din for å åpne prosjektene du er medlem av.'
          : 'Logg inn med Catenda for å gå tilbake til prosjektet.'}
      </p>
      {#if visFeil}
        <p class="feil" role="alert">
          Vi kunne ikke fullføre innloggingen. Prøv igjen med Catenda.
        </p>
      {/if}
      <div class="handling">
        <Knapp variant="primaer" opptatt={aapner} onclick={loggInn}>
          <span>{aapner ? 'Åpner Catenda …' : 'Logg inn med Catenda'}</span>
          <svg
            aria-hidden="true"
            focusable="false"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
          >
            <path d="M3 12h17m-7-7 7 7-7 7" />
          </svg>
        </Knapp>
      </div>
      <p class="visually-hidden" aria-live="polite">{aapner ? 'Åpner Catenda …' : ''}</p>
      <footer>
        <Knapp variant="lenke" iFlukt onclick={() => hjelp?.showModal()}>Trenger du hjelp?</Knapp>
        <Knapp variant="lenke" iFlukt href={omTermino}>Om Termino</Knapp>
      </footer>
    </section>
  </main>

  <dialog bind:this={hjelp} aria-labelledby="hjelp-tittel">
    <h2 id="hjelp-tittel">Tilgang til prosjektet</h2>
    <p>
      Bruk kontoen som mottok invitasjonen til prosjektet i Catenda. Mangler du en invitasjon, kan
      du kontakte prosjektadministratoren.
    </p>
    <form method="dialog">
      <div class="handling"><Knapp variant="primaer" type="submit">Lukk</Knapp></div>
    </form>
  </dialog>
</div>

<style>
  .side {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    padding: var(--spacing-6);
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
  }
  .kort {
    width: min(896px, 100%);
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    background: var(--surface);
    border-radius: var(--r-kort);
    box-shadow:
      0 14px 48px rgb(22 61 48 / 6%),
      0 1px 3px rgb(22 61 48 / 10%);
    overflow: hidden;
  }
  /* Hele motivet skal synes (eksempelet i pakken), så bildet beskjæres ikke. Blir skjemaet
     høyere enn bildet, fyller himmelfargen fra bildets øvre kant flaten over. */
  .illustrasjon {
    --himmel: #fee3a7;
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    grid-area: 1 / 2;
    background: var(--himmel);
  }
  section {
    grid-area: 1 / 1;
  }
  /* Teksten står på den lyse himmelen i begge temaene, så fargen følger ikke temaet. */
  .hode {
    display: none;
    padding: var(--spacing-6) var(--spacing-6) 0;
    color: #162925;
    --symbol: #162925;
    --terminomerke-hoyde: 28px;
  }
  .hode p {
    margin-top: var(--spacing-2);
    font-size: 14px;
    line-height: 1.5;
  }
  .illustrasjon img {
    display: block;
    width: 100%;
    height: auto;
  }
  .merke {
    margin-bottom: var(--spacing-10);
    color: var(--ink);
    --terminomerke-hoyde: 32px;
  }
  section {
    align-self: center;
    padding: clamp(32px, 5vw, 72px);
  }
  h1 {
    font-size: 27px;
    font-weight: 700;
    letter-spacing: var(--sperring-24);
    line-height: 1.25;
  }
  .ingress {
    margin: var(--spacing-3) 0 var(--spacing-8);
    font-size: 16px;
    line-height: 1.55;
    color: var(--ink-2);
  }
  .feil {
    margin-bottom: var(--spacing-4);
    padding: var(--spacing-3) var(--spacing-4);
    border-left: 3px solid var(--danger);
    background: var(--danger-bg);
    color: var(--ink);
    font-size: 14px;
    line-height: 1.5;
  }
  .handling :global(.knapp) {
    width: 100%;
    justify-content: space-between;
    text-align: left;
  }
  footer :global(.knapp) {
    font-weight: 400;
  }
  footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--spacing-2) var(--spacing-3);
    margin-top: var(--spacing-8);
    padding-top: var(--spacing-4);
    border-top: 1px solid var(--rule-color);
    font-size: 14px;
  }
  dialog {
    margin: auto;
    width: min(410px, calc(100% - 2 * var(--spacing-4)));
    padding: var(--spacing-8);
    border: 0;
    border-radius: var(--r-kort);
    background: var(--surface);
    color: var(--ink);
  }
  dialog::backdrop {
    background: rgb(9 35 31 / 53%);
  }
  h2 {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: var(--sperring-20);
  }
  dialog p {
    margin: var(--spacing-3) 0 var(--spacing-6);
    font-size: 16px;
    line-height: 1.55;
    color: var(--ink-2);
  }

  @media (max-width: 720px) {
    .side {
      padding: var(--spacing-4);
    }
    .kort {
      display: block;
      max-width: 440px;
    }
    .hode {
      display: block;
    }
    .merke {
      display: none;
    }
    section {
      padding: var(--spacing-6) var(--spacing-6) var(--spacing-5);
    }
    /* I mørkt tema går illustrasjonen over i kortet, som landskapet gjorde (#2965). */
    :global(:root.dark) .illustrasjon::after {
      content: '';
      position: absolute;
      inset: auto 0 0;
      height: 64px;
      background: linear-gradient(transparent, var(--surface));
    }
    footer {
      margin-top: var(--spacing-6);
      padding-top: var(--spacing-3);
    }
  }
  @media (max-width: 365px) {
    .handling :global(.knapp) {
      padding-inline: var(--spacing-3);
      font-size: 14px;
    }
  }
</style>
