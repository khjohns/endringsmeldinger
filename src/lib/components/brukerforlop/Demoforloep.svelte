<script lang="ts">
  /**
   * Et brukerforløp i Varden (#1330, #1331), med en journal i minnet fra kontrollpunktet.
   * Panelet velger kontrollpunkt og side, og starter forløpet på nytt. Visningen lages på
   * nytt når siden byttes, som når en annen bruker åpner saken. Med `panel` lik `false`
   * vises saken uten panelet, til en brukertest. Sporet saken åpner i og datoen i panelet:
   * G-12 og G-11 i BF-46. Et forløp med flere saker (#3057) åpner saken i `sak`, og «Knyttet til»
   * lenker til de andre sakene i forløpet med `sakslenke`.
   */
  import { ChevronRight } from 'lucide-svelte';
  import NySak from '#lib/components/varden/NySak.svelte';
  import Vardensak from '#lib/components/varden/Vardensak.svelte';
  import { NYSAK } from '#lib/components/varden/tekster/index.ts';
  import SegmentedControl from '#lib/components/primitives/SegmentedControl.svelte';
  import {
    DEMOKONTRAKT,
    demomerking,
    DEMOPROSJEKT,
    lagDemosak,
    type Demosak,
    type Startjournal,
  } from '#lib/kjernesak/demosak.ts';
  import { medVarsleneIKravet, sendMedVarslene } from '#lib/kjernesak/varsleneikravet.ts';
  import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
  import { dato } from '#lib/components/varden/tekster/format.ts';
  import { dokumenterI, lesJournal } from '#kjerne/format/leser.ts';
  import { KJERNE } from '#kjerne/versjon.ts';
  import type { Part, Spor } from '#kjerne/typer.ts';

  let {
    forloep,
    punkt,
    Skjema = NySak,
    panel = true,
    varsleneIKravet = false,
    onpunkt,
    onstart,
    nySakLenke,
    sak,
    sakslenke,
    saksliste = '/demo',
  }: {
    forloep: Startjournal;
    punkt: string;
    /** Saken i forløpet som åpnes, ellers forløpets egen sak (#3057). */
    sak?: string;
    /** Lenken til en annen sak i forløpet, fra «Knyttet til» (#3057). */
    sakslenke?: (sakId: string) => string;
    /** Siden «Saker» fører til, over sakstittelen. */
    saksliste?: string;
    Skjema?: typeof NySak;
    panel?: boolean;
    /** Prøver kravet med varslene gitt før (#3224). */
    varsleneIKravet?: boolean;
    onpunkt: (punkt: string) => void;
    /** Kalles med saken hver gang forløpet starter, så en test kan lese journalen. */
    onstart?: (demosak: Demosak, kjernesak: Kjernesak) => void;
    /** Skjemaet for ny sak i demoruta, som lenkene til ny sak i Varden fører til (BF-05). */
    nySakLenke?: string;
  } = $props();

  const HANDLING: Record<string, string> = {
    krav: 'sender kravet',
    brev: 'svarer på kravet',
    revisjon: 'reviderer svaret',
    aksept: 'godtar svaret',
    trekk: 'trekker kravet',
    korrigering: 'korrigerer datoen',
    utstede_endringsordre: 'sender endringsordren',
  };

  const kontrollpunkt = $derived(forloep.kontrollpunkter.find((p) => p.id === punkt)!);
  const neste = $derived(kontrollpunkt.neste);
  /** Siden som handler i neste steg, så forløpet kan fortsette uten å bytte side. */
  const startside = (): Part => kontrollpunkt.part ?? neste?.part ?? 'TE';

  type Kjernesak = ReturnType<typeof lagKjernesak>;

  function kjernesakFor(demosak: Demosak): Kjernesak {
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: DEMOPROSJEKT,
      part: demosak.part,
      hent: demosak.hent,
      send: varsleneIKravet ? sendMedVarslene(demosak) : demosak.send,
      lastOppVedlegg: demosak.lastOppVedlegg,
    });
    void kjernesak.last();
    return varsleneIKravet ? medVarsleneIKravet(kjernesak, demosak) : kjernesak;
  }

  /** G-12 i BF-46. En aksept eller et trekk har sporet til kravet eller svaret det gjelder. */
  function sisteSpor(demosak: Demosak): Spor | undefined {
    const sporFor: Record<string, Spor> = {};
    let spor: Spor | undefined;
    for (const d of dokumenterI(lesJournal(demosak.journal(), KJERNE.leserformat))) {
      for (const k of [...d.krav, ...d.svar]) sporFor[k.id] = spor = k.spor;
      for (const u of d.utsagn)
        if (u.art === 'aksept' || u.art === 'trekk') spor = sporFor[u.gjelder] ?? spor;
    }
    return spor;
  }

  const med = (demosak: Demosak) => ({
    demosak,
    kjernesak: kjernesakFor(demosak),
    spor: sisteSpor(demosak),
  });

  // Et forløp som oppretter saken (BF-05), starter med skjemaet for ny sak (KT-U11).
  let utenSak = $state(false);
  let kvittering = $state<string | undefined>(undefined);

  function aapne() {
    const demosak = lagDemosak(forloep, punkt, startside(), sak);
    utenSak = demosak.journal().length === 0;
    kvittering = undefined;
    const aapnet = med(demosak);
    onstart?.(demosak, aapnet.kjernesak);
    return aapnet;
  }

  let aapen = $state.raw(aapne());
  // Neste steg og forståelsen gjelder bare saken slik den er ved kontrollpunktet.
  const versjon = $derived(utenSak ? 0 : aapen.kjernesak.versjon);
  const vedPunktet = $derived(versjon === aapen.demosak.versjonVedPunktet);
  let omstarter = $state(0);

  // Klokka i demoen, som brevkontrollen lager teksten med (U-9 og G-11 i BF-46).
  const iDag = $derived((void versjon, aapen.demosak.klokke()));

  function byttSide(part: Part) {
    if (part === aapen.demosak.part) return;
    aapen.demosak.part = part;
    kvittering = undefined;
    aapen = med(aapen.demosak);
  }

  function opprettet() {
    utenSak = false;
    aapen = med(aapen.demosak);
    kvittering = NYSAK.kvittering;
  }

  function avbrutt() {
    startPaaNytt();
    kvittering = NYSAK.avbrutt;
  }

  function startPaaNytt() {
    aapen = aapne();
    omstarter++;
  }
</script>

<svelte:head><title>{forloep.id} — demo av brukerforløpet</title></svelte:head>

{#key omstarter + ':' + aapen.demosak.part}
  {#if utenSak}
    <Vardensak kjernesak={aapen.kjernesak} kontrakt={DEMOKONTRAKT} {kvittering}>
      {#snippet nySak(onpanel)}
        <Skjema
          {onpanel}
          sakId={aapen.demosak.sakId}
          send={aapen.demosak.opprett}
          hentMerking={async () => demomerking(aapen.demosak.part)}
          vedleggForNySak={aapen.demosak.vedleggForNySak}
          onsendt={opprettet}
          onavbrutt={avbrutt}
        />
      {/snippet}
    </Vardensak>
  {:else}
    <Vardensak
      kjernesak={aapen.kjernesak}
      kontrakt={DEMOKONTRAKT}
      {kvittering}
      spor={aapen.spor}
      endringsordre={kontrollpunkt.endringsordre}
      {saksliste}
      {nySakLenke}
      oppslag={forloep.saker?.length ? aapen.demosak.oppslag : undefined}
      {sakslenke}
    />
  {/if}
{/key}

{#if panel}
  <aside class="demopanel termino" aria-label="Demo av brukerforløpet">
    <details>
      <summary><ChevronRight size={16} aria-hidden="true" />Demo · {forloep.id}</summary>
      <div class="innhold">
        <p class="tittel">{forloep.tittel}</p>
        <p class="merknad">Ingenting sendes. Journalen ligger i minnet i nettleseren.</p>
        <p class="felt">
          <span class="etikett">Dagens dato i demoen</span>
          {dato(iDag)}
        </p>

        <label class="felt">
          <span class="etikett">Start fra kontrollpunktet</span>
          <select value={punkt} onchange={(e) => onpunkt(e.currentTarget.value)}>
            {#each forloep.kontrollpunkter as p (p.id)}
              <option value={p.id}>{p.beskrivelse}</option>
            {/each}
          </select>
        </label>

        <!-- Skjemaet for ny sak sendes av TE (BF-05), så siden byttes først når saken finnes. -->
        {#if !utenSak}
          <div class="felt">
            <span class="etikett">Du handler som</span>
            <SegmentedControl
              value={aapen.demosak.part}
              label="Du handler som"
              options={[
                { id: 'TE', label: 'TE' },
                { id: 'BH', label: 'BH' },
              ]}
              onchange={byttSide}
            />
          </div>
        {/if}

        {#if versjon !== null && !vedPunktet}
          <p class="neste">
            Saken er endret etter kontrollpunktet. «Start på nytt» går tilbake til det.
          </p>
        {:else if vedPunktet && neste}
          <p class="neste">
            Neste steg i forløpet: {neste.part}
            {HANDLING[neste.handling] ?? neste.handling}.
          </p>
        {/if}

        {#if vedPunktet && kontrollpunkt.forstaaelse.length}
          <details class="forstaaelse">
            <summary
              ><ChevronRight size={16} aria-hidden="true" />Det brukeren skal forstå her</summary
            >
            <ul>
              {#each kontrollpunkt.forstaaelse as linje (linje)}<li>{linje}</li>{/each}
            </ul>
          </details>
        {/if}

        <button type="button" class="knapp" onclick={startPaaNytt}>Start på nytt</button>
      </div>
    </details>
  </aside>
{/if}

<style>
  /* Lukket som standard, nederst til venstre, der det dekker minst av saken. */
  .demopanel {
    position: fixed;
    max-height: calc(100vh - 2 * var(--spacing-4));
    overflow: auto;
    left: var(--spacing-4);
    bottom: var(--spacing-4);
    z-index: 30;
    max-width: calc(100vw - 2 * var(--spacing-4));
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
    box-shadow: var(--overlay-shadow-sm);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 14px;
    line-height: 1.5;
  }
  /* I Varden fyller den lukkede knappen bunnen av venstrepanelet (300 px) og dekker merket der helt. */
  @media (min-width: 1024px) {
    .demopanel {
      width: calc(300px - 2 * var(--spacing-4));
    }
  }
  .demopanel:has(> details[open]) {
    width: 340px;
  }
  .demopanel > details > summary {
    padding: var(--spacing-2) var(--spacing-3);
    min-height: 40px;
    display: flex;
    align-items: center;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
  }
  .innhold {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
    padding: 0 var(--spacing-3) var(--spacing-3);
  }
  .tittel {
    font-weight: 600;
  }
  .merknad,
  .neste {
    color: var(--ink-2);
  }
  .felt {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
  }
  .etikett {
    font-weight: 500;
    color: var(--ink-2);
  }
  select {
    min-height: 40px;
    padding: 0 var(--spacing-2);
    background: var(--surface);
    color: var(--ink);
    border: var(--control-border);
    border-radius: var(--radius-sm);
    font: inherit;
  }
  .forstaaelse summary {
    min-height: 40px;
    display: flex;
    align-items: center;
    font-weight: 500;
    cursor: pointer;
  }
  summary {
    gap: var(--spacing-1);
    list-style: none;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary :global(svg) {
    flex-shrink: 0;
    transition: transform 150ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  details[open] > summary :global(svg) {
    transform: rotate(90deg);
  }
  @media (prefers-reduced-motion: reduce) {
    summary :global(svg) {
      transition: none;
    }
  }
  .forstaaelse ul {
    padding-left: var(--spacing-4);
    list-style: disc;
    color: var(--ink-2);
  }
  .knapp {
    align-self: flex-start;
    min-height: 40px;
    padding: 0 var(--spacing-3);
    background: var(--surface);
    color: var(--ink);
    border: var(--control-border);
    border-radius: var(--radius-sm);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }
  .knapp:hover,
  select:hover {
    border-color: var(--ink-3);
  }
  .knapp:hover {
    background: var(--surface-inset);
  }
  .knapp:active {
    background: var(--surface-selected);
  }
  select:focus-visible,
  summary:focus-visible,
  .knapp:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
</style>
