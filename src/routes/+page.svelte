<!--
  Prosjektvelgeren (#2966), etter prototypen `docs/design/prototyper/solfar/index.html#prosjekter`
  og designvalgene 15.12 i issuet. Listen er den serveren gir. Sist åpnet ligger bare i
  nettleseren og endrer bare rekkefølgen.
-->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import type { Project } from '#lib/types/project.ts';
  import type { AuthUser } from '#lib/api/auth.ts';
  import { listProjects } from '#lib/api/projects.ts';
  import { logout } from '#lib/api/auth.ts';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import Solfarsymbol from '#lib/components/varden/Solfarsymbol.svelte';
  import { OM_SOLFAR_STI } from '#lib/components/om-varden/sti.ts';
  import Landskapsbaand from '#lib/components/prosjektvelger/Landskapsbaand.svelte';
  import {
    SOK_FRA,
    antallTekst,
    grupperProsjekter,
    type Prosjektrad,
  } from '#lib/components/prosjektvelger/prosjektliste.ts';
  import { lesSistAapnet } from '#lib/components/prosjektvelger/sistAapnet.ts';
  import { initialer } from '#lib/components/varden/tekster/index.ts';

  let { data }: { data: { user: AuthUser | null } } = $props();

  let tilstand = $state<'laster' | 'feil' | 'klar'>('laster');
  let prosjekter = $state<Project[]>([]);
  let sok = $state('');
  let menyAapen = $state(false);
  let loggerUt = $state(false);
  let utloggingsfeil = $state('');
  let sokefelt = $state<HTMLInputElement>();
  let menyknapp = $state<HTMLButtonElement>();
  let meny = $state<HTMLElement>();
  let hjelp = $state<HTMLDialogElement>();
  let overskrift = $state<HTMLHeadingElement>();

  const brukernavn = $derived(data.user?.name?.trim() || data.user?.email || '');
  const sistAapnetId = $derived(lesSistAapnet(data.user?.id));
  const visSok = $derived(prosjekter.length >= SOK_FRA);
  const grupper = $derived(grupperProsjekter(prosjekter, sistAapnetId, visSok ? sok : ''));

  const lenke = (p: Project) => resolve('/[prosjektId]', { prosjektId: p.id });

  async function hent() {
    tilstand = 'laster';
    try {
      const liste = await listProjects();
      if (liste.length === 1) {
        await goto(resolve('/[prosjektId]', { prosjektId: encodeURIComponent(liste[0].id) }), {
          replace: true,
        });
        return;
      }
      prosjekter = liste;
      tilstand = 'klar';
    } catch {
      tilstand = 'feil';
    }
  }

  onMount(hent);

  function sokTast(e: KeyboardEvent) {
    const treff = grupper.aktive[0] ?? grupper.avsluttede[0];
    if (e.key === 'Enter' && grupper.treff === 1) {
      e.preventDefault();
      void goto(lenke(treff.prosjekt));
    }
  }

  async function nullstillSok() {
    sok = '';
    await tick();
    sokefelt?.focus();
  }

  function lukkMeny(tilKnappen = false) {
    if (!menyAapen) return;
    menyAapen = false;
    if (tilKnappen) menyknapp?.focus();
  }

  function klikkUtenfor(e: MouseEvent) {
    const maal = e.target as Node;
    if (!meny?.contains(maal) && !menyknapp?.contains(maal)) lukkMeny();
  }

  // Tab ut av menyen lukker den, så den ikke dekker elementet som får fokus.
  function fokusUt(e: FocusEvent) {
    const til = e.relatedTarget as Node | null;
    if (til && !meny?.contains(til) && !menyknapp?.contains(til)) lukkMeny();
  }

  // Knappen forsvinner mens listen hentes, så fokus går til overskriften.
  async function provIgjen() {
    await hent();
    overskrift?.focus();
  }

  function escapeTast(e: KeyboardEvent) {
    if (e.key === 'Escape' && menyAapen) lukkMeny(true);
  }

  async function loggUt() {
    loggerUt = true;
    utloggingsfeil = '';
    try {
      await logout();
    } catch {
      utloggingsfeil = 'Kunne ikke logge ut. Prøv igjen.';
      loggerUt = false;
    }
  }
</script>

<svelte:head><title>Velg prosjekt – Solfar</title></svelte:head>
<svelte:document onclick={klikkUtenfor} onkeydown={escapeTast} />

{#snippet rad({ prosjekt, underlinje, sistAapnet }: Prosjektrad)}
  <li>
    <a class="rad" href={lenke(prosjekt)}>
      <span class="ikon">
        <svg
          aria-hidden="true"
          focusable="false"
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linejoin="round"
          stroke-linecap="round"
        >
          <path d="M2 21h20M4 21V7l8-4v18m0-12 8 3v9M7 10h1m-1 4h1m-1 4h1m7-4h2m-2 4h2" />
        </svg>
      </span>
      <span class="tekst">
        <span class="navn">
          {prosjekt.name}
          {#if sistAapnet}<span class="merke">Sist åpnet</span>{/if}
        </span>
        {#if underlinje}<span class="under">{underlinje}</span>{/if}
      </span>
      <svg
        class="pil"
        aria-hidden="true"
        focusable="false"
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M5 12h14m-6-6 6 6-6 6" />
      </svg>
    </a>
  </li>
{/snippet}

<div class="tema-varden side">
  <nav aria-label="Solfar" onfocusout={fokusUt}>
    <a class="merkenavn" href={resolve('/')}><Solfarsymbol storrelse={26} />Solfar</a>
    {#if data.user}
      <button
        bind:this={menyknapp}
        class="bruker"
        type="button"
        aria-expanded={menyAapen}
        aria-controls="brukermeny"
        onclick={() => (menyAapen = !menyAapen)}
      >
        <span class="initialer">{initialer(brukernavn)}</span>
        <span class="visually-hidden">Brukermeny for</span>
        <span class="brukernavn">{brukernavn}</span>
        <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" />
        </svg>
      </button>
      <div bind:this={meny} id="brukermeny" class="meny" hidden={!menyAapen}>
        <p class="menynavn">{brukernavn}</p>
        <p class="kilde">Logget inn med Catenda</p>
        <div class="menyvalg">
          <Knapp variant="lenke" iFlukt href={resolve(OM_SOLFAR_STI)}>Om Solfar</Knapp>
          <Knapp variant="lenke" iFlukt opptatt={loggerUt} onclick={loggUt}>Logg ut</Knapp>
        </div>
        {#if utloggingsfeil}<p class="feil" role="alert">{utloggingsfeil}</p>{/if}
      </div>
    {/if}
  </nav>

  <main>
    <article>
      <header>
        <Landskapsbaand />
        <h1 bind:this={overskrift} tabindex="-1">Velg prosjekt</h1>
        <p aria-live="polite">
          {tilstand === 'klar' ? antallTekst(grupper.treff, prosjekter.length, grupper.soker) : ''}
        </p>
      </header>
      <section>
        {#if tilstand === 'klar'}
          {#if visSok}
            <label class="sok">
              <svg
                aria-hidden="true"
                focusable="false"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
              >
                <circle cx="10" cy="10" r="7" />
                <path d="M15 15l6 6" />
              </svg>
              <input
                bind:this={sokefelt}
                bind:value={sok}
                type="search"
                aria-label="Søk i prosjekter"
                placeholder="Søk i prosjekter"
                autocomplete="off"
                onkeydown={sokTast}
              />
            </label>
          {/if}
          {#if grupper.aktive.length > 0}
            <ul class="rader">
              {#each grupper.aktive as r (r.prosjekt.id)}{@render rad(r)}{/each}
            </ul>
          {/if}
          {#if grupper.avsluttede.length > 0}
            <h2 class="gruppe">Avsluttede</h2>
            <ul class="rader">
              {#each grupper.avsluttede as r (r.prosjekt.id)}{@render rad(r)}{/each}
            </ul>
          {/if}
        {/if}

        <div class="tilstand" role="status">
          {#if tilstand === 'laster'}
            <h2>Henter prosjekter …</h2>
          {:else if tilstand === 'feil'}
            <h2>Kunne ikke hente prosjektene</h2>
            <p>Kontroller tilkoblingen og prøv igjen.</p>
            <Knapp variant="lenke" iFlukt onclick={provIgjen}>Prøv igjen</Knapp>
          {:else if prosjekter.length === 0}
            <h2>Ingen prosjekter ennå</h2>
            <p>Du har foreløpig ingen prosjekter i Solfar med denne kontoen.</p>
          {:else if grupper.treff === 0}
            <h2>Ingen treff</h2>
            <p>Prøv et annet prosjektnavn eller en kontraktskode.</p>
            <Knapp variant="lenke" iFlukt onclick={nullstillSok}>Nullstill søk</Knapp>
          {/if}
        </div>
      </section>
    </article>
    <div class="slutt">
      <Knapp variant="lenke" iFlukt onclick={() => hjelp?.showModal()}
        >Mangler du et prosjekt?</Knapp
      >
    </div>
  </main>

  <dialog bind:this={hjelp} aria-labelledby="hjelp-tittel">
    <h2 id="hjelp-tittel">Mangler du et prosjekt?</h2>
    <p>
      Sjekk at du har logget inn med Catenda-kontoen som fikk invitasjonen. Kontakt
      prosjektadministratoren hvis du fortsatt mangler tilgang.
    </p>
    <form method="dialog">
      <Knapp variant="primaer" type="submit">Lukk</Knapp>
    </form>
  </dialog>
</div>

<style>
  .side {
    --himmel: #174d44;
    display: flow-root;
    min-height: 100dvh;
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 15px;
    line-height: 1.5;
  }
  :global(:root.dark) .side {
    --himmel: #143f39;
  }

  nav {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 68px;
    padding: 0 clamp(20px, 4vw, 72px);
    background: var(--surface);
    border-bottom: var(--rule);
  }
  /* Kombinasjonsmerket (system.md, «Merket er Solfar»). */
  .merkenavn {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-2);
    color: var(--brand);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.025em;
    text-decoration: none;
  }
  .bruker {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
  }
  .initialer {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--brand-bg);
    color: var(--brand);
    font-size: 13px;
    font-weight: 700;
  }
  .meny {
    position: absolute;
    top: 60px;
    right: clamp(20px, 4vw, 72px);
    min-width: 220px;
    padding: var(--spacing-4);
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
    box-shadow: var(--meny-skygge);
    font-size: 15px;
  }
  .menynavn {
    font-weight: 500;
  }
  .kilde {
    font-size: 14px;
    color: var(--ink-3);
  }
  .menyvalg {
    display: grid;
    justify-items: start;
    gap: var(--spacing-1);
    margin-top: var(--spacing-3);
  }
  .menyvalg :global(.knapp) {
    font-weight: 400;
  }
  .merkenavn:focus-visible,
  .bruker:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
    border-radius: var(--r-felt);
  }
  .meny .feil {
    margin-top: var(--spacing-2);
    color: var(--danger);
    font-size: 14px;
  }

  main {
    width: min(760px, calc(100% - 40px));
    margin: clamp(28px, 5vh, 64px) auto;
  }
  article {
    overflow: hidden;
    background: var(--surface);
    border-radius: var(--r-kort);
    box-shadow:
      0 5px 22px rgb(24 59 48 / 4%),
      0 1px 3px rgb(24 59 48 / 10%);
  }
  header {
    position: relative;
    display: grid;
    align-content: center;
    min-height: 130px;
    padding: 25px 32px;
    overflow: hidden;
    background: var(--himmel);
    color: #fff;
  }
  h1 {
    position: relative;
    outline: none;
    font-size: 30px;
    font-weight: 700;
    letter-spacing: -0.8px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  header p {
    position: relative;
    margin-top: 6px;
    color: #d5e8df;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  section {
    padding: 0 30px 10px;
  }
  .sok {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 24px 0 14px;
    padding: 0 14px;
    border: var(--control-border);
    border-radius: var(--r-felt);
    color: var(--ink-3);
  }
  .sok:focus-within {
    outline: 2px solid var(--control-focus);
    outline-offset: 1px;
  }
  .sok input {
    flex: 1;
    min-width: 0;
    height: 44px;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    outline: none;
  }
  .sok input::placeholder {
    color: var(--ink-3);
    opacity: 1;
  }
  .rader {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .rader li + li {
    border-top: var(--rule);
  }
  .rad {
    display: flex;
    align-items: center;
    gap: 17px;
    min-height: 78px;
    padding: 17px 4px;
    color: inherit;
    text-decoration: none;
  }
  .rad:hover,
  .rad:focus-visible {
    background: var(--surface-inset);
  }
  .rad:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: -2px;
  }
  .rad:hover .pil {
    transform: translateX(3px);
  }
  .ikon,
  .pil {
    flex: none;
    color: var(--brand);
  }
  .ikon {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: var(--r-innfelt);
    background: var(--brand-bg);
  }
  .tekst {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .navn {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    font-size: 17px;
    font-weight: 500;
    line-height: 1.35;
  }
  .under {
    display: block;
    margin-top: 3px;
    color: var(--ink-3);
    font-size: 14px;
  }
  .merke {
    padding: 3px 8px;
    border-radius: var(--r-merke);
    background: var(--brand-bg);
    color: var(--brand);
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
  }
  .gruppe {
    margin: 26px 4px 4px;
    color: var(--ink-3);
    font-size: 14px;
    font-weight: 500;
  }
  .tilstand:not(:empty) {
    padding: 36px 0;
    text-align: center;
  }
  .tilstand h2 {
    font-size: 19px;
    font-weight: 700;
  }
  .tilstand p {
    max-width: 400px;
    margin: var(--spacing-2) auto;
    color: var(--ink-3);
  }
  .slutt {
    display: flex;
    justify-content: center;
    margin-top: var(--spacing-4);
  }
  .slutt :global(.knapp),
  .tilstand :global(.knapp) {
    font-size: 14px;
    font-weight: 400;
  }
  dialog {
    width: min(420px, calc(100% - 2 * var(--spacing-4)));
    margin: auto;
    padding: 28px;
    border: 0;
    border-radius: var(--r-kort);
    background: var(--surface);
    color: var(--ink);
  }
  dialog::backdrop {
    background: rgb(9 35 31 / 50%);
  }
  dialog h2 {
    font-size: 20px;
    font-weight: 600;
    letter-spacing: var(--sperring-20);
  }
  dialog p {
    margin: var(--spacing-3) 0 var(--spacing-6);
    color: var(--ink-2);
  }

  @media (max-width: 600px) {
    nav {
      height: 58px;
      padding: 0 var(--spacing-4);
    }
    .merkenavn {
      font-size: 18px;
    }
    .merkenavn :global(svg) {
      width: 24px;
      height: 24px;
    }
    .brukernavn {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .meny {
      right: var(--spacing-4);
    }
    main {
      width: calc(100% - 24px);
      margin: 20px auto;
    }
    header {
      min-height: 106px;
      padding: 18px;
    }
    h1 {
      font-size: 23px;
    }
    header p {
      font-size: 13px;
    }
    section {
      padding: 0 15px 5px;
    }
    .sok {
      gap: 8px;
      margin: 16px 0 8px;
      padding: 0 10px;
    }
    .sok input {
      font-size: 16px;
    }
    .rad {
      gap: 10px;
      padding: 15px 0;
    }
    .navn {
      gap: 5px;
      font-size: 16px;
    }
    .under {
      font-size: 13px;
    }
    .ikon {
      width: 36px;
      height: 38px;
    }
    .ikon svg {
      width: 23px;
    }
    .pil {
      width: 18px;
    }
    .slutt {
      margin-top: var(--spacing-2);
    }
    .merke {
      padding: 2px 5px;
      font-size: 11px;
    }
  }
  @media (max-width: 360px) {
    .ikon {
      display: none;
    }
    h1 {
      font-size: 21px;
    }
  }
</style>
