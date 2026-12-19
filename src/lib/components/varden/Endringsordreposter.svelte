<!--
  Postene i ett spor i skjemaet for endringsordren (BF-06, skissen `endringsordre-v12.html`,
  `#utkast` til `#post-uten-krav`): én leselinje per post, med kravene en samlet post svarer på
  under, og hvert krav uten post eller med avslag for seg. Én post eller ett krav står åpent om
  gangen. Hvert krav inngår i én post eller avslås (EO-U49 punkt 23, 69 og 70), og kjernen prøver
  det samme når brevet lages.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { dager, kroner, type KravISkjemaet } from '#lib/kjernesak/endringsordre.ts';
  import Knapp from './Knapp.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Valg from './Valg.svelte';
  import {
    alleKravene,
    avslaatt,
    dagene,
    egenPost,
    fristeneI,
    inngaarI,
    kanInngaaI,
    kraveneI,
    kravnavn,
    kravomtale,
    postenMed,
    postfeil,
    postnummer,
    postverdi,
    kravverdi,
    sumFasteBeloep,
    tattUt,
    idFor,
    type Formvalg,
    type KoeISkjemaet,
    type Postutkast,
    type Postvalg,
  } from './endringsordre';
  import { ENDRINGSORDREN } from './tekster';

  let {
    spor,
    prefiks,
    sakene,
    valg = $bindable(),
    aapen = $bindable(null),
    onendret,
  }: {
    spor: 'vederlag' | 'frist';
    /** Starten på ID-ene, så oppsummeringen over feilene kan lenke til postene og kravene. */
    prefiks: string;
    sakene: readonly KoeISkjemaet[];
    valg: Postvalg;
    /** Posten eller kravet som står åpent: `post:<id>` eller `krav:<nøkkel>`. */
    aapen?: string | null;
    onendret?: () => void;
  } = $props();

  const id = (felt: string) => `${prefiks}-${felt}`;
  const kravene = $derived(alleKravene(sakene).filter((k) => k.spor === spor));
  const poster = $derived(valg.poster.filter((p) => p.spor === spor));
  const utenPost = $derived(kravene.filter((k) => !postenMed(valg, k.noekkel)));
  /** Kravene byggherren har tatt ut av den åpne posten, med teksten om følgen (#opplosning). */
  let tattUtAv = $state<Record<string, string[]>>({});
  let feilIPosten = $state<Record<string, { felt: string; tekst: string }>>({});

  function sett(ny: Postvalg) {
    valg = ny;
    onendret?.();
  }

  async function aapne(hva: string | null, fokus?: string) {
    aapen = hva;
    await tick();
    if (fokus) document.getElementById(fokus)?.focus();
  }

  function aapnePost(p: Postutkast) {
    tattUtAv = {};
    void aapne(`post:${p.id}`, id(`post-${p.id}-tittel`));
  }

  async function ferdig(p: Postutkast) {
    const feil = postfeil(p, sakene, postnummer(valg, p));
    if (feil) {
      feilIPosten = { ...feilIPosten, [p.id]: feil };
      document.getElementById(id(`${p.id}-${idFor(feil.felt)}`))?.focus();
      return;
    }
    delete feilIPosten[p.id];
    tattUtAv = {};
    await aapne(null, id(`endre-${p.id}`));
  }

  async function fjernPost(p: Postutkast) {
    const foerste = p.kravene[0];
    sett({ ...valg, poster: valg.poster.filter((x) => x.id !== p.id) });
    await aapne(null, foerste ? id(`svar-${idFor(foerste)}`) : undefined);
  }

  function velgKrav(p: Postutkast, k: KravISkjemaet, med: boolean) {
    if (med) {
      sett(inngaarI(valg, p.id, k.noekkel));
      tattUtAv = {
        ...tattUtAv,
        [p.id]: (tattUtAv[p.id] ?? []).filter((n) => n !== k.noekkel),
      };
    } else {
      sett(tattUt(valg, p.id, k.noekkel));
      tattUtAv = { ...tattUtAv, [p.id]: [...(tattUtAv[p.id] ?? []), k.noekkel] };
    }
  }

  async function svarMedEgenPost(k: KravISkjemaet) {
    const ny = crypto.randomUUID();
    sett(egenPost(valg, k, ny));
    await aapne(`post:${ny}`, id(`post-${ny}-tittel`));
  }

  async function svarMedPost(k: KravISkjemaet, p: Postutkast) {
    sett(inngaarI(valg, p.id, k.noekkel));
    await aapne(null, id(`endre-${p.id}`));
  }

  async function avslaa(k: KravISkjemaet) {
    sett(avslaatt(valg, k.noekkel));
    await aapne(null, id(`svar-${idFor(k.noekkel)}`));
  }

  async function angre(k: KravISkjemaet) {
    sett({ ...valg, avslag: valg.avslag.filter((n) => n !== k.noekkel) });
    await aapne(`krav:${k.noekkel}`, id(`krav-${idFor(k.noekkel)}-tittel`));
  }

  const krevd = kravverdi;
  const gir = (p: Postutkast) => postverdi(p, sakene);
  const krevdKort = (k: KravISkjemaet) =>
    krevd(k)
      .map(([a]) => a)
      .join(', ');

  /** Om kravet etter avkrysningen i den åpne posten: det kravet krever, og hvor det står. */
  function om(p: Postutkast, k: KravISkjemaet): string {
    const annen = postenMed(valg, k.noekkel);
    const hvor =
      annen && annen.id !== p.id
        ? ENDRINGSORDREN.harPosten(postnummer(valg, annen))
        : valg.avslag.includes(k.noekkel)
          ? ENDRINGSORDREN.avslaatt
          : !annen
            ? ENDRINGSORDREN.utenPost
            : null;
    return [ENDRINGSORDREN.krevd(krevdKort(k)), hvor].filter(Boolean).join(' · ');
  }

  const sum = $derived(spor === 'vederlag' ? sumFasteBeloep(valg) : null);
</script>

{#snippet celler(linjer: [string, string | null][], klasse: string)}
  <div class={klasse}>
    {#each linjer as [hoved, under], i (i)}
      <span class="verdi">{hoved}</span>
      {#if under}<small>{under}</small>{/if}
    {/each}
  </div>
{/snippet}

{#snippet kravcelle(k: KravISkjemaet)}
  <p class="hva">
    <b>{kravnavn(k, sakene)}</b>
    {#if k.spor === 'vederlag' && k.beskrivelse}<span class="beskrivelse">{k.beskrivelse}</span
      >{/if}
  </p>
{/snippet}

{#snippet aapenPost(p: Postutkast)}
  {@const nr = postnummer(valg, p)}
  {@const iPosten = kraveneI(p, sakene)}
  {@const feil = feilIPosten[p.id]}
  <div class="aapen" role="group" aria-labelledby={id(`post-${p.id}-tittel`)}>
    <h3 id={id(`post-${p.id}-tittel`)} tabindex="-1">
      <span class="nr">{nr}</span>
      {iPosten.length === 1 ? kravnavn(iPosten[0], sakene) : ENDRINGSORDREN.samlet(iPosten.length)}
    </h3>
    <fieldset class="kravvalg" aria-describedby={id(`${p.id}-kravhjelp`)}>
      <legend>{ENDRINGSORDREN.kraveneIPosten}</legend>
      <p class="hjelp" id={id(`${p.id}-kravhjelp`)}>{ENDRINGSORDREN.kraveneIPostenHjelp(spor)}</p>
      {#each kravene.filter((k) => kanInngaaI(p, k, sakene)) as k (k.noekkel)}
        {@const med = p.kravene.includes(k.noekkel)}
        {@const annen = postenMed(valg, k.noekkel)}
        <label class="krav">
          <input
            type="checkbox"
            checked={med}
            disabled={med && p.kravene.length === 1}
            onchange={(e) => velgKrav(p, k, e.currentTarget.checked)}
          />
          <span
            >{kravnavn(k, sakene)} <span class="om">· {om(p, k)}</span>
            {#if !med && annen && annen.kravene.length === 1}
              <span class="foelge">{ENDRINGSORDREN.fjernesVedSamling(postnummer(valg, annen))}</span
              >
            {/if}
          </span>
        </label>
        {#if !med && tattUtAv[p.id]?.includes(k.noekkel)}
          <p class="foelge" role="status">
            {(spor === 'frist' ? ENDRINGSORDREN.tattUtFristen : ENDRINGSORDREN.tattUt)(
              kravnavn(k, sakene),
              nr
            )}
          </p>
        {/if}
      {/each}
    </fieldset>

    {#if p.spor === 'vederlag'}
      <Valg
        navn={id(`${p.id}-form`)}
        spoersmaal={ENDRINGSORDREN.form}
        valg={ENDRINGSORDREN.former}
        stablet
        bind:verdi={
          () => p.form,
          (v: Formvalg | null) => {
            p.form = v;
            onendret?.();
          }
        }
        feil={feil?.felt === 'form' ? feil.tekst : null}
      />
      {#if p.form === 'tilbud'}
        <Linjefelt
          id={id(`${p.id}-beloep`)}
          etikett={ENDRINGSORDREN.beloep}
          enhet="kr"
          bredde="tall"
          inputmode="numeric"
          paakrevd
          bind:verdi={p.beloep}
          feil={feil?.felt === 'beloep' ? feil.tekst : null}
          oninput={() => {
            delete feilIPosten[p.id];
            onendret?.();
          }}
        />
      {:else if p.form === 'regningsarbeid'}
        {@const krevdOverslag =
          iPosten.length === 1 && iPosten[0].spor === 'vederlag' ? iPosten[0].overslag : null}
        <Linjefelt
          id={id(`${p.id}-overslag`)}
          etikett={ENDRINGSORDREN.overslag}
          hjelp={ENDRINGSORDREN.overslagHjelp}
          enhet="kr"
          bredde="tall"
          inputmode="numeric"
          valgfri
          bind:verdi={p.overslag}
          feil={feil?.felt === 'overslag' ? feil.tekst : null}
          oninput={() => {
            delete feilIPosten[p.id];
            onendret?.();
          }}
        >
          {#if krevdOverslag !== null}
            <p class="under-felt">
              {ENDRINGSORDREN.overslagetTilTe(kroner(krevdOverslag))}
              <Knapp
                variant="lenke"
                kompakt
                onclick={() => {
                  p.overslag = String(krevdOverslag);
                  onendret?.();
                }}>{ENDRINGSORDREN.brukOverslaget}</Knapp
              >
            </p>
          {/if}
        </Linjefelt>
      {/if}
    {:else}
      {@const frister = fristeneI(p, sakene)}
      {@const enighet =
        iPosten.length === 1 && iPosten[0].spor === 'frist' ? iPosten[0].enighet : null}
      {#each frister as f (f.noekkel)}
        {@const avtalt = enighet?.[f.noekkel]}
        {@const skrevet = dagene(p.dager[f.noekkel] ?? '')}
        <Linjefelt
          id={id(`${p.id}-${idFor(`dager-${f.noekkel}`)}`)}
          etikett={frister.length > 1
            ? f.betegnelse
            : iPosten.length > 1
              ? ENDRINGSORDREN.antallDagerSamlet
              : ENDRINGSORDREN.antallDager}
          hjelp={avtalt !== undefined ? ENDRINGSORDREN.enigeOm(dager(avtalt), f.betegnelse) : null}
          enhet="dager"
          bredde="tall"
          inputmode="numeric"
          paakrevd
          bind:verdi={p.dager[f.noekkel]}
          feil={feil?.felt === `dager-${f.noekkel}` ? feil.tekst : null}
          oninput={() => {
            delete feilIPosten[p.id];
            onendret?.();
          }}
        >
          {#if avtalt !== undefined && skrevet !== undefined && skrevet !== avtalt}
            <p class="under-felt">
              {ENDRINGSORDREN.avvikerFraEnigheten}
              <Knapp
                variant="lenke"
                kompakt
                onclick={() => {
                  p.dager[f.noekkel] = String(avtalt);
                  onendret?.();
                }}>{ENDRINGSORDREN.brukDagene(dager(avtalt))}</Knapp
              >
            </p>
          {/if}
        </Linjefelt>
      {/each}
    {/if}

    <div class="postfot">
      <Knapp variant="primaer" onclick={() => ferdig(p)}>{ENDRINGSORDREN.ferdig}</Knapp>
      <Knapp variant="lenke" dempet onclick={() => fjernPost(p)}>{ENDRINGSORDREN.fjernPosten}</Knapp
      >
    </div>
  </div>
{/snippet}

{#snippet aapentKrav(k: KravISkjemaet)}
  {@const avslatt = valg.avslag.includes(k.noekkel)}
  {@const omtale = kravomtale(k, sakene)}
  <div class="valget" role="group" aria-labelledby={id(`krav-${idFor(k.noekkel)}-tittel`)}>
    <h3 id={id(`krav-${idFor(k.noekkel)}-tittel`)} tabindex="-1">
      {avslatt ? ENDRINGSORDREN.avslaattTittel(omtale) : ENDRINGSORDREN.utenValgTittel(omtale)}
    </h3>
    <p>
      {avslatt ? ENDRINGSORDREN.avslaattTekst : ENDRINGSORDREN.utenValgTekst}
    </p>
    <div class="handlingene">
      <Knapp onclick={() => svarMedEgenPost(k)}>{ENDRINGSORDREN.egenPost}</Knapp>
      {#each poster.filter((p) => kanInngaaI(p, k, sakene)) as p (p.id)}
        <Knapp variant="lenke" onclick={() => svarMedPost(k, p)}
          >{ENDRINGSORDREN.inngaarIPost(postnummer(valg, p))}</Knapp
        >
      {/each}
      {#if avslatt}
        <Knapp variant="lenke" onclick={() => angre(k)}>{ENDRINGSORDREN.angreAvslaget}</Knapp>
      {:else}
        <Knapp variant="lenke" onclick={() => avslaa(k)}>{ENDRINGSORDREN.avslaaKravet}</Knapp>
      {/if}
      <Knapp variant="lenke" dempet onclick={() => aapne(null, id(`svar-${idFor(k.noekkel)}`))}
        >{ENDRINGSORDREN.lukkValget}</Knapp
      >
    </div>
  </div>
{/snippet}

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
      <li>
        {#if aapen === `post:${p.id}`}
          {@render aapenPost(p)}
        {:else}
          <div class="rad" class:hode={iPosten.length > 1}>
            <span class="nr">{nr}</span>
            {#if iPosten.length === 1}
              {@render kravcelle(iPosten[0])}
              {@render celler(krevd(iPosten[0]), 'tall')}
            {:else}
              <p class="hva"><b>{ENDRINGSORDREN.samlet(iPosten.length)}</b></p>
              <div class="tall"></div>
            {/if}
            {@render celler(gir(p), 'tall gir')}
            <Knapp
              variant="lenke"
              kompakt
              dempet
              id={id(`endre-${p.id}`)}
              aria-label={ENDRINGSORDREN.endrePost(nr)}
              onclick={() => aapnePost(p)}>{ENDRINGSORDREN.endre}</Knapp
            >
          </div>
          {#if iPosten.length > 1}
            <ul class="delene">
              {#each iPosten as k (k.noekkel)}
                <li class="rad del">
                  <span class="nr"></span>
                  {@render kravcelle(k)}
                  {@render celler(krevd(k), 'tall')}
                </li>
              {/each}
            </ul>
          {/if}
        {/if}
      </li>
    {/each}
    {#each utenPost as k (k.noekkel)}
      {@const avslatt = valg.avslag.includes(k.noekkel)}
      <li>
        <div class="rad">
          <span class="nr"></span>
          {@render kravcelle(k)}
          {@render celler(krevd(k), 'tall')}
          <div class="tall gir">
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
            aria-expanded={aapen === `krav:${k.noekkel}`}
            onclick={() =>
              aapne(
                aapen === `krav:${k.noekkel}` ? null : `krav:${k.noekkel}`,
                id(`krav-${idFor(k.noekkel)}-tittel`)
              )}>{avslatt ? ENDRINGSORDREN.endre : ENDRINGSORDREN.svar}</Knapp
          >
        </div>
        {#if aapen === `krav:${k.noekkel}`}{@render aapentKrav(k)}{/if}
      </li>
    {/each}
  </ul>
  {#if sum !== null}
    <div class="rad sum">
      <span class="nr"></span>
      <p class="hva">{ENDRINGSORDREN.sumFasteBeloep}</p>
      <div class="tall"></div>
      <div class="tall gir"><span class="verdi">{kroner(sum)}</span></div>
    </div>
  {/if}
{/if}

<style>
  /* Leselinjene i kolonner (skissen versjon 12, `.poster`): nummeret, kravet, det krevde, det
     endringsordren gir og handlingen. */
  .rad {
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr) 150px 170px 64px;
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
  .poster > li {
    border-bottom: var(--rule);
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
    color: var(--ink);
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
  .sum {
    border-bottom: 0;
  }
  .sum .hva {
    font-weight: 600;
    color: var(--ink);
  }
  .hoeyre {
    text-align: right;
  }
  .dempet {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  /* Den åpne posten erstatter leselinja (skissen, `.aapen-post`). */
  .aapen,
  .valget {
    display: grid;
    gap: var(--spacing-4);
    justify-items: start;
    margin: var(--spacing-2) 0 var(--spacing-3);
    padding: var(--spacing-5);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
  }
  .aapen > :global(*) {
    max-width: 100%;
  }
  h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }
  h3:focus {
    outline: none;
  }
  h3 .nr {
    margin-right: var(--spacing-2);
  }
  .valget p {
    margin: 0;
    color: var(--ink-2);
    font-size: 14px;
  }
  .kravvalg {
    display: grid;
    gap: var(--spacing-2);
    margin: 0;
    padding: 0;
    border: 0;
  }
  .kravvalg legend {
    padding: 0;
    font-weight: 600;
    color: var(--ink);
  }
  .hjelp {
    margin: 0 0 var(--spacing-1);
    color: var(--ink-3);
    font-size: 14px;
  }
  .krav {
    display: flex;
    gap: var(--spacing-3);
    align-items: baseline;
    min-height: 32px;
    color: var(--ink);
    font-size: 14px;
    cursor: pointer;
  }
  .krav input {
    flex: none;
    width: 18px;
    height: 18px;
    accent-color: var(--ink);
  }
  .krav input:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .om {
    color: var(--ink-3);
  }
  .foelge {
    display: block;
    margin: 0;
    color: var(--ink-2);
    font-size: 14px;
  }
  p.foelge {
    padding-left: calc(18px + var(--spacing-3));
  }
  .under-felt {
    margin: 0;
    color: var(--ink-2);
    font-size: 14px;
  }
  .postfot,
  .handlingene {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-4);
  }
  .postfot {
    width: 100%;
    justify-content: space-between;
  }
  /* Smalt står kravet over tallene, og overskriftene faller bort. */
  @media (max-width: 640px) {
    .kolonner {
      display: none;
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
  }
</style>
