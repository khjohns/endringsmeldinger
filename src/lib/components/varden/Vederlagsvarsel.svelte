<!--
  Skjemaet for varslene i vederlaget (BF-37, prototypen `varsler-i-ett-brev.html#varsler`, U-11 i
  BF-14), åpnet fra blokken «Varsler du kan sende» på siden for vederlagsjusteringen (svar 1 A i
  #2697). Varslene
  står som leselinjer, og én rad er åpen om gangen (`system.md`, «Én leselinje til du åpner»):
  varselet som synlige alternativer, arbeidet etter punkt 34.3.3 og 34.4 (U-3) og datoen etter punkt
  34.1.3 (U-1 i BF-48). Kjernen tilbyr
  bestemmelsene, lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { varsleneISporet } from '#lib/kjernesak/kontekst.svelte.ts';
  import { arbeidetI } from '#lib/kjernesak/vederlagskrav.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Brevskjema from './Brevskjema.svelte';
  import Knapp from './Knapp.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Skjematidslinje from './Skjematidslinje.svelte';
  import Varselrader from './Varselrader.svelte';
  import {
    brevet,
    brevene,
    forholdetISaken,
    sisteKunnskapsdatoen,
    kunnskapsdatoTilbudt,
  } from './lesing';
  import type { Mangel } from './mangler';
  import { sendelinjen } from './tidslinjelinjene';
  import { sendeflyt } from './sendeflyt.svelte';
  import {
    dagensDato,
    HODET,
    KRAVSKJEMA,
    KUNNSKAPSDATO,
    OPPGITT,
    VEDERLAGSVARSEL,
  } from './tekster';
  import { underlinjen } from './varselrader';
  import {
    manglerIVarslingen,
    tilbudteHjemler,
    VARSELHJEMLENE,
    varslingen,
    type Varselrad,
    type Vederlagsvarselhjemmel,
    type Varslingsvalg,
  } from './vederlagsvarsel';

  let {
    kjernesak,
    u,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
    onkunnskapsdato,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    valg: Varslingsvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
    /** TE endrer datoen etter § 34.1.3 i et eget brev (U-10 i BF-48). */
    onkunnskapsdato?: (varselet: string) => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;
  const iDag = dagensDato();

  const tilbudt = $derived(tilbudteHjemler(kjernesak.handlinger));
  const alleBrev = $derived(brevene(u));
  const paaberopelsen = $derived(
    alleBrev.find((b) => b.id === u.spor.forhold.gjeldendeKrav?.dokument) ?? null
  );
  const forholdet = $derived(forholdetISaken(u));
  // U-3, D-2: varslene som alt er gitt i saken, med brevet.
  const gitte = $derived(varsleneISporet(u, 'vederlag'));
  // U-10 og D-7 i BF-48: etter at datoen er oppgitt, står den fast i varselet, med veien til det egne
  // brevet (`kunnskapsdatoIVarselet` i kjernen).
  const sisteKunnskapsdato = $derived(sisteKunnskapsdatoen(u));
  const datoenStaarFast = $derived(!!sisteKunnskapsdato);
  const kunnskapsdatoVarselet = $derived(kunnskapsdatoTilbudt(kjernesak.tilbudte));

  // Den åpne raden: `null` er ingen. En ny rad åpnes.
  let aapen = $state<string | null>(null);

  const navnet = (r: Varselrad) => KRAVSKJEMA.varselnavn[r.hjemmel]!;
  const mangler: Mangel[] = $derived(
    manglerIVarslingen(valg, uid, navnet, iDag, tilbudt, kjernesak.kunnskapsdatoEtterBrevet)
  );
  const kommando = $derived(varslingen(valg));
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  const feil = (felt: string): string | null => flyt.feil(mangler.find((m) => m.felt === id(felt)));
  let oppsummering = $state<HTMLElement | null>(null);

  let radene = $state<Varselrader<Vederlagsvarselhjemmel> | null>(null);

  async function gaaTil(m: Mangel, e: Event) {
    if (aapen !== m.post) await radene?.gaaTil(m, e);
  }

  const punkter = $derived(
    valg.rader.map((r, i) => ({
      id: id(`rad-${r.noekkel}`),
      tittel: `${i + 1}. ${navnet(r)}`,
      // Det som står under navnet, er en setning, så den står under tittelen som i svarene.
      status: [],
      linjer: [{ tekst: underlinjen(r) ?? '', lag: null }],
    }))
  );
  // En rad i panelet åpner raden og flytter fokus dit, som «Endre» (#2944).
  function visRaden(radId: string) {
    const r = valg.rader.find((x) => id(`rad-${x.noekkel}`) === radId);
    if (r) void radene?.endre(r.noekkel);
  }
  // Datoene TE fyller ut, i tidslinja (U-2 i BF-48).
  const utfylt = $derived([
    ...valg.rader.flatMap((r) =>
      r.hjemmel === '34.1.3' && r.klarOver
        ? [
            {
              naar: r.klarOver,
              hva: OPPGITT.klar_over_utgiftene,
              kilde: VEDERLAGSVARSEL.oppgisIVarselet,
            },
          ]
        : []
    ),
    sendelinjen(VEDERLAGSVARSEL.sendes),
  ]);

  function seBrevet() {
    return flyt.send({
      mangler: mangler.length ? () => oppsummering : null,
      kommando,
      kanIkkeLages: KRAVSKJEMA.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({ kommando, ...brevet, virkninger: [VEDERLAGSVARSEL.virkning] }),
    });
  }
</script>

{#snippet fastDato()}
  <p class="dempet">{KUNNSKAPSDATO.fast(sisteKunnskapsdato)}</p>
  {#if kunnskapsdatoVarselet && onkunnskapsdato}
    <div>
      <Knapp variant="lenke" onclick={() => onkunnskapsdato(kunnskapsdatoVarselet)}
        >{KUNNSKAPSDATO.egetBrevLenke(sisteKunnskapsdato !== null)}</Knapp
      >
    </div>
  {/if}
{/snippet}

<Brevskjema
  id={id('tittel')}
  tittel={VEDERLAGSVARSEL.tittel}
  {kjernesak}
  {u}
  avsender="TE"
  spor={['vederlag']}
  oppfolging={paaberopelsen
    ? { linje: HODET.forholdet(forholdet?.navn ?? null, paaberopelsen), brev: paaberopelsen }
    : null}
  {flyt}
  {mangler}
  manglerTittel={KRAVSKJEMA.mangler}
  ongaa={gaaTil}
  bind:oppsummering
  forkastTekst={VEDERLAGSVARSEL.forkastTekst}
  {onforkast}
  knapp={{
    tekst: KRAVSKJEMA.seBrevet,
    onclick: seBrevet,
  }}
>
  {#snippet panel()}
    <Kravpunkter
      {punkter}
      tittel={VEDERLAGSVARSEL.panel}
      levende
      hjelp={punkter.length ? undefined : VEDERLAGSVARSEL.tomt}
      onpunkt={visRaden}
      aktiv={aapen ? id(`rad-${aapen}`) : null}
    />
  {/snippet}
  {#snippet tidslinje()}
    <Skjematidslinje {u} spor="vederlag" regler={kjernesak.regler} {utfylt} />
  {/snippet}

  <Spoersmaal anker={id('varslene')} id={id('varslene-tittel')} tittel={VEDERLAGSVARSEL.varslene}>
    <p class="intro">
      {VEDERLAGSVARSEL.radhjelp}
    </p>
    <Varselrader
      bind:this={radene}
      {id}
      bind:valg
      bind:aapen
      {tilbudt}
      rekkefoelge={VARSELHJEMLENE}
      sendes={iDag}
      {datoenStaarFast}
      sisteKunnskapsdato={!!sisteKunnskapsdato}
      {fastDato}
      klarOverHjelp={KUNNSKAPSDATO.hjelp}
      {feil}
    />
    {#if gitte.length}
      <ul class="gitte">
        {#each gitte as g (g.id)}
          <li>
            {VEDERLAGSVARSEL.gitt(
              KRAVSKJEMA.varselnavn[g.hjemmel] ?? g.hjemmel,
              brevet(u, g.dokument),
              arbeidetI(u, g.id)
            )}
          </li>
        {/each}
      </ul>
    {/if}
  </Spoersmaal>
</Brevskjema>

<style>
  .intro,
  .dempet,
  .gitte {
    font-size: 14px;
    color: var(--ink-2);
  }
  .gitte {
    display: grid;
    margin-top: var(--spacing-2);
    gap: var(--spacing-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
