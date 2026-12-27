<!--
  Et dokument lagt til i saken (OV-U150 punkt 2): filen, når det ble sendt eller sagt, og punktene med
  hvem som har sagt noe, hva det er, hva det gjelder og hva det svarer på. Dokumentet endrer ikke
  utfallet. Kjernen avviser det den ikke godtar.
-->
<script lang="ts">
  import { Plus } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import type { Part, Punktart, Spor, Varselhjemmel } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import { parteneI } from './avsendere';
  import Knapp from './Knapp.svelte';
  import Korrespondansen from './Korrespondansen.svelte';
  import Manglene from './Manglene.svelte';
  import { SMAL, medietreff } from './medie.svelte';
  import Nedtrekk from './Nedtrekk.svelte';
  import Panelramme from './Panelramme.svelte';
  import Sammekorrespondanse from './Sammekorrespondanse.svelte';
  import Sendeknapp from './Sendeknapp.svelte';
  import Utkaststempel from './Utkaststempel.svelte';
  import Knapperad from './Knapperad.svelte';
  import { sendeflyt } from './sendeflyt.svelte';
  import Valg from './Valg.svelte';
  import {
    dokumentkommandoen,
    henvisningen,
    kanBesvares,
    lagttilmangler,
    nyttPunkt,
    punktfeltet,
    tomtLagtTil,
    type Lagttilvalg,
    type Punktvalg,
  } from './korrespondansen';
  import { brevene, brevet } from './lesing';
  import { fokuser, fraLista, type Mangel } from './mangler';
  import { vedleggskart, type VedleggForNySak } from './nysak';
  import { INNLEGGET, LEGG_TIL } from './tekster';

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
  const manglene = $derived(lagttilmangler(valg));
  const mangler = $derived(
    manglene.map(([felt, tekst]): Mangel => ({ felt: id(felt), post: null, tekst }))
  );
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  const feil = (felt: string): string | null =>
    flyt.forsoekt ? (manglene.find(([f]) => f === felt)?.[1] ?? null) : null;
  let oppsummering = $state<HTMLElement | null>(null);

  async function send() {
    if (!flyt.kontroller(mangler.length ? () => oppsummering : null)) return;
    const ferdig = onlagttil;
    const kommando = dokumentkommandoen(valg);
    const vedlegg = vedleggskart(valg.korrespondanse.vedlegg);
    if (await flyt.leggTil(kommando, vedlegg, LEGG_TIL.ikkeLagtTilFeil)) ferdig();
  }

  const flere = $derived(valg.punkter.length > 1);
  const alle = $derived(brevene(u));
  // Nyeste først, som i tråden.
  const svarvalgene = (p: Punktvalg) =>
    kanBesvares(alle, p.avsender, {
      retter: valg.korrespondanse.retter,
      valgt: p.svarerPaa,
    }).toReversed();

  async function leggTilPunkt() {
    const nytt = nyttPunkt(spor, valg.punkter);
    valg.punkter = [...valg.punkter, nytt];
    await fokuser(() => document.getElementById(id(punktfeltet('tittel', nytt.noekkel))));
  }
  async function fjernPunkt(p: Punktvalg) {
    valg.punkter = valg.punkter.filter((x) => x.noekkel !== p.noekkel);
    await fokuser(() => document.getElementById(id('legg-til-punkt')));
  }

  const smal = medietreff(SMAL);

  function gaaTil(m: Mangel, e: MouseEvent) {
    e.preventDefault();
    const felt = document.getElementById(m.felt);
    if (felt instanceof HTMLFieldSetElement) fraLista(felt);
    felt?.focus();
  }
</script>

{#snippet punktet(p: Punktvalg, i: number)}
  {@const felt = (f: Parameters<typeof punktfeltet>[0]) => punktfeltet(f, p.noekkel)}
  {@const svarvalg = svarvalgene(p)}
  <div
    class="punkt"
    class:flere
    role={flere ? 'group' : undefined}
    aria-labelledby={flere ? id(felt('tittel')) : undefined}
  >
    {#if flere}
      <div class="punkthode">
        <h3 id={id(felt('tittel'))} tabindex="-1">{LEGG_TIL.punkt(i + 1)}</h3>
        <Knapp
          variant="lenke"
          kompakt
          dempet
          aria-label={LEGG_TIL.fjernPunktNavn(i + 1)}
          onclick={() => fjernPunkt(p)}>{LEGG_TIL.fjernPunkt}</Knapp
        >
      </div>
    {/if}
    <Knapperad
      navn={id(felt('avsender'))}
      spoersmaal={LEGG_TIL.avsenderen}
      valg={LEGG_TIL.avsendere}
      bind:verdi={
        () => p.avsender,
        (v: Part | null) => {
          // Det punktet svarer på, er sagt av den andre parten.
          if (v !== p.avsender) p.svarerPaa = null;
          p.avsender = v;
        }
      }
      feil={feil(felt('avsender'))}
    />
    <Nedtrekk
      id={id(felt('art'))}
      etikett={LEGG_TIL.arten}
      valg={LEGG_TIL.arter}
      tomt={LEGG_TIL.velg}
      paakrevd
      bind:verdi={() => p.art ?? '', (v) => (p.art = (v || null) as Punktart | null)}
      feil={feil(felt('art'))}
    />
    {#if p.art === 'varsel'}
      <Valg
        navn={id(felt('hjemmel'))}
        spoersmaal={LEGG_TIL.varselet}
        valg={LEGG_TIL.varsler}
        stablet
        lett
        bind:verdi={() => p.hjemmel, (v: Varselhjemmel | null) => (p.hjemmel = v)}
        feil={feil(felt('hjemmel'))}
      />
    {:else}
      <Valg
        navn={id(felt('spor'))}
        spoersmaal={LEGG_TIL.gjelder}
        valg={LEGG_TIL.gjelderValg}
        stablet
        lett
        bind:verdi={() => p.spor, (v) => v && (p.spor = v)}
      />
    {/if}
    {#if svarvalg.length}
      <Nedtrekk
        id={id(felt('svarer-paa'))}
        etikett={LEGG_TIL.svarerPaa}
        valgfri
        valg={svarvalg.map((b) => ({ verdi: b.id, tekst: INNLEGGET.brevvalg(b) }))}
        tomt={LEGG_TIL.ikkeOppgitt}
        bind:verdi={
          () => p.svarerPaa?.hendelse ?? '',
          (v) => {
            const b = svarvalg.find((x) => x.id === v);
            if (v !== (p.svarerPaa?.hendelse ?? '')) p.svarerPaa = b ? henvisningen(b) : null;
          }
        }
      />
    {/if}
  </div>
{/snippet}

<!-- Registrering er ikke sending: ingen stegviser og ingen hilsen, og stempelet sier at
     dokumentet ikke er lagt til (#2947). -->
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
        <p class="dempet">{retter ? LEGG_TIL.paaNytt(retter) : LEGG_TIL.dokumentasjon}</p>
      </header>

      {#if flyt.forsoekt && mangler.length}
        <Manglene tittel={LEGG_TIL.mangler} {mangler} ongaa={gaaTil} bind:element={oppsummering} />
      {/if}

      <div class="innhold">
        <Korrespondansen {id} bind:valg={valg.korrespondanse} {feil} {grense} hva="korrespondanse">
          {#snippet foerBeskrivelsen()}
            <div class="punkter">
              {#each valg.punkter as p, i (p.noekkel)}
                {@render punktet(p, i)}
              {/each}
              <div>
                <Knapp variant="lenke" kompakt id={id('legg-til-punkt')} onclick={leggTilPunkt}
                  ><Plus size={16} aria-hidden="true" />{LEGG_TIL.leggTilPunkt}</Knapp
                >
                <p class="dempet">{LEGG_TIL.leggTilPunktHjelp}</p>
              </div>
            </div>
            <Sammekorrespondanse
              navn={id('samme')}
              {u}
              part={kjernesak.part}
              avsendere={parteneI(valg.punkter)}
              bind:valg={valg.korrespondanse}
            />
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
  .punkter,
  .punkt {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
  }
  /* Flere punkter skilles med en linje, som postene i kravskjemaene. */
  .punkt.flere:not(:first-child) {
    padding-top: var(--spacing-4);
    border-top: var(--rule);
  }
  .punkthode {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--spacing-1) var(--spacing-4);
  }
  h3 {
    font-size: 16px;
    font-weight: 700;
  }
  h3:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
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
