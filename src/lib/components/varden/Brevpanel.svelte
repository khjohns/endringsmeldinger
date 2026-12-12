<script lang="ts">
  import { ChevronLeft, ChevronRight, Download, Maximize, Minimize } from 'lucide-svelte';
  import Brev from './Brev.svelte';
  import type { Journalrad } from '#kjerne/typer.ts';
  import { sendtBrevhode, type Brevet } from './lesing';
  import { MOTTATT, TRAADEN, brevtittel, dato } from './tekster';

  let {
    brev,
    journal,
    iRaden = false,
    lesbare = [],
    onles,
    hentPdf,
  }: {
    brev: Brevet;
    journal: Journalrad[];
    iRaden?: boolean;
    lesbare?: readonly Brevet[];
    onles?: (id: string) => void;
    hentPdf?: (id: string) => Promise<Blob>;
  } = $props();

  let panel = $state<HTMLElement>();
  let full = $state(false);
  const visning = $derived(full ? TRAADEN.avslutt : TRAADEN.fullskjerm);
  let henter = $state(false);
  let feil = $state('');
  const indeks = $derived(lesbare.findIndex((b) => b.id === brev.id));
  const forrige = $derived(indeks > 0 ? lesbare[indeks - 1] : undefined);
  const neste = $derived(indeks >= 0 ? lesbare[indeks + 1] : undefined);
  const hode = $derived(sendtBrevhode(brev, journal));
  const plass = $derived.by(() => {
    if (indeks < 0) return brev.nummer === null ? TRAADEN.brevet : TRAADEN.nummer(brev.nummer);
    if (brev.nummer !== null && lesbare.some((b, i) => b.nummer !== i + 1))
      return TRAADEN.plassISporet(brev.nummer, indeks + 1, lesbare.length);
    return TRAADEN.plass(indeks + 1, lesbare.length);
  });

  async function fullskjerm() {
    feil = '';
    try {
      if (full) await document.exitFullscreen();
      else await panel?.requestFullscreen();
    } catch {
      feil = TRAADEN.feilSkjerm;
    }
  }

  async function lastNed() {
    if (!hentPdf || henter) return;
    const valgt = brev;
    henter = true;
    feil = '';
    try {
      const fil = await hentPdf(valgt.id);
      const lenke = document.createElement('a');
      lenke.href = URL.createObjectURL(fil);
      lenke.download = `${valgt.merking ?? TRAADEN.brevet}.pdf`;
      lenke.click();
      setTimeout(() => URL.revokeObjectURL(lenke.href), 30000);
    } catch {
      if (valgt.id === brev.id) feil = TRAADEN.feilPdf;
    } finally {
      henter = false;
    }
  }
</script>

<svelte:document onfullscreenchange={() => (full = document.fullscreenElement === panel)} />

{#if brev.avsnitt}
  <section
    bind:this={panel}
    class="brevpanel"
    class:iRaden
    aria-label={iRaden ? TRAADEN.brevetSomSendt(brev) : TRAADEN.brevet}
  >
    {#if !iRaden}
      <div class="hode">
        <h2 aria-live="polite">{plass}</h2>
        <button
          type="button"
          aria-label={TRAADEN.forrigeBrev}
          title={TRAADEN.forrigeBrev}
          aria-disabled={!forrige}
          onclick={() => {
            if (forrige) {
              feil = '';
              onles?.(forrige.id);
            }
          }}><ChevronLeft /></button
        >
        <button
          type="button"
          aria-label={TRAADEN.nesteBrev}
          title={TRAADEN.nesteBrev}
          aria-disabled={!neste}
          onclick={() => {
            if (neste) {
              feil = '';
              onles?.(neste.id);
            }
          }}><ChevronRight /></button
        >
        {@render nedlasting()}
        <button type="button" aria-label={visning} title={visning} onclick={fullskjerm}>
          {#if full}<Minimize />{:else}<Maximize />{/if}
        </button>
      </div>
    {/if}
    {#key brev.id}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="ark" tabindex={iRaden ? undefined : 0} data-brevpanel={brev.id}>
        <Brev
          avsender={brev.avsender}
          brevhode={hode}
          rammetekst={brev.rammetekst}
          merking={brev.merking}
          deresRef={brev.deresRef}
          dato={dato(brev.registrert)}
          tittel={brevtittel(brev)}
          avsnitt={brev.avsnitt}
          sendt={brev.registrert}
          ramme={iRaden ? 'rad' : 'rullende'}
        />
      </div>
    {/key}
    <footer>
      {MOTTATT.sendt(brev.registrert)}{#if iRaden && hentPdf}{@render nedlasting()}{/if}
    </footer>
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
    padding: var(--spacing-4) max(var(--spacing-4), calc((100vw - 790px) / 2));
    --varden-ark: 790px;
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
    margin: -8px 0 10px;
  }
  h2 {
    margin-right: auto;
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
    width: 17px;
    height: 17px;
    stroke-width: 1.6;
  }
  button:hover:enabled:not([aria-disabled='true']) {
    background: var(--surface);
    color: var(--brand);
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
