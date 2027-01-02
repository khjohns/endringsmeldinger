<!--
  Postene i ett spor i skjemaet for endringsordren (BF-06, skissen `endringsordre-v12.html`,
  `#utkast` til `#post-uten-krav`): én leselinje per post, med kravene en samlet post svarer på
  under, og hvert krav uten post eller med avslag for seg. Én post eller ett krav står åpent om
  gangen, med flaten og foten fra kravskjemaene (`skjemaelementer.css`). Hvert krav inngår i én
  post eller avslås (EO-U49 punkt 23, 69 og 70), og kjernen prøver det samme når brevet lages.
  Lista har egne rader og ikke `Postliste`, fordi en samlet post har kravene under seg, og et krav
  uten post er en annen rad enn en post.
-->
<script lang="ts">
  import { ArrowRight } from 'lucide-svelte';
  import { dager, kroner, type KravISkjemaet } from '#lib/kjernesak/endringsordre.ts';
  import Avkrysninger from './Avkrysninger.svelte';
  import Knapp from './Knapp.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Oppgjoersfelt from './Oppgjoersfelt.svelte';
  import Valg from './Valg.svelte';
  import { fokuser } from './mangler';
  import {
    alleKravene,
    avslaatt,
    dagene,
    egenPost,
    fristeneI,
    idFor,
    inngaarI,
    kanInngaaI,
    kraveneI,
    kravnavn,
    kravverdi,
    medDageneSomStaar,
    postenMed,
    postfeil,
    postnummer,
    postverdi,
    sumFasteBeloep,
    tattUt,
    type KoeISkjemaet,
    type Postutkast,
    type Postvalg,
    foersteFeltUnder,
    kravtittel,
    sakensNavn,
  } from './endringsordre';
  import { ENDRINGSORDREN, FORHOLDET, SAKSLISTE } from './tekster';

  let {
    spor,
    prefiks,
    sakene,
    valg = $bindable(),
    aapen = $bindable(null),
    onendret,
    sakslenke,
  }: {
    spor: 'vederlag' | 'frist';
    /** Starten på ID-ene, så oppsummeringen over feilene kan lenke til postene og kravene. */
    prefiks: string;
    sakene: readonly KoeISkjemaet[];
    valg: Postvalg;
    /** Posten eller kravet som står åpent: `post:<id>` eller `krav:<nøkkel>`. */
    aapen?: string | null;
    onendret?: () => void;
    /** Lenken til saken med sporet åpent, så byggherren ser kravet og svaret der. */
    sakslenke?: (sakId: string, spor: 'vederlag' | 'frist') => string;
  } = $props();

  const id = (felt: string) => `${prefiks}-${felt}`;
  const kravene = $derived(alleKravene(sakene).filter((k) => k.spor === spor));
  const poster = $derived(valg.poster.filter((p) => p.spor === spor));
  const utenPost = $derived(kravene.filter((k) => !postenMed(valg, k.noekkel)));
  const sum = $derived(spor === 'vederlag' ? sumFasteBeloep(valg) : null);
  /** Kravene byggherren har tatt ut av den åpne posten (#opplosning i skissen). */
  let tattUtAv = $state<Record<string, string[]>>({});
  let feilIPosten = $state<Record<string, { felt: string; tekst: string }>>({});
  /** Svaret byggherren har valgt for et krav uten post, før «Ferdig» (punkt 69). */
  let svaret = $state<Record<string, string | null>>({});

  function sett(ny: Postvalg) {
    valg = medDageneSomStaar(valg, ny, sakene);
    onendret?.();
  }

  const endret = (p: Postutkast) => {
    delete feilIPosten[p.id];
    onendret?.();
  };

  async function aapne(hva: string | null, fokus?: string, felt = false) {
    aapen = hva;
    if (fokus)
      await fokuser(() => (felt ? foersteFeltUnder(fokus) : document.getElementById(fokus)));
  }

  function aapnePost(p: Postutkast) {
    tattUtAv = {};
    void aapne(`post:${p.id}`, id(`post-${p.id}-tittel`), true);
  }

  function aapneKrav(k: KravISkjemaet) {
    svaret = { [k.noekkel]: valg.avslag.includes(k.noekkel) ? 'avslag' : null };
    void aapne(`krav:${k.noekkel}`, id(`krav-${idFor(k.noekkel)}-tittel`), true);
  }

  /**
   * Som `Postliste`: posten kontrolleres, og neste post som ikke er fylt ut, åpnes. Ellers går
   * fokus til «Endre» (#2862).
   */
  async function ferdig(p: Postutkast) {
    const feil = postfeil(p, sakene, postnummer(valg, p));
    if (feil) {
      feilIPosten = { ...feilIPosten, [p.id]: feil };
      await fokuser(() => document.getElementById(id(`${p.id}-${idFor(feil.felt)}`)));
      return;
    }
    tattUtAv = {};
    const i = poster.findIndex((x) => x.id === p.id);
    const neste = [...poster.slice(i + 1), ...poster.slice(0, i)].find(
      (x) => postfeil(x, sakene, postnummer(valg, x)) !== null
    );
    if (neste) aapnePost(neste);
    else await aapne(null, id(`endre-${p.id}`));
  }

  async function fjernPost(p: Postutkast) {
    const foerste = p.kravene[0];
    sett({ ...valg, poster: valg.poster.filter((x) => x.id !== p.id) });
    await aapne(null, foerste ? id(`svar-${idFor(foerste)}`) : undefined);
  }

  function velgKrav(p: Postutkast, k: KravISkjemaet, med: boolean) {
    const foer = tattUtAv[p.id] ?? [];
    if (med) {
      sett(inngaarI(valg, p.id, k.noekkel));
      tattUtAv = { ...tattUtAv, [p.id]: foer.filter((n) => n !== k.noekkel) };
    } else {
      sett(tattUt(valg, p.id, k.noekkel));
      tattUtAv = { ...tattUtAv, [p.id]: [...foer, k.noekkel] };
    }
  }

  /** Valget i det åpne kravet, også når panelet åpner det: et avslått krav står som avslått. */
  const svaretPaa = (k: KravISkjemaet) =>
    svaret[k.noekkel] ?? (valg.avslag.includes(k.noekkel) ? 'avslag' : null);

  /** Svaret på kravet uten post gjelder når byggherren trykker «Ferdig» (punkt 69). */
  async function svarPaa(k: KravISkjemaet) {
    const valgt = svaretPaa(k);
    if (valgt === 'egen') {
      const ny = crypto.randomUUID();
      sett(egenPost(valg, k, ny));
      tattUtAv = {};
      await aapne(`post:${ny}`, id(`post-${ny}-tittel`), true);
      return;
    }
    if (valgt === 'avslag') sett(avslaatt(valg, k.noekkel));
    else if (valgt?.startsWith('post:')) sett(inngaarI(valg, valgt.slice(5), k.noekkel));
    // Som «Ferdig» i en post: neste krav uten post og uten avslag åpnes (#2862).
    const i = kravene.findIndex((x) => x.noekkel === k.noekkel);
    const neste = [...kravene.slice(i + 1), ...kravene.slice(0, i)].find(
      (x) => !postenMed(valg, x.noekkel) && !valg.avslag.includes(x.noekkel)
    );
    if (neste) {
      aapneKrav(neste);
      return;
    }
    const posten = postenMed(valg, k.noekkel);
    await aapne(null, posten ? id(`endre-${posten.id}`) : id(`svar-${idFor(k.noekkel)}`));
  }

  /** Det kravet krever, inne i en setning: «180 000 kr», «regningsarbeid». */
  const krevdKort = (k: KravISkjemaet) =>
    kravverdi(k)
      .map(([a]) => a.toLowerCase())
      .join(', ');

  /** Om kravet i avkrysningen i den åpne posten: det kravet krever, og hvor det står. */
  function om(p: Postutkast, k: KravISkjemaet): string[] {
    const annen = postenMed(valg, k.noekkel);
    const hvor =
      annen && annen.id !== p.id
        ? annen.kravene.length === 1
          ? ENDRINGSORDREN.fjernesVedSamling(postnummer(valg, annen))
          : ENDRINGSORDREN.harPosten(postnummer(valg, annen))
        : valg.avslag.includes(k.noekkel)
          ? ENDRINGSORDREN.avslaatt
          : !annen
            ? ENDRINGSORDREN.utenPost
            : null;
    const krevd = kravverdi(k)
      .map(([a]) => a)
      .join(', ');
    return hvor ? [krevd, hvor] : [krevd];
  }
</script>

{#snippet celler(linjer: [string, string | null][], klasse: string, etikett: string)}
  <div class={klasse}>
    <span class="visually-hidden kolonnenavn">{etikett}:</span>
    {#each linjer as [hoved, under], i (i)}
      <span class={hoved === ENDRINGSORDREN.ikkeUtfylt ? 'ingen' : 'verdi'}>{hoved}</span>
      {#if under}<small>{under}</small>{/if}
    {/each}
  </div>
{/snippet}

{#snippet kravcelle(k: KravISkjemaet)}
  <p class="hva">
    <span class="visually-hidden">{ENDRINGSORDREN.gjelderKolonne}:</span>
    <b>{kravnavn(k, sakene)}</b>
    {#if k.spor === 'vederlag' && k.beskrivelse}<span class="beskrivelse">{k.beskrivelse}</span
      >{/if}
  </p>
{/snippet}

{#snippet posthode(
  nr: string | null,
  tittel: string,
  krever: string | null,
  hode: string,
  iSakene: readonly KravISkjemaet[]
)}
  {@const saksIdene = [...new Set(iSakene.map((k) => k.sakId))]}
  <div class="posthode">
    <h4 id={hode} tabindex="-1">
      {#if nr}<span class="betegnelse">{nr}</span>{/if}
      {tittel}
    </h4>
    {#if krever}<p class="dempet">{ENDRINGSORDREN.teKrever(krever)}</p>{/if}
    <!-- Kravet i saken, med det byggherren har svart (oppdragsgiver 19.12 i #3143). -->
    {#if sakslenke}
      {#each saksIdene as sakId (sakId)}
        {@const sak = sakene.find((s) => s.sakId === sakId)}
        <p class="dempet saken">
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
          <a href={sakslenke(sakId, spor)} target="_blank" rel="noopener"
            >{ENDRINGSORDREN.kravetISaken(sak ? sakensNavn(sak) : SAKSLISTE.utenTittel)}<ArrowRight
              size={16}
              aria-hidden="true"
            /><span class="visually-hidden">{` ${FORHOLDET.nyFane}`}</span></a
          >
        </p>
      {/each}
    {/if}
  </div>
{/snippet}

{#snippet aapenPost(p: Postutkast)}
  {@const nr = postnummer(valg, p)}
  {@const iPosten = kraveneI(p, sakene)}
  {@const feil = feilIPosten[p.id]}
  {@const kandidater = kravene.filter((k) => kanInngaaI(p, k, sakene))}
  {@const ute = kandidater.filter((k) => tattUtAv[p.id]?.includes(k.noekkel))}
  {@render posthode(
    nr,
    iPosten.length === 1 ? kravtittel(iPosten[0], sakene) : ENDRINGSORDREN.samlet(iPosten.length),
    iPosten.length === 1 ? krevdKort(iPosten[0]) : null,
    id(`post-${p.id}-tittel`),
    iPosten
  )}
  {#if kandidater.length > 1}
    <Avkrysninger
      id={id(`${p.id}-kravene`)}
      spoersmaal={ENDRINGSORDREN.kraveneIPosten}
      hjelp={ENDRINGSORDREN.kraveneIPostenHjelp(spor)}
      stablet
      valg={kandidater.map((k) => ({
        verdi: k.noekkel,
        tekst: kravtittel(k, sakene),
        forklaring: om(p, k),
        laast: p.kravene.length === 1 && p.kravene[0] === k.noekkel,
      }))}
      erValgt={(n) => p.kravene.includes(n)}
      onendre={(n, med) => {
        const k = kandidater.find((x) => x.noekkel === n);
        if (k) velgKrav(p, k, med);
      }}
    />
    {#if ute.length}
      <div role="status">
        {#each ute as k (k.noekkel)}
          <p class="dempet">
            {(spor === 'frist' ? ENDRINGSORDREN.tattUtFristen : ENDRINGSORDREN.tattUt)(
              kravnavn(k, sakene),
              nr
            )}
          </p>
        {/each}
      </div>
    {/if}
  {/if}

  {#if p.spor === 'vederlag'}
    {@const krevdOverslag =
      iPosten.length === 1 && iPosten[0].spor === 'vederlag' ? iPosten[0].overslag : null}
    <Oppgjoersfelt
      valg={p}
      id={(felt) => id(`${p.id}-${felt}`)}
      feil={(felt) => (feil?.felt === felt ? feil.tekst : null)}
      justering
      tekster={ENDRINGSORDREN.oppgjoersfeltene}
      oninput={() => endret(p)}
    />
    <!-- Skissen versjon 12, `#regningsarbeid`: overslaget totalentreprenøren oppga, kan brukes. -->
    {#if p.form === 'regningsarbeid' && krevdOverslag !== null}
      <p class="dempet">
        {ENDRINGSORDREN.overslagetTilTe(kroner(krevdOverslag))}
        <Knapp
          variant="lenke"
          iFlukt
          onclick={() => {
            p.overslag = String(krevdOverslag);
            endret(p);
          }}>{ENDRINGSORDREN.brukOverslaget}</Knapp
        >
      </p>
    {/if}
  {:else}
    {@const frister = fristeneI(p, sakene)}
    {@const enighet =
      iPosten.length === 1 && iPosten[0].spor === 'frist' ? iPosten[0].enighet : null}
    {@const medEndringsordren =
      iPosten.length === 1 && iPosten[0].spor === 'frist' && iPosten[0].motEndringsordren}
    {#each frister as f (f.noekkel)}
      {@const avtalt = enighet?.[f.noekkel]}
      {@const skrevet = dagene(p.dager[f.noekkel] ?? '')}
      {@const felt = id(`${p.id}-${idFor(`dager-${f.noekkel}`)}`)}
      {@const avviker = avtalt !== undefined && skrevet !== undefined && skrevet !== avtalt}
      <Linjefelt
        id={felt}
        etikett={frister.length > 1
          ? f.betegnelse
          : iPosten.length > 1
            ? ENDRINGSORDREN.antallDagerSamlet
            : ENDRINGSORDREN.antallDager}
        hjelp={f.krevd === null && f.staar !== undefined
          ? ENDRINGSORDREN.staarUendret(dager(f.staar), f.staarIFlere === true)
          : avtalt !== undefined
            ? (medEndringsordren ? ENDRINGSORDREN.etterSvaret : ENDRINGSORDREN.svaretGa)(
                dager(avtalt),
                f.betegnelse
              )
            : f.staar !== undefined
              ? ENDRINGSORDREN.medDagerSomStaar(dager(f.staar))
              : null}
        enhet="dager"
        bredde="tall"
        inputmode="numeric"
        paakrevd
        etter={avviker ? [`${felt}-avvik`] : []}
        bind:verdi={() => p.dager[f.noekkel] ?? '', (t) => (p.dager[f.noekkel] = t)}
        feil={feil?.felt === `dager-${f.noekkel}` ? feil.tekst : null}
        oninput={() => endret(p)}
      />
      <!-- Skissen versjon 12, `#enighet`: avviket fra enigheten, og veien tilbake til den. -->
      {#if avviker && avtalt !== undefined}
        <p class="dempet" id={`${felt}-avvik`}>
          {medEndringsordren
            ? ENDRINGSORDREN.avvikerFraDageneEtterSvaret
            : ENDRINGSORDREN.avvikerFraDagene}
          <Knapp
            variant="lenke"
            iFlukt
            onclick={() => {
              p.dager[f.noekkel] = String(avtalt);
              endret(p);
            }}>{ENDRINGSORDREN.brukDagene(dager(avtalt))}</Knapp
          >
        </p>
      {/if}
    {/each}
  {/if}

  <div class="postfot">
    <Knapp variant="primaer" onclick={() => ferdig(p)}>{ENDRINGSORDREN.ferdig}</Knapp>
    <Knapp variant="lenke" iFlukt dempet onclick={() => fjernPost(p)}
      >{ENDRINGSORDREN.fjernPosten}</Knapp
    >
  </div>
{/snippet}

{#snippet aapentKrav(k: KravISkjemaet)}
  {@const andre = poster.filter((p) => kanInngaaI(p, k, sakene))}
  {@render posthode(
    null,
    kravtittel(k, sakene),
    krevdKort(k),
    id(`krav-${idFor(k.noekkel)}-tittel`),
    [k]
  )}
  <Valg
    navn={id(`krav-${idFor(k.noekkel)}-svaret`)}
    spoersmaal={ENDRINGSORDREN.svaretPaaKravet}
    hjelp={ENDRINGSORDREN.utenValgTekst}
    lett
    stablet
    valg={[
      { verdi: 'egen', tekst: ENDRINGSORDREN.egenPost },
      ...andre.map((p) => {
        const iPosten = kraveneI(p, sakene);
        return {
          verdi: `post:${p.id}`,
          tekst: ENDRINGSORDREN.inngaarIPost(postnummer(valg, p)),
          forklaring:
            iPosten.length === 1
              ? kravnavn(iPosten[0], sakene)
              : ENDRINGSORDREN.samlet(iPosten.length),
        };
      }),
      {
        verdi: 'avslag',
        tekst: ENDRINGSORDREN.avslaaKravet,
        forklaring: ENDRINGSORDREN.avslaattTekst,
      },
    ]}
    bind:verdi={() => svaretPaa(k), (v) => (svaret[k.noekkel] = v)}
  />
  <div class="postfot">
    <Knapp variant="primaer" onclick={() => svarPaa(k)}>{ENDRINGSORDREN.ferdig}</Knapp>
  </div>
{/snippet}

<div class="innfelte-poster">
  {#if !kravene.length && !poster.length}
    <p class="dempet">{ENDRINGSORDREN.ingenKrav(spor)}</p>
  {:else}
    <!-- Overskriftene over leselinjene; hver celle sier det samme for skjermleseren. -->
    <div class="rad kolonner" aria-hidden="true">
      <span>{ENDRINGSORDREN.postkolonne}</span>
      <span>{ENDRINGSORDREN.gjelderKolonne}</span>
      <span class="hoeyre">{ENDRINGSORDREN.krevdKolonne}</span>
      <span class="hoeyre">{ENDRINGSORDREN.endringsordrenKolonne}</span>
    </div>
    <ul class="poster">
      {#each poster as p (p.id)}
        {@const nr = postnummer(valg, p)}
        {@const iPosten = kraveneI(p, sakene)}
        {@const erAapen = aapen === `post:${p.id}`}
        {@const fylt = postfeil(p, sakene, nr) === null}
        <li class="post" class:aapen-post={erAapen}>
          {#if erAapen}
            {@render aapenPost(p)}
          {:else}
            <div class="rad" class:hode={iPosten.length > 1}>
              <span class="nr betegnelse"
                ><span class="visually-hidden">{ENDRINGSORDREN.postkolonne}</span> {nr}</span
              >
              {#if iPosten.length === 1}
                {@render kravcelle(iPosten[0])}
                {@render celler(kravverdi(iPosten[0]), 'tall', ENDRINGSORDREN.krevdKolonne)}
              {:else}
                <p class="hva"><b>{ENDRINGSORDREN.samlet(iPosten.length)}</b></p>
                <div class="tall"></div>
              {/if}
              {@render celler(
                postverdi(p, sakene),
                'tall gir',
                ENDRINGSORDREN.endringsordrenKolonne
              )}
              <!-- «Fyll ut» som «Svar» på en ubesvart post (oppdragsgiver 19.12 i #3143). -->
              <Knapp
                variant="lenke"
                kompakt
                dempet={fylt}
                id={id(`endre-${p.id}`)}
                aria-label={fylt ? ENDRINGSORDREN.endrePost(nr) : ENDRINGSORDREN.fyllUtPost(nr)}
                onclick={() => aapnePost(p)}
                >{fylt ? ENDRINGSORDREN.endre : ENDRINGSORDREN.fyllUt}</Knapp
              >
            </div>
            {#if iPosten.length > 1}
              <ul class="delene">
                {#each iPosten as k (k.noekkel)}
                  <li class="rad del">
                    <span class="nr"></span>
                    {@render kravcelle(k)}
                    {@render celler(kravverdi(k), 'tall', ENDRINGSORDREN.krevdKolonne)}
                  </li>
                {/each}
              </ul>
            {/if}
          {/if}
        </li>
      {/each}
      {#each utenPost as k (k.noekkel)}
        {@const avslatt = valg.avslag.includes(k.noekkel)}
        {@const erAapen = aapen === `krav:${k.noekkel}`}
        <li class="post" class:aapen-post={erAapen}>
          {#if erAapen}
            {@render aapentKrav(k)}
          {:else}
            <div class="rad">
              <span class="nr"></span>
              {@render kravcelle(k)}
              {@render celler(kravverdi(k), 'tall', ENDRINGSORDREN.krevdKolonne)}
              <div class="tall gir">
                <span class="visually-hidden kolonnenavn"
                  >{ENDRINGSORDREN.endringsordrenKolonne}:</span
                >
                <span class={avslatt ? 'verdi' : 'ingen'}
                  >{avslatt ? ENDRINGSORDREN.avslaas : ENDRINGSORDREN.ingenPost}</span
                >
              </div>
              <Knapp
                variant="lenke"
                kompakt
                dempet={avslatt}
                id={id(`svar-${idFor(k.noekkel)}`)}
                aria-label={avslatt
                  ? ENDRINGSORDREN.endreValget(kravnavn(k, sakene))
                  : ENDRINGSORDREN.svarPaa(kravnavn(k, sakene))}
                onclick={() => aapneKrav(k)}
                >{avslatt ? ENDRINGSORDREN.endre : ENDRINGSORDREN.svar}</Knapp
              >
            </div>
          {/if}
        </li>
      {/each}
    </ul>
    <!-- Sumraden som i kravskjemaet (`Vederlagskrav`, «Sum faste beløp i kravpostene»). -->
    {#if sum !== null}
      <p class="rad sum">
        <span>{ENDRINGSORDREN.sumFasteBeloep}</span>
        <span class="num">{kroner(sum)}</span>
      </p>
    {/if}
  {/if}
</div>

<style>
  /* Leselinjene i kolonner (skissen versjon 12, `.poster`): nummeret, kravet, det krevde, det
     endringsordren gir og handlingen. */
  .rad {
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr) 150px 170px 56px;
    column-gap: var(--spacing-3);
    align-items: baseline;
    padding: var(--spacing-3) 0;
  }
  .rad > :global(button) {
    justify-self: end;
  }
  .kolonner {
    padding: 0 0 var(--spacing-2);
    border-bottom: var(--rule-strong);
    color: var(--ink-3);
    font-size: 12px;
  }
  .poster,
  .delene {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .post {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
  }
  .post:not(:global(.aapen-post)) {
    border-bottom: var(--rule);
  }
  /* Like langt fra kolonneoverskriftene til den åpne posten som i `Postliste`. */
  .post:first-child:global(.aapen-post) {
    margin-top: var(--spacing-5);
  }
  .rad.hode {
    padding-bottom: var(--spacing-1);
  }
  .rad.del {
    padding: var(--spacing-1) 0;
    color: var(--ink-2);
  }
  .delene {
    padding-bottom: var(--spacing-2);
  }
  .nr {
    font-weight: 600;
  }
  .betegnelse {
    color: var(--brand);
    font-variant-numeric: tabular-nums;
  }
  .hva {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 14px;
    color: var(--ink-2);
  }
  .hva b {
    font-weight: 600;
    color: var(--ink);
    margin-right: var(--spacing-2);
  }
  .tall {
    display: grid;
    justify-items: end;
    text-align: right;
    font-size: 14px;
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }
  .tall small {
    font-size: 12px;
    color: var(--ink-3);
  }
  .gir .verdi {
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }
  .ingen {
    color: var(--ink-3);
  }
  /* Som `.sum` i `Vederlagskrav`. */
  .sum {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
  }
  .sum > :first-child {
    grid-column: 1 / 4;
  }
  .sum > .num {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .hoeyre {
    text-align: right;
  }
  .dempet {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  /* Lenken til saken som lenken til en annen sak i `Sporlesing` (`.annen a`). */
  .saken a {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-1);
    color: var(--ink);
    font-weight: 500;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .saken a:hover {
    text-decoration-thickness: 2px;
  }
  .saken a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  /* Overskriften i den åpne posten, som `posthode` i `Postliste` og `postnavn` i `Vederlagskrav`. */
  .posthode {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
  }
  h4 {
    display: flex;
    gap: var(--spacing-3);
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
    overflow-wrap: anywhere;
  }
  h4:focus {
    outline: none;
  }
  /* Smalt står kravet over tallene, og overskriftene faller bort. */
  @media (max-width: 640px) {
    .kolonner {
      display: none;
    }
    /* Uten kolonneoverskriftene står navnet over det krevde og det endringsordren gir, og lista
       har den kraftige linja selv, som i `Postliste`. */
    .poster {
      border-top: var(--rule-strong);
    }
    .tall .kolonnenavn {
      position: static;
      width: auto;
      height: auto;
      overflow: visible;
      clip: auto;
      color: var(--ink-3);
      font-size: 12px;
    }
    .rad {
      grid-template-columns: 34px minmax(0, 1fr) auto;
      row-gap: var(--spacing-1);
    }
    .rad > .tall {
      grid-column: 2;
      justify-items: start;
      text-align: left;
    }
    .rad > :global(button) {
      grid-column: 3;
      grid-row: 1;
    }
    .sum > :first-child {
      grid-column: 1 / 3;
    }
  }
</style>
