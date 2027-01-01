<!--
  Kravene om vederlagsjustering og fristforlengelse i saken (#1449, kriterium 3), som treet i
  prototypen `grunnlagsoversikt.html`: forholdet med svaret øverst, og under det hvert krav med
  betegnelsen i MM-U30, det TE krevde og det byggherren svarte, med vilkåret og brevet, og hvorfor
  svaret er subsidiært til forholdet (vedtaket 05.10). «Åpne» fører til kravet.
-->
<script lang="ts">
  import {
    betingelsenVedVisning,
    bortfalletISporet,
    erTrukket,
    iDokument,
    slikDenVises,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Betegnelse } from '#kjerne/utledning/visning.ts';
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { dager, kroner } from '#kjerne/frosset/tekst.ts';
  import { ChevronRight } from 'lucide-svelte';
  import type { Dagene } from './fristoversikt';
  import { endringsordrenFor, type EndringsordrenISaken } from './endringsordresvaret';
  import Endringsordrenavn from './Endringsordrenavn.svelte';
  import Fold from './Fold.svelte';
  import Knapp from './Knapp.svelte';
  import {
    brevForLinja,
    brevet,
    forholdetISaken,
    brevinnholdene,
    tilknyttetKrav,
    type Brevet,
    type TilknyttetKrav,
  } from './lesing';
  import { dokumentetSier } from './dokumentlista';
  import {
    BETEGNELSE,
    DOKUMENTENE,
    ENDRINGSORDREN,
    FORHOLDET,
    VEDERLAGET,
    FRISTEN,
    SPORNAVN,
    brevref,
    brevrefFra,
  } from './tekster';

  let {
    u,
    betegnelser,
    brev,
    endringsordren = null,
    onspor,
  }: {
    u: Utledning;
    betegnelser: Record<Spor, Betegnelse | null>;
    /** Brevene i saken (`brevene(u)`). */
    brev: Brevet[];
    endringsordren?: EndringsordrenISaken | null;
    /** Uten den står kravene uten lenke, som i komponentdemoen. */
    onspor?: (spor: Spor) => void;
  } = $props();
  /** Med det som er falt bort (OV-U144). Handlingene leser `u`. */
  const saken = $derived(slikDenVises(u));
  const uid = $props.id();
  const iEndringsordren = (spor: Spor) => endringsordrenFor(u, spor) === 'svaret';

  const kravene = $derived(
    (['vederlag', 'frist'] as const).flatMap((spor) => {
      const b = betegnelser[spor];
      const siste = brevForLinja(u, brev, spor);
      // Et spor uten varsel eller krav står også, uten brev (U-6 i BF-51, OV-U125).
      const tomt = b === 'ingen_varsel_eller_krav';
      const sier = dokumentetSier(u, spor, b);
      // Et krav bare endringsordren svarer på, har ingen betegnelse (MM-U30).
      return (b && (siste || tomt)) || iEndringsordren(spor)
        ? [
            {
              ...tilknyttetKrav(u, spor),
              betegnelse: sier ? DOKUMENTENE.sier[sier].betegnelse : b && BETEGNELSE[b],
              // Kravet eller påberopelsen er trukket, også når kravet falt bort med den.
              trukket: erTrukket(u, spor),
              fall: bortfalletISporet(u, spor),
              tomt,
              siste,
            },
          ]
        : [];
    })
  );
  const forholdssvaret = $derived.by(() => {
    const s = saken.spor.forhold.gjeldendeSvar;
    const b = s && brevet(u, s.dokument);
    const rader = s && brevinnholdene(u).get(s.dokument)?.standpunkter;
    return rader && b ? { rader, brev: b } : null;
  });
  const rot = $derived(
    FORHOLDET.forholdsrot(
      forholdetISaken(u)?.navn ?? FORHOLDET.utenNavn,
      // EO-U80: endringsordren er byggherrens nye svar på forholdet.
      iEndringsordren('forhold') ? null : forholdssvaret
    )
  );
  // Hvorfor svaret er, eller blir, subsidiært til forholdet. Et trukket krav og et spor uten krav
  // har ikke noe vilkår.
  function vilkaaret(k: (typeof kravene)[number]): string | null {
    if (k.trukket || k.tomt) return null;
    if (!k.svaret && iEndringsordren(k.spor)) return null;
    if (k.fall && !k.svaret) return null;
    if (k.fall?.art === 'godtatt_innsigelse' && k.spor !== 'frist') return null;
    if (k.svaret) {
      const betingelse = betingelsenVedVisning(u, k.spor);
      if (!betingelse) return null;
      if (iEndringsordren(k.spor)) return VEDERLAGET.tidligereBetinget(k.svaret.brev);
      if (betingelse === 'ubesvart' || !k.grunner.length) return VEDERLAGET.betinget;
    }
    if (!k.grunner.length) return null;
    return k.svaret
      ? FORHOLDET.gjelderHvis(k.grunner)
      : forholdssvaret && FORHOLDET.blirSubsidiaert(forholdssvaret.brev);
  }
  const tall = (spor: Spor, n: number | null) =>
    n === null ? FRISTEN.ikkeOppgitt : spor === 'frist' ? dager(n) : kroner(n);
  interface Rad {
    navn: string;
    verdi: string | null;
    under: boolean;
    /** Fristen er ikke i svaret (KA-U74). */
    dempet?: boolean;
  }
  /**
   * Dagene under «Byggherren» står per frist (KA-U74).
   */
  function svarradene(k: TilknyttetKrav): { hode: string | null; rader: Rad[] } {
    if (k.spor === 'vederlag') {
      const { godkjent, vilkaar, betingetAntall, vilkaarForAntallet } = k.svaret!;
      const rader: Rad[] = [];
      const verdi = godkjent === null ? null : kroner(godkjent);
      if (vilkaar.length)
        rader.push({ navn: VEDERLAGET.vilkaarVedSummen(vilkaar), verdi, under: true });
      if (betingetAntall)
        rader.push({
          navn: VEDERLAGET.lagetVilkaar(vilkaarForAntallet),
          verdi: FORHOLDET.utenFastBeloep(betingetAntall),
          under: true,
        });
      return { hode: vilkaar.length ? null : verdi, rader };
    }
    const rader = (d: Dagene) =>
      d.alternativer.map((a) => ({
        navn: FRISTEN.alternativ(a.ved, d.innsigelser),
        verdi: dager(a.dager),
        under: true,
      }));
    const svar = k.svaret!.dager;
    if (svar)
      return svar.alternativer.length === 1
        ? { hode: dager(svar.alternativer[0]!.dager), rader: [] }
        : { hode: null, rader: rader(svar) };
    return {
      hode: null,
      rader: k.frister.flatMap((f): Rad[] => {
        const navn = FRISTEN.fristnavn(f);
        if (!f.dager) return [{ navn, verdi: FORHOLDET.ikkeISvaret, under: false, dempet: true }];
        return f.dager.alternativer.length === 1
          ? [{ navn, verdi: dager(f.dager.alternativer[0]!.dager), under: false }]
          : [{ navn, verdi: null, under: false }, ...rader(f.dager)];
      }),
    };
  }
</script>

<!-- Skillet står med hardt mellomrom etter beløpet, så ingen linje begynner med «·». -->
{#snippet utenFast(n: number)}&nbsp;<span class="uten"
    ><span aria-hidden="true">·</span> {FORHOLDET.utenFastBeloep(n)}</span
  >{/snippet}

{#snippet radene(rader: Rad[])}
  {#if rader.length}
    <ul class="rader">
      {#each rader as r, i (i)}
        <li class:under={r.under}>
          <span class="rnavn">{r.navn}</span>
          {#if r.verdi}<span class:num={!r.dempet} class:dempet={r.dempet}>{r.verdi}</span>{/if}
        </li>
      {/each}
    </ul>
  {/if}
{/snippet}

<section class="kort" aria-labelledby={`${uid}-tittel`}>
  <Fold
    id={`${uid}-tittel`}
    nivaa={2}
    retning="hoeyre"
    status={FORHOLDET.tilknyttedeKilde(kravene.flatMap((k) => (k.tomt ? [] : [k.spor])))}
  >
    {#snippet tittel()}{FORHOLDET.tilknyttede}{/snippet}
    {#if kravene.length}
      <div class="tre">
        <p class="rot"><span class="ring" aria-hidden="true"></span>{rot}</p>
        <ul>
          {#each kravene as k (k.spor)}
            <li>
              <div class="kravhode">
                <div class="tittel">
                  <h3 class="navn">{SPORNAVN[k.spor]}</h3>
                  {#if k.betegnelse}<span class="merke">{k.betegnelse}</span>{/if}
                  <!-- Brevet kravet falt bort ved, og et brev lagt til som dokumentasjon i et spor uten varsel eller krav
                     (OV-U125, OV-U4). -->
                  {#if (k.trukket || k.fall || k.tomt) && k.siste}<span class="brev"
                      >{brevrefFra(k.siste, k.siste.avsender)}</span
                    >{/if}
                </div>
                {#if onspor}<Knapp
                    variant="lenke"
                    aria-label={FORHOLDET.aapneNavn(k.spor)}
                    onclick={() => onspor(k.spor)}
                    >{FORHOLDET.aapne}<ChevronRight size={16} aria-hidden="true" /></Knapp
                  >{/if}
              </div>
              {#if k.krevd}
                <div class="del">
                  <p class="delhode">
                    <span class="part">{FORHOLDET.krevd}</span>
                    <span class="brev">{brevref(k.krevd.brev)}</span>
                    {#if k.spor === 'vederlag' || !k.frister.length}<span class="verdi"
                        >{#if k.krevd.tall !== null}<span class="num"
                            >{tall(k.spor, k.krevd.tall)}</span
                          >{#if k.krevd.utenFast}{@render utenFast(
                              k.krevd.utenFast
                            )}{/if}{:else if k.spor === 'vederlag'}{FORHOLDET.ingenFastBeloep}{/if}</span
                      >{/if}
                  </p>
                  <!-- KA-U74: dagene står per frist og legges ikke sammen. -->
                  {#if k.spor === 'frist'}{@render radene(
                      k.frister.map((f) => ({
                        navn: FRISTEN.fristnavn(f),
                        verdi: dager(f.krevd),
                        under: false,
                      }))
                    )}{/if}
                </div>
              {/if}
              {#if !k.tomt}<div class="del">
                  {#if iEndringsordren(k.spor) || !k.svaret}
                    <p class="delhode">
                      <span class="part">{FORHOLDET.byggherren}</span>
                      <span class="verdi" class:dempet={!iEndringsordren(k.spor)}
                        >{#if iEndringsordren(k.spor)}<Endringsordrenavn
                            eo={endringsordren}
                            tekst={ENDRINGSORDREN.svarI}
                          />{:else}{iDokument(u, k.spor).svar
                            ? DOKUMENTENE.sier.besvart.betegnelse
                            : FORHOLDET.ikkeSvart}{/if}</span
                      >
                    </p>
                  {/if}
                  {#if k.svaret}
                    {@const s = svarradene(k)}
                    {@const antall = k.spor === 'vederlag' ? k.svaret.ubetingetAntall : 0}
                    <p class="delhode" class:tidligere={iEndringsordren(k.spor)}>
                      <span class="part"
                        >{iEndringsordren(k.spor)
                          ? FORHOLDET.tidligereSvar
                          : FORHOLDET.byggherren}</span
                      >
                      <span class="brev">{brevref(k.svaret.brev)}</span>
                      {#if s.hode || antall}<span class="verdi">
                          {#if s.hode}<span class="num">{s.hode}</span
                            >{#if antall}{@render utenFast(antall)}{/if}
                          {:else if k.spor === 'vederlag' && (k.svaret.godkjent !== null || k.svaret.betingetAntall)}{FORHOLDET.utenFastBeloep(
                              antall
                            )}
                          {:else}{FORHOLDET.ingenFastBeloep}{/if}</span
                        >{/if}
                    </p>
                    {@render radene(s.rader)}
                  {/if}
                </div>{/if}
              {#if vilkaaret(k)}<p class="vilkaar">{vilkaaret(k)}</p>{/if}
            </li>
          {/each}
        </ul>
      </div>
    {:else}
      <!-- KA-U51 punkt 4. -->
      <p class="tomt">
        {erTrukket(u, 'forhold') ? FORHOLDET.ingenKravTrukket : FORHOLDET.ingenKrav}
      </p>
    {/if}
  </Fold>
</section>

<style>
  .kort {
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
  }
  .kort > :global(.foldhode) {
    padding: var(--spacing-4) var(--spacing-5) var(--spacing-3);
  }
  .tre {
    padding: 0 var(--spacing-5) var(--spacing-5);
  }
  .rot {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
    font-size: 14px;
    color: var(--ink-3);
  }
  .ring {
    flex: none;
    width: 16px;
    height: 16px;
    border: 1.5px solid var(--rule-strong-color);
    border-radius: 50%;
    background: var(--surface);
  }
  .tre > ul {
    list-style: none;
    margin: 0 0 0 7px;
    padding: 0;
    border-left: 1px solid var(--rule-strong-color);
  }
  .tre > ul > li {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
    margin-left: var(--spacing-4);
    padding: var(--spacing-4) 0;
  }
  .tre > ul > li + li {
    border-top: var(--rule-subtle);
  }
  /* Grenen fra treet til kravet. */
  .tre > ul > li::before {
    content: '';
    position: absolute;
    left: calc(-1 * var(--spacing-4));
    top: calc(var(--spacing-4) + 0.75em);
    width: calc(var(--spacing-4) - var(--spacing-1));
    border-top: 1px solid var(--rule-strong-color);
  }
  .kravhode {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-3);
  }
  .kravhode .tittel {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-1) var(--spacing-3);
  }
  .kravhode > :global(.knapp) {
    flex: none;
  }
  .navn {
    font-size: 16px;
    font-weight: 600;
  }
  .merke {
    font-size: 12px;
    font-weight: 600;
    padding: 1px var(--spacing-2);
    border: 1px solid var(--rule-strong-color);
    border-radius: var(--r-merke);
  }
  .del {
    display: grid;
    gap: var(--spacing-1);
  }
  /* Parten og brevet til venstre, tallet til høyre, så tallene står under hverandre. */
  .delhode {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--spacing-1) var(--spacing-2);
  }
  .delhode .verdi {
    margin-left: auto;
    text-align: right;
  }
  /* Navnet brytes i sin kolonne, og tallet står fast til høyre på første linje. */
  .rader li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: baseline;
    gap: 0 var(--spacing-2);
  }
  .rader li > :last-child:not(.rnavn) {
    text-align: right;
    white-space: nowrap;
  }
  .part {
    font-weight: 600;
  }
  /* Svaret i brevet etter at endringsordren er det siste svaret (#3728). */
  .tidligere {
    color: var(--ink-2);
  }
  .tidligere .part {
    font-weight: 400;
  }
  .rader {
    display: grid;
    gap: var(--spacing-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .rader li.under {
    padding-left: var(--spacing-3);
    font-size: 14px;
    color: var(--ink-2);
  }
  .rnavn {
    min-width: 0;
  }
  .num {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .delhode .num {
    font-size: 16px;
  }
  .uten {
    color: var(--ink-2);
  }
  .brev,
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  .vilkaar {
    font-size: 14px;
    color: var(--ink-2);
  }
  .tomt {
    padding: var(--spacing-3) var(--spacing-5) var(--spacing-5);
    font-size: 14px;
    color: var(--ink-2);
  }
  :global(.sporlesing) .tre {
    padding-inline: 0;
  }
  :global(.sporlesing) .kort > :global(.foldhode) {
    padding-inline: 0;
    min-height: var(--varden-seksjonshode);
  }
  @media (min-width: 1181px) {
    :global(.sporlesing) .kort :global(.foldtittel) {
      font-size: 18px;
      font-weight: 700;
    }
  }
</style>
