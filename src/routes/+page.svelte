<!--
  Prosjektvelgeren (#2966), etter prototypen `docs/design/prototyper/solfar/index.html#prosjekter`
  og designvalgene 15.12 i issuet, med banneret fra `docs/design/termino/` (#3048). Listen er den serveren gir. Sist åpnet ligger bare i
  nettleseren og endrer bare rekkefølgen.
-->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import type { Project } from '#lib/types/project.ts';
  import type { AuthUser } from '#lib/api/auth.ts';
  import { listProjects } from '#lib/api/projects.ts';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import Lastefeil from '#lib/components/varden/Lastefeil.svelte';
  import Venterad from '#lib/components/godkjenning/Venterad.svelte';
  import Topplinje from '#lib/components/toppen/Topplinje.svelte';
  import fjord1100 from '#lib/assets/termino/fjord-1100.webp';
  import fjord2172 from '#lib/assets/termino/fjord-2172.webp';
  import {
    SOK_FRA,
    antallTekst,
    grupperProsjekter,
    type Prosjektrad,
  } from '#lib/components/prosjektvelger/prosjektliste.ts';
  import { lesSistAapnet } from '#lib/components/prosjektvelger/sistAapnet.ts';

  let { data }: { data: { user: AuthUser | null } } = $props();

  let tilstand = $state<'laster' | 'feil' | 'klar'>('laster');
  let prosjekter = $state<Project[]>([]);
  let sok = $state('');
  let sokefelt = $state<HTMLInputElement>();
  let hjelp = $state<HTMLDialogElement>();
  let overskrift = $state<HTMLHeadingElement>();

  const sistAapnetId = $derived(lesSistAapnet(data.user?.id));
  const visSok = $derived(prosjekter.length >= SOK_FRA);
  const grupper = $derived(grupperProsjekter(prosjekter, sistAapnetId, visSok ? sok : ''));

  const lenke = (p: Project) => resolve('/[prosjektId]', { prosjektId: encodeURIComponent(p.id) });

  async function hent() {
    tilstand = 'laster';
    try {
      const liste = await listProjects();
      if (liste.length === 1) {
        await goto(lenke(liste[0]), { replace: true });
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
    const treff = grupper.aktive[0] ?? grupper.inaktive[0];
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

  // Knappen forsvinner mens listen hentes, så fokus går til overskriften.
  async function provIgjen() {
    await hent();
    overskrift?.focus();
  }
</script>

<svelte:head><title>Velg prosjekt – Termino</title></svelte:head>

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
          {#if sistAapnet && !prosjekt.is_active}<span class="merke">Inaktivt</span>{/if}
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

<div class="termino side">
  <Topplinje bruker={data.user} />

  <main>
    <article>
      <header>
        <img
          class="banner"
          src={fjord1100}
          srcset="{fjord1100} 1100w, {fjord2172} 2172w"
          sizes="(max-width: 800px) 100vw, 760px"
          width="2172"
          height="724"
          alt=""
        />
        <h1 bind:this={overskrift} tabindex="-1">Velg prosjekt</h1>
        <p aria-live="polite">
          {tilstand === 'klar' ? antallTekst(grupper.treff, prosjekter.length, grupper.soker) : ''}
        </p>
      </header>
      {#if tilstand === 'klar'}<div class="venter"><Venterad /></div>{/if}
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
          {#if grupper.inaktive.length > 0}
            <h2 class="gruppe">Inaktive</h2>
            <ul class="rader">
              {#each grupper.inaktive as r (r.prosjekt.id)}{@render rad(r)}{/each}
            </ul>
          {/if}
        {/if}

        {#if tilstand === 'feil'}
          <div class="lastefeilen">
            <Lastefeil
              tittel="Prosjektene kunne ikke hentes"
              forklaring="Kontroller tilkoblingen og prøv igjen."
              onproevIgjen={provIgjen}
              ramme={false}
            />
          </div>
        {/if}
        <div class="tilstand" role="status">
          {#if tilstand === 'laster'}
            <h2>Henter prosjekter …</h2>
          {:else if tilstand === 'feil'}{:else if prosjekter.length === 0}
            <h2>Ingen prosjekter ennå</h2>
            <p>Du har foreløpig ingen prosjekter i Termino med denne kontoen.</p>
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
    display: flow-root;
    min-height: 100dvh;
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 15px;
    line-height: 1.5;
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
    --kant: 30px;
    padding-bottom: 4px;
  }
  /* Utsnittet følger `.termino-banner` i pakken: 5 : 1 på brede flater og 3 : 1 på mobil. */
  .banner {
    display: block;
    width: 100%;
    height: auto;
    margin-bottom: 24px;
    aspect-ratio: 5 / 1;
    object-fit: cover;
    object-position: center 62%;
  }
  header h1,
  header p {
    padding-inline: var(--kant);
  }
  h1 {
    outline: none;
    font-size: 30px;
    font-weight: 700;
    letter-spacing: -0.8px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  header p {
    margin-top: 6px;
    color: var(--ink-3);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  .venter {
    --venterad-kant: 30px;
    margin-top: var(--spacing-4);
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
  .lastefeilen {
    --lastefeil-luft: var(--spacing-3) 0;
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
    font-weight: 700;
    letter-spacing: var(--sperring-20);
  }
  dialog p {
    margin: var(--spacing-3) 0 var(--spacing-6);
    color: var(--ink-2);
  }

  @media (max-width: 600px) {
    main {
      width: calc(100% - 24px);
      margin: 20px auto;
    }
    header {
      --kant: 15px;
    }
    .banner {
      margin-bottom: 16px;
      aspect-ratio: 3 / 1;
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
