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
  import { Plus } from 'lucide-svelte';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { varsleneISporet } from '#lib/kjernesak/kontekst.svelte.ts';
  import { arbeidetI } from '#lib/kjernesak/vederlagskrav.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Brevskjema from './Brevskjema.svelte';
  import Datofelt from './Datofelt.svelte';
  import Knapp from './Knapp.svelte';
  import Korrespondansen from './Korrespondansen.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Tidslinje from './Tidslinje.svelte';
  import Valg from './Valg.svelte';
  import {
    brevet,
    brevene,
    datoerISporet,
    forholdetISaken,
    sisteKunnskapsdatoen,
    kunnskapsdatoTilbudt,
  } from './lesing';
  import { fokuser, type Mangel } from './mangler';
  import { vedleggsgrense } from './nysak';
  import { sendeflyt } from './sendeflyt.svelte';
  import { korrespondansenoekkel, tomKorrespondanse } from './korrespondansen';
  import {
    dagensDato,
    dato,
    hjemmelsmerke,
    HODET,
    KRAVSKJEMA,
    KUNNSKAPSDATO,
    OPPGITT,
    VEDERLAGSVARSEL,
  } from './tekster';
  import {
    harArbeid,
    hjemlerForRaden,
    kanVarsle,
    manglerIVarslingen,
    nyVarselrad,
    tilbudteHjemler,
    varslingen,
    vedleggIVarslingen,
    type Varselrad,
    type Varslingsvalg,
  } from './vederlagsvarsel';

  let {
    kjernesak,
    u,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
    onregistrert,
    onkunnskapsdato,
  }: {
    kjernesak: Kjernesakkontekst;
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
  const nummeret = (r: Varselrad) => valg.rader.indexOf(r) + 1;
  /** U-9: det som står under navnet, i raden og i oppsummeringen. */
  function under(r: Varselrad): string {
    if (harArbeid(r.hjemmel))
      return (
        r.arbeid.trim() ||
        VEDERLAGSVARSEL.beskrivelse[r.hjemmel][registreres ? 'ikkeOppgitt' : 'oppgi']
      );
    if (r.hjemmel === '34.1.3')
      return r.klarOver
        ? `${OPPGITT.klar_over_utgiftene} ${dato(r.klarOver)}`
        : VEDERLAGSVARSEL.gjelderSaerskilt;
    return VEDERLAGSVARSEL.gjelderHele;
  }

  const sendes = $derived(registreres ? valg.utenfor!.dato || null : iDag);
  const mangler: Mangel[] = $derived(
    manglerIVarslingen(valg, uid, navnet, sendes, tilbudt, kjernesak.kunnskapsdatoEtterBrevet)
  );
  const kommando = $derived(varslingen(valg));
  const vedlegg = $derived(vedleggIVarslingen(valg));
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  const feil = (felt: string): string | null => flyt.feil(mangler.find((m) => m.felt === id(felt)));
  let oppsummering = $state<HTMLElement | null>(null);
  const grense = vedleggsgrense((fil) => kjernesak.lastOppVedlegg(fil));

  const ledige = $derived(hjemlerForRaden(valg, null, tilbudt));

  async function leggTil() {
    const r = nyVarselrad(valg, ledige[0]!);
    valg.rader.push(r);
    await endre(r);
  }
  async function fjern(r: Varselrad) {
    valg.rader = valg.rader.filter((x) => x !== r);
    if (aapen === r.noekkel) aapen = null;
    await fokuser(() => document.getElementById(id('legg-til')));
  }
  async function endre(r: Varselrad) {
    aapen = r.noekkel;
    await fokuser(() =>
      document.querySelector<HTMLElement>(`#${CSS.escape(id(`rad-${r.noekkel}`))} input`)
    );
  }
  // Fokus går tilbake til «Endre» på raden, som i kravskjemaene.
  async function lukk(r: Varselrad) {
    aapen = null;
    await fokuser(() => document.getElementById(id(`endre-${r.noekkel}`)));
  }
  async function gaaTil(m: Mangel, e: Event) {
    if (m.post === null || aapen === m.post) return;
    e.preventDefault();
    aapen = m.post;
    await fokuser(() => document.getElementById(m.felt));
  }
  function velgMaate(x: 'send' | 'registrer' | null) {
    valg.utenfor = x === 'registrer' ? (valg.utenfor ?? tomKorrespondanse()) : null;
    if (datoenStaarFast) for (const r of valg.rader) r.klarOver = '';
  }

  const punkter = $derived(
    valg.rader.map((r, i) => ({
      id: id(`rad-${r.noekkel}`),
      tittel: `${i + 1}. ${navnet(r)}`,
      // Det som står under navnet, er en setning, så den står under tittelen som i svarene.
      status: [],
      linjer: [{ tekst: under(r), lag: null }],
    }))
  );
  // En rad i panelet åpner raden og flytter fokus dit, som «Endre» (#2944).
  function visRaden(radId: string) {
    const r = valg.rader.find((x) => id(`rad-${x.noekkel}`) === radId);
    if (r) void endre(r);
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

{#snippet raden(r: Varselrad)}
  {@const n = r.noekkel}
  <div class="linje">
    <span class="nr" aria-hidden="true">{nummeret(r)}</span>
    <h4 class="navn">
      <span class="visually-hidden">{nummeret(r)}.</span>{navnet(r)}
      <span class="merke">{hjemmelsmerke(r.hjemmel)}</span>
    </h4>
    {#if aapen !== n}
      <span class="handlinger">
        <Knapp
          variant="lenke"
          kompakt
          dempet
          id={id(`endre-${n}`)}
          aria-label={VEDERLAGSVARSEL.endreRaden(navnet(r))}
          onclick={() => endre(r)}>{VEDERLAGSVARSEL.endre}</Knapp
        >
      </span>
    {/if}
    {#if aapen !== n}<p
        class="under"
        class:mangler={!!(feil(`arbeid-${n}`) || feil(`hjemmel-${n}`) || feil(`klar-over-${n}`))}
      >
        {under(r)}
      </p>{/if}
  </div>
  {#if aapen === n}
    <div class="aapen">
      <Valg
        navn={id(`hjemmel-${n}`)}
        spoersmaal={VEDERLAGSVARSEL.hvaVarsler}
        stablet
        lett
        valg={hjemlerForRaden(valg, r, tilbudt).map((h) => ({
          verdi: h,
          tekst: `${KRAVSKJEMA.varselnavn[h]} (${hjemmelsmerke(h)})`,
        }))}
        bind:verdi={
          () => r.hjemmel,
          (x) => {
            if (x === null) return;
            r.hjemmel = x;
            if (!harArbeid(x)) r.arbeid = '';
            if (x !== '34.1.3') r.klarOver = '';
          }
        }
        feil={feil(`hjemmel-${n}`)}
      />
      {#if harArbeid(r.hjemmel)}
        <Linjefelt
          id={id(`arbeid-${n}`)}
          etikett={VEDERLAGSVARSEL.beskrivelse[r.hjemmel].etikett}
          hjelp={VEDERLAGSVARSEL.beskrivelse[r.hjemmel][registreres ? 'hjelpRegistrert' : 'hjelp']}
          bredde="tekst"
          paakrevd={!registreres}
          valgfri={registreres}
          bind:verdi={r.arbeid}
          feil={feil(`arbeid-${n}`)}
        />
      {:else if r.hjemmel === '34.1.3'}
        {#if datoenStaarFast}
          {@render fastDato()}
        {:else}
          <Datofelt
            id={id(`klar-over-${n}`)}
            etikett={KUNNSKAPSDATO.etikett}
            hjelp={KUNNSKAPSDATO.hjelp}
            maks={sendes ?? iDag}
            valgfri
            bind:verdi={r.klarOver}
            feil={feil(`klar-over-${n}`)}
          />
          {#if sisteKunnskapsdato}{@render fastDato()}{/if}
        {/if}
      {/if}
      <div class="postfot">
        <Knapp variant="primaer" onclick={() => lukk(r)}>{VEDERLAGSVARSEL.ferdig}</Knapp>
        <Knapp
          variant="lenke"
          iFlukt
          aria-label={VEDERLAGSVARSEL.fjernRaden(navnet(r))}
          onclick={() => fjern(r)}>{VEDERLAGSVARSEL.fjern}</Knapp
        >
      </div>
    </div>
  {/if}
{/snippet}

{#snippet maaten()}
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
  <!-- #3082: sendingen er normalsvaret, og et varsel sendt før er unntaket (system.md,
       «Normalsvaret er en setning, unntaket en lenke»). -->
  {#if kanSende && kanRegistrere}
    {#if !registreres}<p class="status">{VEDERLAGSVARSEL.gisIBrevet}</p>{/if}
    <div>
      <Knapp variant="lenke" iFlukt onclick={() => velgMaate(registreres ? 'send' : 'registrer')}
        >{registreres ? VEDERLAGSVARSEL.maate.send : VEDERLAGSVARSEL.maate.registrer}</Knapp
      >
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
    <Tidslinje brev={sporbrev} datoer={datoerISporet(u, 'vederlag')} {utfylt} />
  {/snippet}

  <Spoersmaal anker={id('varslene')} id={id('varslene-tittel')} tittel={VEDERLAGSVARSEL.varslene}>
    <p class="intro">
      {registreres ? VEDERLAGSVARSEL.radhjelpRegistrert : VEDERLAGSVARSEL.radhjelp}
    </p>
    {#if valg.rader.length}
      <ol class="rader">
        {#each valg.rader as r (r.noekkel)}
          <li class="rad" id={id(`rad-${r.noekkel}`)} class:aapen-post={aapen === r.noekkel}>
            {@render raden(r)}
          </li>
        {/each}
      </ol>
    {/if}
    <div class="leggtil">
      {#if ledige.length}
        <Knapp variant="lenke" iFlukt id={id('legg-til')} onclick={leggTil}
          ><Plus size={16} aria-hidden="true" />{VEDERLAGSVARSEL.leggTil}</Knapp
        >
      {:else}
        <p class="dempet" id={id('legg-til')} tabindex="-1">{VEDERLAGSVARSEL.ingenFlere}</p>
      {/if}
    </div>
    {#if feil('legg-til')}<p class="feilmelding">{feil('legg-til')}</p>{/if}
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
  /* Som «Gis i dette brevet.» i fristkravet. */
  .status {
    margin: 0;
    padding: var(--spacing-3) var(--spacing-4);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
  }
  .intro,
  .dempet,
  .gitte {
    font-size: 14px;
    color: var(--ink-2);
  }
  .rader {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: var(--rule-subtle);
  }
  .rad {
    border-bottom: var(--rule-subtle);
  }
  .linje {
    display: grid;
    grid-template-columns: 2ch 1fr auto;
    column-gap: var(--spacing-3);
    row-gap: var(--spacing-1);
    align-items: baseline;
    padding: var(--spacing-3) 0;
  }
  .nr {
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }
  .navn {
    font-size: 16px;
    font-weight: 600;
  }
  .merke {
    margin-left: var(--spacing-2);
    font-size: 14px;
    font-weight: 400;
    color: var(--ink-3);
    white-space: nowrap;
  }
  .handlinger {
    display: flex;
    gap: var(--spacing-3);
  }
  /* På smal skjerm står «Endre» og «Fjern» under arbeidet, så navnet får bredden. */
  @media (max-width: 480px) {
    .linje {
      grid-template-columns: 2ch 1fr;
    }
    .handlinger {
      grid-column: 2;
      order: 1;
    }
  }
  .under {
    grid-column: 2 / -1;
    font-size: 14px;
    color: var(--ink-2);
  }
  .under.mangler {
    color: var(--danger);
    font-weight: 500;
  }
  .aapen {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
    padding: 0 0 var(--spacing-4) calc(2ch + var(--spacing-3));
  }
  /* Flaten har luften (`Brevskjema`). */
  .aapen-post .linje {
    padding-top: 0;
  }
  .aapen-post .aapen {
    padding-bottom: 0;
  }
  .leggtil {
    display: flex;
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
  .feilmelding {
    font-size: 14px;
    color: var(--danger);
  }
</style>
