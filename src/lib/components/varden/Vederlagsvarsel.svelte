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
  import type { Kravvarselhjemmel } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { varsleneISporet } from '#lib/kjernesak/kontekst.svelte.ts';
  import { arbeidetI } from '#lib/kjernesak/vederlagskrav.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Brevskjema from './Brevskjema.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import { fristvarslerTilSkjemaet } from './fristkrav';
  import { varselsdatoene } from './varselsdatoene';
  import { varsellinjeneIFristen } from './varsellinjene';
  import Spoersmaal from './Spoersmaal.svelte';
  import Skjematidslinje from './Skjematidslinje.svelte';
  import Varselrader from './Varselrader.svelte';
  import { brevet, brevene, forholdetISaken } from './lesing';
  import type { Mangel } from './mangler';
  import { sendelinjen } from './tidslinjelinjene';
  import { sendeflyt } from './sendeflyt.svelte';
  import {
    FRISTKRAV,
    HODET,
    KRAVSKJEMA,
    KUNNSKAPSDATO,
    klarOverUtgiftene,
    VARSELNAVN,
    VEDERLAGSVARSEL,
  } from './tekster';
  import { iDagIOslo } from './dagen.svelte';
  import { underlinjen } from './varselrader';
  import {
    manglerIVarslingen,
    tilbudteHjemler,
    VARSELHJEMLENE,
    varslingen,
    type Varselrad,
    type Varslingsvalg,
  } from './vederlagsvarsel';

  let {
    kjernesak,
    u,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    valg: Varslingsvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;
  const iDag = $derived(iDagIOslo());

  const tilbudt = $derived(tilbudteHjemler(kjernesak.handlinger));
  const alleBrev = $derived(brevene(u));
  const paaberopelsen = $derived(
    alleBrev.find((b) => b.id === u.spor.forhold.gjeldendeKrav?.dokument) ?? null
  );
  const forholdet = $derived(forholdetISaken(u));
  // U-3, D-2: varslene som alt er gitt i saken, med brevet.
  const gitte = $derived(varsleneISporet(u, 'vederlag'));
  const fristvarsel = $derived(valg.rader.find((r) => r.hjemmel === '33.4'));
  const bareFrist = $derived(!!fristvarsel && valg.rader.length === 1);
  const tidligere = $derived(fristvarsel ? varsellinjeneIFristen(u, alleBrev) : []);
  const spoerOmAarsak = $derived(fristvarsel && fristvarslerTilSkjemaet(u).harVarslet);
  // Den åpne raden: `null` er ingen. En ny rad åpnes.
  let aapen = $state<string | null>(null);

  const navnet = (r: Varselrad) => VARSELNAVN[r.hjemmel];
  const mangler: Mangel[] = $derived(
    manglerIVarslingen(valg, uid, navnet, iDag, tilbudt, kjernesak.kunnskapsdatoEtterBrevet)
  );
  const kommando = $derived(varslingen(valg));
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  const feil = (felt: string): string | null => flyt.feil(mangler.find((m) => m.felt === id(felt)));
  let oppsummering = $state<HTMLElement | null>(null);

  let radene = $state<Varselrader<Kravvarselhjemmel> | null>(null);

  async function gaaTil(m: Mangel, e: Event) {
    if (aapen !== m.post) await radene?.gaaTil(m, e);
  }

  const punkter = $derived(
    valg.rader.map((r, i) => ({
      id: id(`rad-${r.noekkel}`),
      tittel: `${i + 1}. ${navnet(r)}`,
      // Det som står under navnet, er en setning, så den står under tittelen som i svarene.
      status: [],
      linjer: [{ tekst: underlinjen(r) ?? '' }],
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
              hva: klarOverUtgiftene(r.utgifter ?? 'produktivitet'),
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
        onbrevkontroll({
          kommando,
          ...brevet,
          virkninger: [
            ...(bareFrist ? [] : [VEDERLAGSVARSEL.virkning]),
            ...(fristvarsel
              ? [FRISTKRAV.virkningVarsel(varselsdatoene(u, '33.4').klarOver?.dato, iDag)]
              : []),
          ],
        }),
    });
  }
</script>

<Brevskjema
  id={id('tittel')}
  tittel={VEDERLAGSVARSEL.tittel}
  {kjernesak}
  {u}
  avsender="TE"
  spor={bareFrist ? ['frist'] : fristvarsel ? ['vederlag', 'frist'] : ['vederlag']}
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
    <Skjematidslinje
      {u}
      spor={bareFrist ? 'frist' : 'vederlag'}
      regler={kjernesak.regler}
      {utfylt}
    />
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
      {spoerOmAarsak}
      rekkefoelge={VARSELHJEMLENE}
      sendes={iDag}
      klarOverHjelp={KUNNSKAPSDATO.hjelp}
      {feil}
    />
    {#if gitte.length || tidligere.length}
      <ul class="gitte">
        {#each gitte as g (g.id)}
          <li>
            {VEDERLAGSVARSEL.gitt(VARSELNAVN[g.hjemmel], brevet(u, g.dokument), arbeidetI(u, g.id))}
          </li>
        {/each}
        {#each tidligere as v (v.noekkel)}
          <li>{VEDERLAGSVARSEL.gitt(VARSELNAVN[v.hjemmel], v.brev, undefined)}</li>
        {/each}
      </ul>
    {/if}
  </Spoersmaal>
</Brevskjema>

<style>
  .intro,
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
