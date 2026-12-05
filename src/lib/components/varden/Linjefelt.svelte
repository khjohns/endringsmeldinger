<!--
  Et felt i skjemaene med labelen over, hjelpeteksten under labelen, feltet med enheten og
  feilmeldingen under (system.md, «Feltene står under hverandre», #1925). Feltet har én linje,
  for et tall eller en kort tekst. Et tall står til høyre med like brede sifre; `bredde` gir et
  kort felt eller et tekstfelt i full bredde. Med enheten «kr» grupperes sifrene med mellomrom når
  feltet mister fokus, som «100 000», så markøren ikke flytter seg mens parten skriver (#2708).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Felt, { beskrevetAv } from './Felt.svelte';
  import { lesKroner, visKroner } from '#lib/utils/belop.ts';

  let {
    id,
    etikett,
    hjelp = null,
    enhet,
    bredde,
    inputmode,
    verdi = $bindable(),
    feil = null,
    foran = [],
    etter = [],
    paakrevd = false,
    inaktiv = false,
    valgfri = false,
    oninput,
    children,
  }: {
    id: string;
    etikett: string;
    hjelp?: string | null;
    /** Enheten etter verdien, som «dager» eller «kr». */
    enhet?: string;
    /** «tall» står til høyre med like brede sifre. «tekst» har full bredde. */
    bredde: 'tall' | 'kort' | 'tekst';
    inputmode?: 'numeric' | 'decimal';
    verdi: string;
    feil?: string | null;
    /** ID-ene til tekst som beskriver feltet, foran hjelpeteksten. */
    foran?: readonly string[];
    /** ID-ene til tekst som beskriver feltet, etter hjelpeteksten og før feilen. */
    etter?: readonly string[];
    paakrevd?: boolean;
    inaktiv?: boolean;
    /** Feltet kan stå tomt, og labelen har «Valgfri» til høyre. */
    valgfri?: boolean;
    oninput?: () => void;
    /** Tekst under feltet og feilmeldingen. */
    children?: Snippet;
  } = $props();

  // Et beløp som ikke kan leses, står som parten skrev det, med feilmeldingen fra skjemaet. Det
  // gjør også et beløp med flere sifre enn et tall holder nøyaktig, så det ikke rundes av (OV-U58).
  function grupper() {
    if (enhet !== 'kr') return;
    const lest = lesKroner(verdi);
    if (
      'verdi' in lest &&
      lest.verdi !== undefined &&
      Number.isSafeInteger(Math.round(lest.verdi * 100))
    )
      verdi = visKroner(lest.verdi);
  }
</script>

<Felt {id} {etikett} {hjelp} {feil} {valgfri} under={children}>
  <span
    class="inndata feltramme"
    data-feltfeil={feil ? '' : undefined}
    class:tall={bredde === 'tall'}
    class:kort={bredde === 'kort'}
  >
    <input
      {id}
      {inputmode}
      bind:value={verdi}
      aria-describedby={beskrevetAv(id, hjelp, feil, foran, etter)}
      aria-invalid={feil ? 'true' : undefined}
      aria-required={paakrevd ? 'true' : undefined}
      disabled={inaktiv}
      {oninput}
      onblur={grupper}
    />
    {#if enhet}<span class="enhet" aria-hidden="true">{enhet}</span>{/if}
  </span>
</Felt>

<style>
  .inndata {
    position: relative;
    display: inline-flex;
    align-items: stretch;
    width: 100%;
    max-width: 100%;
    border: var(--control-border);
    border-radius: var(--r-felt);
    background: var(--surface);
    /* Feltet og enheten holder seg innenfor de runde hjørnene. */
    overflow: hidden;
  }
  .inndata.tall {
    width: 220px;
  }
  .inndata.kort {
    width: 140px;
  }
  .inndata:hover:has(:where(input:enabled)) {
    border-color: var(--ink-3);
  }
  .inndata:has(input:disabled) {
    background: var(--surface-inset);
    color: var(--ink-4);
  }
  input:disabled {
    color: var(--ink-4);
    cursor: not-allowed;
  }
  .inndata:focus-within {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  input {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 0 var(--spacing-3);
    border: 0;
    font: 16px var(--font-sans);
    color: var(--ink);
    background: transparent;
    outline: none;
  }
  .tall input {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .enhet {
    display: flex;
    align-items: center;
    padding: 0 var(--spacing-3);
    border-left: var(--rule);
    background: var(--surface-inset);
    color: var(--ink-3);
  }
  /* Den indre linja står over feltet, så en bakgrunn i feltet ikke dekker den, som ved
     autofyll i Chrome (#2150). */
  .inndata[data-feltfeil]::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: calc(var(--r-felt) - 1px);
    box-shadow: var(--felt-feilskygge);
    pointer-events: none;
  }
</style>
