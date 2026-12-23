<!--
  Skjemaet for varslene i vederlaget (BF-37, prototypen `varsler-i-ett-brev.html#varsler`, U-11 i
  BF-14), åpnet fra blokken «Varsler du kan sende» på siden for vederlagsjusteringen (svar 1 A i
  #2697). Varslene
  står som leselinjer, og én rad er åpen om gangen (`system.md`, «Én leselinje til du åpner»):
  varselet som synlige alternativer, arbeidet etter punkt 34.3.3 og 34.4 (U-3) og datoen etter punkt
  34.1.3 (U-1 i BF-48). «Hvordan varsler du?» sender brevet fra løsningen eller registrerer et
  varsel sendt utenfor løsningen, med én dato for alle varslene (U-5). Kjernen tilbyr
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
  import Varselmaaten from './Varselmaaten.svelte';
  import Korrespondansen from './Korrespondansen.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Tidslinje from './Tidslinje.svelte';
  import { datolinjene2 } from './datoene';
  import Varselrader from './Varselrader.svelte';
  import {
    brevet,
    brevene,
    datoerISporet,
    forholdetISaken,
    sisteKunnskapsdatoen,
    kunnskapsdatoTilbudt,
  } from './lesing';
  import type { Mangel } from './mangler';
  import type { VedleggForNySak } from './nysak';
  import { sendeflyt } from './sendeflyt.svelte';
  import { korrespondansenoekkel, tomKorrespondanse } from './korrespondansen';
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
    kanVarsle,
    manglerIVarslingen,
    tilbudteHjemler,
    VARSELHJEMLENE,
    varslingen,
    vedleggIVarslingen,
    type Varselrad,
    type Vederlagsvarselhjemmel,
    type Varslingsvalg,
  } from './vederlagsvarsel';

  let {
    kjernesak,
    grense,
    u,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
    onregistrert,
    onkunnskapsdato,
  }: {
    kjernesak: Kjernesakkontekst;
    /** Grensen for vedleggene i utkastet (`utkastvedlegg`). */
    grense: VedleggForNySak;
    u: Utledning;
    valg: Varslingsvalg;
    onbrevkontroll: (
      k: TilBrevkontrollen & { vedlegg: ReturnType<typeof vedleggIVarslingen> }
    ) => void;
    onforkast: () => void;
    /** Varslene sendt utenfor løsningen er registrert. */
    onregistrert: () => void;
    /** TE endrer datoen etter § 34.1.3 i et eget brev (U-10 i BF-48). */
    onkunnskapsdato?: (varselet: string) => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;
  const iDag = dagensDato();

  const { kanSende, kanRegistrere } = $derived(kanVarsle(kjernesak.handlinger));
  const registreres = $derived(valg.utenfor !== null);
  const tilbudt = $derived(tilbudteHjemler(kjernesak.handlinger, registreres));
  const alleBrev = $derived(brevene(u));
  const paaberopelsen = $derived(
    alleBrev.find((b) => b.id === u.spor.forhold.gjeldendeKrav?.dokument) ?? null
  );
  const forholdet = $derived(forholdetISaken(u));
  const sporbrev = $derived(alleBrev.filter((b) => b.spor.includes('vederlag')));
  // U-3, D-2: varslene som alt er gitt i saken, med brevet.
  const gitte = $derived(varsleneISporet(u, 'vederlag'));
  // U-10 og D-7 i BF-48: etter at datoen er oppgitt, står den fast i et varsel fra løsningen, med
  // veien til det egne brevet (`kunnskapsdatoIVarselet` i kjernen). Et varsel som registreres, kan
  // ha datoen brevet oppga (U-11, D-1).
  const sisteKunnskapsdato = $derived(sisteKunnskapsdatoen(u));
  const datoenStaarFast = $derived(!!sisteKunnskapsdato && !registreres);
  const kunnskapsdatoVarselet = $derived(kunnskapsdatoTilbudt(kjernesak.tilbudte));

  // Den åpne raden: `null` er ingen. En ny rad åpnes.
  let aapen = $state<string | null>(null);

  const navnet = (r: Varselrad) => KRAVSKJEMA.varselnavn[r.hjemmel]!;
  const sendes = $derived(registreres ? valg.utenfor!.dato || null : iDag);
  const mangler: Mangel[] = $derived(
    manglerIVarslingen(valg, uid, navnet, sendes, tilbudt, kjernesak.kunnskapsdatoEtterBrevet)
  );
  const kommando = $derived(varslingen(valg));
  const vedlegg = $derived(vedleggIVarslingen(valg));
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  const feil = (felt: string): string | null => flyt.feil(mangler.find((m) => m.felt === id(felt)));
  let oppsummering = $state<HTMLElement | null>(null);

  let radene = $state<Varselrader<Vederlagsvarselhjemmel> | null>(null);

  async function gaaTil(m: Mangel, e: Event) {
    if (aapen !== m.post) await radene?.gaaTil(m, e);
  }
  function velgMaate(x: 'send' | 'registrer') {
    valg.utenfor = x === 'registrer' ? (valg.utenfor ?? tomKorrespondanse()) : null;
    if (datoenStaarFast) for (const r of valg.rader) r.klarOver = '';
  }

  const punkter = $derived(
    valg.rader.map((r, i) => ({
      id: id(`rad-${r.noekkel}`),
      tittel: `${i + 1}. ${navnet(r)}`,
      // Det som står under navnet, er en setning, så den står under tittelen som i svarene.
      status: [],
      linjer: [{ tekst: underlinjen(r, registreres) ?? '', lag: null }],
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
    ...(registreres
      ? valg.utenfor!.dato
        ? [{ naar: valg.utenfor!.dato, hva: OPPGITT.sendt, kilde: VEDERLAGSVARSEL.oppgisIVarselet }]
        : []
      : [{ naar: iDag, hva: VEDERLAGSVARSEL.sendes, kilde: KRAVSKJEMA.naarDuSender }]),
  ]);

  function seBrevet() {
    return flyt.send({
      mangler: mangler.length ? () => oppsummering : null,
      kommando,
      vedlegg,
      registrert: registreres ? onregistrert : null,
      kanIkkeLages: KRAVSKJEMA.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({ kommando, vedlegg, ...brevet, virkninger: [VEDERLAGSVARSEL.virkning] }),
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

{#snippet maaten()}
  {#if kanSende && kanRegistrere}
    <Varselmaaten
      sendtFoer={registreres}
      normalsvar={VEDERLAGSVARSEL.gisIBrevet}
      onbytt={() => velgMaate(registreres ? 'send' : 'registrer')}
    />
  {/if}
  {#if valg.utenfor}
    <div class="innrykk">
      <Korrespondansen
        id={(felt) => id(korrespondansenoekkel('utenfor', felt))}
        bind:valg={valg.utenfor}
        feil={(felt) => feil(korrespondansenoekkel('utenfor', felt))}
        {grense}
        kapittelB
      />
    </div>
  {/if}
{/snippet}

<Brevskjema
  id={id('tittel')}
  tittel={registreres ? VEDERLAGSVARSEL.tittelRegistrert : VEDERLAGSVARSEL.tittel}
  {kjernesak}
  {u}
  avsender="TE"
  sendes={!registreres}
  spor={['vederlag']}
  oppfolging={paaberopelsen
    ? { linje: HODET.forholdet(forholdet?.navn ?? null, paaberopelsen), brev: paaberopelsen }
    : null}
  part={kjernesak.part}
  {flyt}
  {mangler}
  manglerTittel={KRAVSKJEMA.mangler}
  ongaa={gaaTil}
  bind:oppsummering
  forkastTekst={VEDERLAGSVARSEL.forkastTekst}
  {onforkast}
  knapp={{
    tekst: registreres ? VEDERLAGSVARSEL.registrer : KRAVSKJEMA.seBrevet,
    onclick: seBrevet,
    opptatt: registreres && kjernesak.sender,
  }}
>
  {#snippet panel()}
    <!-- U-5: ved registrering sier panelet at løsningen ikke lager brevtekst. -->
    {#snippet handling()}
      <p class="panelmerknad">{VEDERLAGSVARSEL.ingenBrevtekst}</p>
    {/snippet}
    <Kravpunkter
      {punkter}
      tittel={VEDERLAGSVARSEL.panel}
      levende
      hjelp={punkter.length ? undefined : VEDERLAGSVARSEL.tomt}
      onpunkt={visRaden}
      aktiv={aapen ? id(`rad-${aapen}`) : null}
      handling={registreres ? handling : undefined}
    />
  {/snippet}
  {#snippet tidslinje()}
    <Tidslinje linjer={datolinjene2(u, 'vederlag', kjernesak.regler)} brev={sporbrev} datoer={datoerISporet(u, 'vederlag')} {utfylt} />
  {/snippet}

  <Spoersmaal anker={id('varslene')} id={id('varslene-tittel')} tittel={VEDERLAGSVARSEL.varslene}>
    <p class="intro">
      {registreres ? VEDERLAGSVARSEL.radhjelpRegistrert : VEDERLAGSVARSEL.radhjelp}
    </p>
    <Varselrader
      bind:this={radene}
      {id}
      bind:valg
      bind:aapen
      {tilbudt}
      rekkefoelge={VARSELHJEMLENE}
      {registreres}
      {sendes}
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

  {#if kanSende && kanRegistrere}
    <Spoersmaal>{@render maaten()}</Spoersmaal>
  {:else}
    <Spoersmaal id={id('maate-tittel')} tittel={VEDERLAGSVARSEL.hvordan}
      >{@render maaten()}</Spoersmaal
    >
  {/if}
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
  .innrykk {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
  }
  .panelmerknad {
    margin-bottom: var(--spacing-3);
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
