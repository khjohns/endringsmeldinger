<!--
  Oppføringen som er valgt i brevtråden, ved siden av tråden (U-16 i BF-44 og BF-49): brevet slik
  det ble sendt, eller registreringene av korrespondanse lagt til. I høyre kolonne står arket fast
  og ruller i vinduet, med plassen blant oppføringene i tråden, pilene, PDF-nedlastingen og
  fullskjerm over. Under 1181 px står det samme i raden. Ved siden av et skjema har verktøylinja
  «Lukk brevet» ytterst til høyre (#3066).
-->
<script lang="ts">
  import { ChevronLeft, ChevronRight, Download, Maximize, Minimize, X } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import Brev from './Brev.svelte';
  import Sendtstempel from './Sendtstempel.svelte';
  import type { Journalrad } from '#kjerne/typer.ts';
  import { sendtBrevhode, type Brevet } from './lesing';
  import { MOTTATT, REGISTRERT, SKJEMA, TRAADEN, brevtittel, dato } from './tekster';

  let {
    brev,
    journal,
    iRaden = false,
    lesbare = [],
    onles,
    hentPdf,
    registreringene,
    verktoy,
    id,
    onlukk,
  }: {
    brev: Brevet;
    journal: Journalrad[];
    iRaden?: boolean;
    /** Oppføringene i tråden som vises, i rekkefølgen i journalen. Pilene går gjennom dem. */
    lesbare?: readonly Brevet[];
    /** Registreringene av korrespondanse lagt til, som ikke har brevtekst. */
    registreringene?: Snippet<[Brevet, boolean]>;
    /** Datohandlingen ved brevet, som lenke i verktøylinja over arket (#3087). */
    verktoy?: Snippet<[Brevet]>;
    onles?: (id: string) => void;
    hentPdf?: (id: string) => Promise<Blob>;
    /** ID-en lenken som åpnet brevet, viser til med `aria-controls`. */
    id?: string;
    /** Ved siden av et skjema: «Lukk brevet» i verktøylinja (#3066). */
    onlukk?: () => void;
  } = $props();

  let panel = $state<HTMLElement>();
  let full = $state(false);
  const visning = $derived(full ? TRAADEN.avslutt : TRAADEN.fullskjerm);
  let henter = $state(false);
  /** Feilen gjelder brevet den kom for, og står ikke under et annet brev leseren går til. */
  let feilen = $state<{ id: string; tekst: string } | null>(null);
  const feil = $derived(feilen?.id === brev.id ? feilen.tekst : '');
  const indeks = $derived(lesbare.findIndex((b) => b.id === brev.id));
  const forrige = $derived(indeks > 0 ? lesbare[indeks - 1] : undefined);
  const neste = $derived(indeks >= 0 ? lesbare[indeks + 1] : undefined);
  const hode = $derived(sendtBrevhode(brev, journal));
  const plass = $derived(
    indeks < 0
      ? {
          nummer: brev.nummer === null ? TRAADEN.brevet : TRAADEN.nummer(brev.nummer),
          teller: '',
        }
      : REGISTRERT.plass(brev, indeks + 1, lesbare.length)
  );
  // Ved siden av et skjema har panelet ikke registreringene, og et brev uten tekst sier det (#3066).
  const utenTekst = $derived(!brev.avsnitt && !registreringene);
  const harVedlegg = $derived(
    brev.vedlegg.length > 0 || brev.ogsaaLagtTil.some((o) => o.vedlegg.length)
  );
  const navn = $derived(
    brev.avsnitt ? TRAADEN.brevetSomSendt(brev) : REGISTRERT.arket(TRAADEN.hva(brev))
  );

  function gaaTil(b: Brevet | undefined) {
    if (b) onles?.(b.id);
  }

  async function fullskjerm() {
    const valgt = brev.id;
    feilen = null;
    try {
      if (full) await document.exitFullscreen();
      else await panel?.requestFullscreen();
    } catch {
      feilen = { id: valgt, tekst: TRAADEN.feilSkjerm };
    }
  }

  async function lastNed() {
    if (!hentPdf || henter) return;
    const valgt = brev;
    henter = true;
    feilen = null;
    try {
      const fil = await hentPdf(valgt.id);
      const lenke = document.createElement('a');
      lenke.href = URL.createObjectURL(fil);
      lenke.download = `${valgt.merking ?? TRAADEN.brevet}.pdf`;
      lenke.click();
      setTimeout(() => URL.revokeObjectURL(lenke.href), 30000);
    } catch {
      feilen = { id: valgt.id, tekst: TRAADEN.feilPdf };
    } finally {
      henter = false;
    }
  }
</script>

<svelte:document onfullscreenchange={() => (full = document.fullscreenElement === panel)} />

{#if brev.avsnitt || registreringene || onlukk}
  <section
    bind:this={panel}
    {id}
    class="brevpanel"
    class:iRaden
    aria-label={iRaden ? navn : brev.avsnitt ? TRAADEN.brevet : REGISTRERT.kolonnen}
  >
    <!-- Ved siden av et skjema har også raden verktøylinja, så pilene og «Lukk brevet» står i alle
      bredder (#3066). -->
    {#if !iRaden || onlukk}
      <div class="hode">
        <div class="plass">
          <h2 aria-live="polite">
            {plass.nummer}{plass.teller ? ' ' : ''}{#if plass.teller}<span class="teller"
                >{plass.teller}</span
              >{/if}
          </h2>
          {#if brev.avsnitt}<Sendtstempel sendt={brev.registrert} dempet />{/if}
        </div>
        {#if verktoy}<span class="verktoy">{@render verktoy(brev)}</span>{/if}
        <button
          type="button"
          aria-label={REGISTRERT.forrige}
          title={REGISTRERT.forrige}
          aria-disabled={!forrige}
          onclick={() => gaaTil(forrige)}><ChevronLeft /></button
        >
        <button
          type="button"
          aria-label={REGISTRERT.neste}
          title={REGISTRERT.neste}
          aria-disabled={!neste}
          onclick={() => gaaTil(neste)}><ChevronRight /></button
        >
        {#if brev.avsnitt}{@render nedlasting()}{/if}
        <button type="button" aria-label={visning} title={visning} onclick={fullskjerm}>
          {#if full}<Minimize />{:else}<Maximize />{/if}
        </button>
        {#if onlukk}
          <button type="button" class="lukk" onclick={onlukk}><X />{SKJEMA.lukkBrevet}</button>
        {/if}
      </div>
    {:else if verktoy}
      <div class="verktoy">{@render verktoy(brev)}</div>
    {/if}
    {#key brev.id}
      <!-- Arket ruller, så det kan få fokus med tastaturet og har et navn (WCAG 2.1.1, 4.1.2). -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        class="ark"
        role={iRaden ? undefined : 'region'}
        aria-label={iRaden ? undefined : navn}
        tabindex={iRaden ? undefined : 0}
        data-brevpanel={brev.id}
      >
        {#if utenTekst}
          <p class="utenTekst">{harVedlegg ? REGISTRERT.utenTekst : SKJEMA.utenTekst}</p>
        {:else if !brev.avsnitt}
          {@render registreringene?.(brev, iRaden)}
        {:else}
          <Brev
            avsender={brev.avsender}
            brevhode={hode}
            rammetekst={brev.rammetekst}
            blankettramme={brev.blankettramme}
            merking={brev.merking}
            deresRef={brev.deresRef}
            dato={dato(brev.registrert)}
            tittel={brevtittel(brev)}
            avsnitt={brev.avsnitt}
            ramme={iRaden ? 'rad' : 'rullende'}
          />
        {/if}
      </div>
    {/key}
    <!-- I raden står «Sendt herfra» under arket. Ved siden av tråden står stempelet i verktøylinja. -->
    {#if brev.avsnitt}
      {#if iRaden && !onlukk}
        <footer>
          {MOTTATT.sendt(brev.registrert)}{#if hentPdf}{@render nedlasting()}{/if}
        </footer>
      {/if}
    {:else if !utenTekst && harVedlegg}
      <footer>{REGISTRERT.utenTekst}</footer>
    {/if}
    {#if feil}<p role="alert">{feil}</p>{/if}
  </section>
{/if}

{#snippet nedlasting()}
  <button
    type="button"
    disabled={!hentPdf || henter}
    aria-label={TRAADEN.lastNed}
    title={hentPdf ? TRAADEN.lastNed : TRAADEN.utenPdf}
    onclick={lastNed}><Download /></button
  >
{/snippet}

<style>
  .brevpanel {
    position: sticky;
    top: var(--spacing-4);
    max-height: calc(100dvh - 2 * var(--spacing-4));
    display: flex;
    flex-direction: column;
    color: var(--ink-2);
  }
  .brevpanel:fullscreen {
    background: var(--canvas);
    max-height: none;
    --fullskjerm-ark: calc(var(--varden-ark) + var(--spacing-8));
    padding: var(--spacing-4) max(var(--spacing-4), calc((100vw - var(--fullskjerm-ark)) / 2));
  }
  .brevpanel:fullscreen .ark {
    --varden-ark: var(--fullskjerm-ark);
  }
  .ark {
    overflow: auto;
    box-shadow: var(--overlay-shadow-sm);
  }
  .ark:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .hode,
  footer {
    display: flex;
    align-items: center;
    flex: none;
    gap: var(--spacing-1);
  }
  .hode {
    margin: calc(-1 * var(--spacing-2)) 0 var(--spacing-2);
  }
  /* Over 1180 px står bare brevnummeret synlig, og telleren for skjermleseren (#3088). */
  @media (min-width: 1181px) {
    .teller {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
    }
  }
  /* Stempelet står ved plassen i tråden, og knappene til høyre (LV-U102). */
  .verktoy {
    display: flex;
    align-items: center;
    font-size: 14px;
  }
  .verktoy:empty {
    display: none;
  }
  /* I raden står lenken med samme innrykk som linja under arket. */
  div.verktoy {
    padding: var(--spacing-2) var(--spacing-4);
  }
  .plass {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-1) var(--spacing-2);
    min-width: 0;
    margin-right: auto;
  }
  h2 {
    font-size: 14px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  button {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    background: none;
    border: 0;
    border-radius: var(--r-felt);
    color: inherit;
    cursor: pointer;
  }
  button :global(svg) {
    width: 16px;
    height: 16px;
    stroke-width: 1.6;
  }
  button:hover:enabled:not([aria-disabled='true']) {
    background: var(--surface);
    color: var(--brand);
  }
  .hode button {
    flex: none;
  }
  .utenTekst {
    margin: 0;
    padding: var(--spacing-6);
    background: var(--surface);
    font-size: 14px;
  }
  .lukk {
    white-space: nowrap;
    display: inline-flex;
    gap: var(--spacing-1);
    width: auto;
    margin-left: var(--spacing-2);
    padding: 0 var(--spacing-3);
    border: var(--rule);
    background: var(--surface);
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    color: var(--ink);
  }
  button:disabled,
  button[aria-disabled='true'] {
    opacity: 0.45;
    cursor: default;
  }
  footer {
    justify-content: space-between;
    padding-top: var(--spacing-3);
    font-size: 12px;
  }
  [role='alert'] {
    color: var(--danger);
    font-size: 14px;
  }
  .brevpanel.iRaden {
    position: static;
    max-height: none;
    background: var(--surface);
  }
  .iRaden .ark {
    overflow: visible;
    box-shadow: none;
  }
  .iRaden footer {
    padding: var(--spacing-2) var(--spacing-4);
    background: var(--surface-inset);
  }
</style>
