<!--
  Filvalget i Varden (F-7 i BF-05, #1037): nettleserens filvelger, som i skissen, med
  filene lastet opp etter hvert som de velges. Skjemaet for ny sak bruker det for vedleggene
  før saken finnes, og det skal også brukes for dokumentet med et varsel som alt er sendt
  (VS-U38, OV-U79). Grensen `lastOpp` gir vedlegget fra mellomlageret, så brevet binder det.
-->
<script lang="ts">
  import Feltetikett from './Feltetikett.svelte';
  import Knapp from './Knapp.svelte';
  import { NYSAK } from './tekster';
  import type { Kjernevedlegg, Opplastingsstatus, VedleggForNySak } from './nysak';
  import { STOERSTE_VEDLEGG } from './vedlegg';

  let {
    id,
    etikett,
    hjelp,
    grense,
    vedlegg = $bindable([]),
    laster = $bindable(false),
    status,
    feil = null,
    valgfri = false,
  }: {
    id: string;
    etikett: string;
    /** Vedlegget kan stå tomt, og labelen har «Valgfri» til høyre. */
    valgfri?: boolean;
    hjelp: string;
    grense: VedleggForNySak;
    vedlegg?: Kjernevedlegg[];
    /** Sann mens en fil lastes opp, så skjemaet kan vente med brevet. */
    laster?: boolean;
    /** Statusen når den hører til utkastet, så den står når skjemaet åpnes igjen. */
    status?: Opplastingsstatus;
    /** Feilen skjemaet viser ved feltet. */
    feil?: string | null;
  } = $props();

  let velger: HTMLInputElement;
  const egenStatus = $state<Opplastingsstatus>({ venter: [], feil: [] });
  const opplastingen = $derived(status ?? egenStatus);
  const feilene = $derived([...(feil ? [feil] : []), ...opplastingen.feil]);

  const stoerrelse = (b: number) =>
    b < 1024 * 1024
      ? `${Math.max(1, Math.round(b / 1024))} kB`
      : `${(b / 1024 / 1024).toLocaleString('nb-NO', { maximumFractionDigits: 1 })} MB`;

  async function velg(e: Event & { currentTarget: HTMLInputElement }) {
    const filer = [...(e.currentTarget.files ?? [])];
    e.currentTarget.value = '';
    // Utkastet kan forkastes og et nytt åpnes underveis. Alle filene hører til utkastet de er valgt i.
    const til = grense;
    const o = opplastingen;
    o.feil = [];
    for (const fil of filer) {
      if (fil.size > STOERSTE_VEDLEGG) {
        o.feil = [...o.feil, NYSAK.forStorFil(fil.name)];
        continue;
      }
      o.venter = [...o.venter, fil.name];
      laster = true;
      try {
        const lastet = await til.lastOpp(fil);
        vedlegg = [...vedlegg, lastet];
      } catch (f) {
        const melding = f instanceof Error ? f.message : String(f);
        o.feil = [...o.feil, NYSAK.vedleggFeilet(fil.name, melding)];
      } finally {
        o.venter = o.venter.filter((n, i) => i !== o.venter.indexOf(fil.name));
        laster = o.venter.length > 0;
      }
    }
  }

  async function fjern(v: Kjernevedlegg) {
    vedlegg = vedlegg.filter((x) => x.vedlegg_id !== v.vedlegg_id);
    // Knappen forsvinner med raden, så fokus går tilbake til velgeren.
    velger.focus();
    // Et vedlegg som ikke slettes, blir liggende ubundet i mellomlageret og ved ikke brevet.
    await grense.slett(v.vedlegg_id).catch(() => {});
  }
</script>

<div class="felt">
  <Feltetikett for={id} id={`${id}-etikett`} {valgfri}>{etikett}</Feltetikett>
  <p class="hjelp" id={`${id}-hjelp`}>{hjelp}</p>
  <!-- Nettleserens tekst («Ingen fil valgt») sier ikke hva som er lastet opp, så knappen er
       bildet under den gjennomsiktige velgeren, og lista under viser filene. -->
  <div class="velger">
    <!-- Navnet har også knappeteksten, så den som styrer med tale, kan si «Velg filer». -->
    <input
      bind:this={velger}
      {id}
      type="file"
      multiple
      aria-labelledby={`${id}-etikett ${id}-velg`}
      aria-invalid={feilene.length ? 'true' : undefined}
      aria-describedby={`${id}-hjelp${feilene.length ? ` ${id}-feil` : ''}`}
      onchange={velg}
    />
    <span class="velg" id={`${id}-velg`} aria-hidden="true">{NYSAK.velgFiler}</span>
  </div>
  <!-- Lista er levende, så en skjermleser får vite når en fil er lastet opp. Lista og feilene
       står i én rute i rutenettet, så de tomme beholderne ikke gir ekstra avstand. -->
  <div class="status">
    <div aria-live="polite">
      {#if vedlegg.length || opplastingen.venter.length}
        <ul class="filer">
          {#each vedlegg as v (v.vedlegg_id)}
            <li>
              <span class="navn">{v.filnavn}</span>
              {#if v.stoerrelse}<span class="stoerrelse">{stoerrelse(v.stoerrelse)}</span>{/if}
              <Knapp
                variant="lenke"
                aria-label={NYSAK.fjernVedleggNavn(v.filnavn)}
                onclick={() => fjern(v)}
              >
                {NYSAK.fjernVedlegg}
              </Knapp>
            </li>
          {/each}
          {#each opplastingen.venter as navn, i (`${navn}-${i}`)}
            <li class="venter">{NYSAK.lasterOpp(navn)}</li>
          {/each}
        </ul>
      {/if}
    </div>
    <div id={`${id}-feil`} aria-live="polite">
      {#each feilene as f, i (i)}
        <p class="feil">{f}</p>
      {/each}
    </div>
  </div>
</div>

<style>
  .felt {
    display: grid;
    gap: var(--spacing-2);
  }
  .hjelp {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  .velger {
    position: relative;
    justify-self: start;
  }
  /* Velgeren er skjult, men tar fokus og tastetrykk; knappen under viser fokuset. */
  input {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    opacity: 0;
    cursor: pointer;
  }
  .velg {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 var(--spacing-5);
    border: 1.5px solid var(--ink);
    border-radius: var(--r-knapp);
    background: var(--surface);
    color: var(--ink);
    font-weight: 500;
    transition: background-color 150ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  .velger:hover .velg {
    background: var(--surface-inset);
  }
  input:focus-visible + .velg {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  input[aria-invalid='true'] + .velg {
    border-color: var(--danger);
  }
  .status {
    display: grid;
  }
  .filer {
    display: grid;
    margin: 0 0 var(--spacing-2);
    padding: 0;
    list-style: none;
    border-top: var(--rule);
  }
  .filer li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    column-gap: var(--spacing-3);
    min-height: 44px;
    border-bottom: var(--rule);
  }
  .navn {
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  .stoerrelse {
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .venter {
    color: var(--ink-3);
  }
  .feil {
    margin: 0;
    color: var(--danger);
    font-size: 14px;
    font-weight: 500;
  }
</style>
