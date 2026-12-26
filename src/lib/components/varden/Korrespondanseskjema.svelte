<!--
  Et dokument partene har skrevet eller sagt utenfor løsningen, lagt til i saken (OV-U79, OV-U150
  punkt 2): det ble sendt, hvem som har sagt det, og hva det gjelder. Dokumentet endrer ikke
  utfallet. Kjernen avviser det den ikke godtar.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Part, Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Knapp from './Knapp.svelte';
  import Korrespondansen from './Korrespondansen.svelte';
  import Manglene from './Manglene.svelte';
  import { SMAL, medietreff } from './medie.svelte';
  import Panelramme from './Panelramme.svelte';
  import Sammekorrespondanse from './Sammekorrespondanse.svelte';
  import Sendeknapp from './Sendeknapp.svelte';
  import Utkaststempel from './Utkaststempel.svelte';
  import Knapperad from './Knapperad.svelte';
  import { sendeflyt } from './sendeflyt.svelte';
  import Valgfri from './Valgfri.svelte';
  import {
    dokumentasjonen,
    lagttilmangler,
    tomtLagtTil,
    type Lagttilvalg,
  } from './korrespondansen';
  import { brevet } from './lesing';
  import { fraLista, type Mangel } from './mangler';
  import { vedleggskart, type VedleggForNySak } from './nysak';
  import { KORRESPONDANSEN, LEGG_TIL, SPORNAVN } from './tekster';

  let {
    kjernesak,
    grense,
    u,
    spor,
    valg = $bindable(tomtLagtTil(spor)),
    onlagttil,
    onavbryt,
  }: {
    kjernesak: Kjernesakkontekst;
    /** Grensen for vedleggene i utkastet (`utkastvedlegg`). */
    grense: VedleggForNySak;
    u: Utledning;
    /** Sporet skjemaet er åpnet fra. */
    spor: Spor;
    valg?: Lagttilvalg;
    /** Dokumentet er lagt til. */
    onlagttil: () => void;
    onavbryt: () => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  // U-12: dokumentet dette legges til på nytt i stedet for.
  const retter = $derived(
    valg.korrespondanse.retter ? brevet(u, valg.korrespondanse.retter) : null
  );
  const feltene = $derived(lagttilmangler(valg));
  const mangler = $derived(
    Object.entries(feltene).map(
      ([felt, tekst]): Mangel => ({ felt: id(felt), post: null, tekst: tekst! })
    )
  );
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  const feil = (felt: string): string | null =>
    flyt.forsoekt ? ((feltene as Record<string, string | undefined>)[felt] ?? null) : null;
  let oppsummering = $state<HTMLElement | null>(null);

  async function send() {
    if (!flyt.kontroller(mangler.length ? () => oppsummering : null) || !valg.avsender) return;
    const ferdig = onlagttil;
    const kommando = dokumentasjonen(valg, valg.avsender);
    const vedlegg = vedleggskart(valg.korrespondanse.vedlegg);
    if (await flyt.leggTil(kommando, vedlegg, LEGG_TIL.ikkeLagtTilFeil)) ferdig();
  }

  const smal = medietreff(SMAL);

  function gaaTil(m: Mangel, e: MouseEvent) {
    e.preventDefault();
    const felt = document.getElementById(m.felt);
    if (felt instanceof HTMLFieldSetElement) fraLista(felt);
    felt?.focus();
  }
</script>

<!-- Registrering er ikke sending: ingen stegviser og ingen hilsen, og stempelet sier at
     korrespondansen ikke er lagt til (#2947). -->
<Arbeidsflate>
  {#snippet hoved()}
    <form
      class="kort skjema"
      aria-labelledby={id('tittel')}
      novalidate
      onsubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <header>
        <div class="tittelrad">
          <h2 id={id('tittel')} tabindex="-1">
            {retter ? LEGG_TIL.tittelPaaNytt : LEGG_TIL.tittel}
          </h2>
          {#if smal.treff}<Utkaststempel tekst={LEGG_TIL.utkast} />{/if}
        </div>
        <p class="dempet">{retter ? LEGG_TIL.paaNytt(retter) : LEGG_TIL.vurderes}</p>
      </header>

      {#if flyt.forsoekt && mangler.length}
        <Manglene tittel={LEGG_TIL.mangler} {mangler} ongaa={gaaTil} bind:element={oppsummering} />
      {/if}

      <div class="innhold">
        <Korrespondansen {id} bind:valg={valg.korrespondanse} {feil} {grense} hva="korrespondanse">
          {#snippet etterTypen()}
            <Knapperad
              navn={id('avsender')}
              spoersmaal={LEGG_TIL.avsenderen}
              valg={LEGG_TIL.avsendere}
              bind:verdi={() => valg.avsender, (p: Part | null) => (valg.avsender = p)}
              feil={feil('avsender')}
            />
            <Sammekorrespondanse
              navn={id('samme')}
              {u}
              part={kjernesak.part}
              avsender={valg.avsender}
              bind:valg={valg.korrespondanse}
            />
          {/snippet}
          {#snippet foerBeskrivelsen()}
            <fieldset class="gruppe" aria-describedby={id('gjelder-hjelp')}>
              <legend><Valgfri>{LEGG_TIL.gjelder}</Valgfri></legend>
              <p class="dempet" id={id('gjelder-hjelp')}>{LEGG_TIL.gjelderHjelp}</p>
              {#each ['forhold', 'vederlag', 'frist'] as const as s (s)}
                <label class:valgt={valg.spor.includes(s)}>
                  <input type="checkbox" value={s} bind:group={valg.spor} />
                  {SPORNAVN[s]}
                </label>
              {/each}
            </fieldset>
          {/snippet}
        </Korrespondansen>
      </div>
    </form>
  {/snippet}

  {#snippet hoeyre()}
    <Panelramme fast stegene={false} merke={LEGG_TIL.utkast}>
      <div class="handling">
        {#snippet knapprad(knappen: Snippet)}
          <div class="knapper">
            {@render knappen()}
            <Knapp variant="lenke" onclick={onavbryt}>{LEGG_TIL.avbryt}</Knapp>
          </div>
        {/snippet}
        <Sendeknapp {flyt} onclick={send} opptatt={kjernesak.sender} ramme={knapprad}
          >{LEGG_TIL.leggTil}</Sendeknapp
        >
      </div>
    </Panelramme>
  {/snippet}
</Arbeidsflate>

<style>
  /* Skjemaet står uten egen ramme, med tittelen som i de andre skjemaene, og panelrammen har
     kanten og luften (`Panelramme`). */
  header {
    display: grid;
    gap: var(--spacing-2);
  }
  .tittelrad {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    column-gap: var(--spacing-4);
  }
  h2 {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
    font-size: 24px;
    font-weight: 700;
    line-height: 1.3;
  }
  h2:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  @media (min-width: 1181px) {
    h2 {
      font-size: 27px;
    }
  }
  .innhold {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-5);
    padding: var(--spacing-6) 0;
  }
  .gruppe {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
    border: 0;
    padding: 0;
    margin: 0;
  }
  .gruppe legend {
    width: 100%;
    font-weight: 600;
    margin-bottom: var(--spacing-1);
  }
  /* Samme høyde og flate som valgkortene i `Valg`, så målet er stort nok (WCAG 2.5.5). */
  .gruppe label {
    display: flex;
    align-items: center;
    gap: var(--spacing-3);
    width: fit-content;
    min-height: 48px;
    padding: 0 var(--spacing-4);
    border-radius: var(--r-felt);
    cursor: pointer;
  }
  .gruppe label.valgt {
    background: var(--surface-selected);
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
    text-wrap: pretty;
  }
  /* Hindringen under raden har fokusramme, så den trenger luft til knappen. */
  .handling {
    display: grid;
    gap: var(--spacing-4);
  }
  .knapper {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-2) var(--spacing-5);
  }
</style>
