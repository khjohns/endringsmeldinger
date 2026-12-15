<!--
  Topplinja i Solfar, etter prototypen `docs/design/prototyper/solfar/index.html`: kombinasjonsmerket,
  prosjektet med `ArrowLeftRight` til prosjektvelgeren når siden hører til et prosjekt, og
  brukermenyen (#2966 valg 6, #2967 valg 2). Den er lik på alle sidene med innlogging (#2987,
  #2992).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ArrowLeftRight, ChevronDown } from 'lucide-svelte';
  import { resolve } from '$app/paths';
  import { logout } from '#lib/api/auth.ts';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import Solfarsymbol from '#lib/components/varden/Solfarsymbol.svelte';
  import { OM_SOLFAR_STI } from '#lib/components/om-varden/sti.ts';
  import { initialer, TOPPLINJA } from '#lib/components/varden/tekster/index.ts';
  import { meldInnBrukermenyen } from './brukermenyen.svelte.ts';

  let {
    bruker = null,
    prosjekt = null,
    handlinger,
    toppkant = true,
  }: {
    bruker?: { name?: string; email?: string } | null;
    /**
     * Prosjektet siden hører til. Lenken går til prosjektvelgeren. Uten lenke, når brukeren har
     * ett prosjekt, står navnet uten pil (#2987 valg 2).
     */
    prosjekt?: { navn: string; href?: string | null } | null;
    /** Lenkene som gjelder hele siden, foran brukermenyen. */
    handlinger?: Snippet;
    /** Den grønne kanten øverst. Skallet i saken har sin egen, over panelet og topplinja. */
    toppkant?: boolean;
  } = $props();

  $effect(() => {
    if (bruker) return meldInnBrukermenyen();
  });

  let menyAapen = $state(false);
  let loggerUt = $state(false);
  let utloggingsfeil = $state('');
  let menyknapp = $state<HTMLButtonElement>();
  let meny = $state<HTMLElement>();

  const brukernavn = $derived(bruker?.name?.trim() || bruker?.email || '');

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

  function escapeTast(e: KeyboardEvent) {
    if (e.key === 'Escape' && menyAapen) lukkMeny(true);
  }

  async function loggUt() {
    loggerUt = true;
    utloggingsfeil = '';
    try {
      await logout();
    } catch {
      utloggingsfeil = TOPPLINJA.utloggingsfeil;
      loggerUt = false;
    }
  }
</script>

<svelte:document onclick={klikkUtenfor} onkeydown={escapeTast} />

{#if toppkant}<div class="toppkant" aria-hidden="true"></div>{/if}
<nav aria-label={TOPPLINJA.merkenavn} onfocusout={fokusUt}>
  <div class="rad">
    <a class="merkenavn" href={resolve('/')}><Solfarsymbol storrelse={26} />{TOPPLINJA.merkenavn}</a
    >
    {#if prosjekt?.href}
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
      <a class="prosjekt" href={prosjekt.href}>
        <span class="prosjektnavn">{prosjekt.navn}</span><span class="visually-hidden"
          >{TOPPLINJA.byttProsjekt}</span
        >
        <ArrowLeftRight size={16} aria-hidden="true" />
      </a>
    {:else if prosjekt}
      <span class="prosjekt"><span class="prosjektnavn">{prosjekt.navn}</span></span>
    {/if}
    {#if handlinger}<div class="handlinger">{@render handlinger()}</div>{/if}
    {#if bruker}
      <button
        bind:this={menyknapp}
        class="bruker"
        type="button"
        aria-expanded={menyAapen}
        aria-controls="brukermeny"
        onclick={() => (menyAapen = !menyAapen)}
      >
        <span class="initialer">{initialer(brukernavn)}</span>
        <span class="visually-hidden">{TOPPLINJA.brukermenyFor}</span>
        <span class="brukernavn">{brukernavn}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div bind:this={meny} id="brukermeny" class="meny" hidden={!menyAapen}>
        <p class="menynavn">{brukernavn}</p>
        <p class="kilde">{TOPPLINJA.kilde}</p>
        <div class="menyvalg">
          <Knapp variant="lenke" iFlukt href={resolve(OM_SOLFAR_STI)}>{TOPPLINJA.omSolfar}</Knapp>
          <Knapp variant="lenke" iFlukt opptatt={loggerUt} onclick={loggUt}
            >{TOPPLINJA.loggUt}</Knapp
          >
        </div>
        {#if utloggingsfeil}<p class="feil" role="alert">{utloggingsfeil}</p>{/if}
      </div>
    {/if}
  </div>
</nav>

<style>
  .toppkant {
    height: 3px;
    background: var(--brand);
  }
  nav {
    position: relative;
    z-index: 2;
    container: topplinja / inline-size;
    /* I saken følger kanten arbeidet under, så merket står over overskriftene (system.md, «Én
       venstreakse i arbeidet»). */
    padding: 0 var(--topplinje-kant, clamp(20px, 4vw, 72px));
    background: var(--surface);
    border-bottom: var(--rule);
    font-size: 15px;
    line-height: 1.5;
  }
  .rad {
    display: flex;
    align-items: center;
    gap: var(--spacing-4);
    min-height: 60px;
  }
  /* Kombinasjonsmerket (system.md, «Merket er Solfar»). */
  .merkenavn {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--spacing-2);
    margin-right: auto;
    color: var(--brand);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.025em;
    text-decoration: none;
  }
  /* Prosjektet står etter en loddrett skillelinje, ikke «/» (#2967 valg 2). */
  .merkenavn:has(+ .prosjekt) {
    margin-right: 0;
  }
  .prosjekt {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    min-height: 44px;
    margin: 0 auto 0 var(--spacing-2);
    padding-left: var(--spacing-6);
    border-left: var(--rule);
    color: var(--ink);
    font-weight: 500;
    text-decoration: none;
  }
  .prosjekt :global(svg),
  .bruker :global(svg) {
    flex: none;
  }
  .prosjekt :global(svg) {
    color: var(--ink-2);
  }
  .prosjektnavn {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  a.prosjekt:hover .prosjektnavn {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .handlinger {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--spacing-6);
    font-size: 14px;
  }
  .bruker {
    display: flex;
    flex: none;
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
    top: calc(100% - 4px);
    right: clamp(20px, 4vw, 72px);
    min-width: 220px;
    padding: var(--spacing-4);
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
    box-shadow: var(--meny-skygge);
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
  .prosjekt:focus-visible,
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

  /* Handlingene får en egen rad når de ikke får plass ved prosjektet og brukermenyen. */
  @container topplinja (max-width: 960px) {
    .rad:has(.handlinger) {
      flex-wrap: wrap;
      padding-block: var(--spacing-2);
    }
    .handlinger {
      order: 1;
      flex-basis: 100%;
    }
    /* Et langt prosjektnavn krymper med ellipse i stedet for å bryte raden (#2992). */
    .rad:has(.handlinger) .prosjekt {
      flex: 1 1 0;
      max-width: max-content;
    }
  }
  @media (max-width: 760px) {
    .prosjekt {
      gap: 5px;
      margin-left: 0;
      padding-left: var(--spacing-3);
      font-size: 14px;
    }
    .brukernavn {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  @media (max-width: 600px) {
    nav {
      padding: 0 var(--topplinje-kant, var(--spacing-4));
    }
    .rad {
      gap: var(--spacing-3);
      min-height: 58px;
    }
    .merkenavn {
      font-size: 18px;
    }
    .merkenavn :global(svg) {
      width: 24px;
      height: 24px;
    }
    .meny {
      right: var(--spacing-4);
    }
  }
  @media (max-width: 370px) {
    .prosjekt {
      font-size: 12px;
    }
  }
</style>
