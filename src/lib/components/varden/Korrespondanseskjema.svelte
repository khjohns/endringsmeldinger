<!--
  Korrespondanse en part har sendt utenfor løsningen, lagt til i saken (OV-U79, OV-U80, OV-U98),
  som prototypen `grunnlagsoversikt.html#reg-skjema` (arbeidsvalget 16.11 i #807, BF-49). Først
  korrespondansen med avsenderen, så «Hva er det etter kontrakten?», med kategoriene kjernen tilbyr
  for datoen og avsenderen (G-1). Dokumentasjonen, varslene og aksepten legges til herfra, også
  varsler i flere spor i ett brev (#2455). Et krav eller et svar åpner skjemaet for det i samme
  forløp, som viser til korrespondansen. Kjernen avviser det den ikke godtar.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Part, Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Datofelt from './Datofelt.svelte';
  import Formdrakt from './Formdrakt.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Knapp from './Knapp.svelte';
  import Korrespondansen from './Korrespondansen.svelte';
  import Manglene from './Manglene.svelte';
  import { SMAL, medietreff } from './medie.svelte';
  import Panelramme from './Panelramme.svelte';
  import Sammekorrespondanse from './Sammekorrespondanse.svelte';
  import Sendeknapp from './Sendeknapp.svelte';
  import Utkaststempel from './Utkaststempel.svelte';
  import Valg from './Valg.svelte';
  import { sendeflyt } from './sendeflyt.svelte';
  import Valgfri from './Valgfri.svelte';
  import { aksepten, nyVersjonAvPaaberopelsen } from './kommandoer';
  import {
    dokumentasjonen,
    fyllesUtISkjemaet,
    harArbeid,
    kategoriene,
    lagtTil,
    lagttilmangler,
    svareneSomGjaldt,
    tilbudteVarsler,
    tomtLagtTil,
    varselet,
    type Lagttilvalg,
  } from './korrespondansen';
  import Lagttilmerknader from './Lagttilmerknader.svelte';
  import { brevet, sisteKunnskapsdatoen } from './lesing';
  import { fraLista, type Mangel } from './mangler';
  import { vedleggsgrense, vedleggskart } from './nysak';
  import {
    dagensDato,
    KORRESPONDANSEN,
    KUNNSKAPSDATO,
    LEGG_TIL,
    SPORNAVN,
    VEDERLAGSVARSEL,
    type Korrespondansekategori,
  } from './tekster';

  let {
    kjernesak,
    u,
    spor,
    valg = $bindable(tomtLagtTil(spor)),
    onneste,
    onlagttil,
    onavbryt,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Sporet skjemaet er åpnet fra, som kravet, svaret og aksepten gjelder. */
    spor: Spor;
    /** Valgene står når parten går videre til krav- eller svarskjemaet og tilbake. */
    valg?: Lagttilvalg;
    /** Kravet eller svaret fylles ut i skjemaet for det (OV-U80). */
    onneste: (kategori: 'krav' | 'svar') => void;
    /** Dokumentasjonen, varslene, aksepten eller kravet om forholdet er lagt til. */
    onlagttil: (kategori: 'dokumentasjon' | 'varsel' | 'krav' | 'aksept') => void;
    onavbryt: () => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  const grense = vedleggsgrense((fil) => kjernesak.lastOppVedlegg(fil));
  const iDag = dagensDato();
  // G-1: kjernen tilbyr kategoriene for datoen og avsenderen. Før datoen er oppgitt, leses tilbudet
  // på dagen i dag, og før avsenderen er valgt, som parten selv (U-2); kjernen avviser ved sendingen.
  // Bare datoen og avsenderen endrer tilbudet, så kjernen regner ikke på nytt for hvert tegn.
  const dato = $derived(valg.korrespondanse.dato || iDag);
  const avsender = $derived(valg.avsender);
  const tilbudte = $derived(kjernesak.tilbudteLagtTil(dato, avsender));
  // U-12: dokumentasjonen skjemaet legges til på nytt i stedet for.
  const retter = $derived(
    valg.korrespondanse.retter ? brevet(u, valg.korrespondanse.retter) : null
  );
  const kategorier = $derived(kategoriene(kjernesak.part, valg.avsender, spor, u, tilbudte));
  const motparten = $derived(
    valg.avsender !== null && kjernesak.part !== null && valg.avsender !== kjernesak.part
  );
  const varslene = $derived(tilbudteVarsler(tilbudte));
  // U-11 i BF-48: datoen etter punkt 34.1.3 parten sist oppga, ved feltet.
  const sisteKunnskapsdato = $derived(sisteKunnskapsdatoen(u));
  // Et varsel kjernen ikke lenger tilbyr, er ikke valgt.
  const valgteVarsler = $derived(valg.varsler.filter((x) => varslene.includes(x.hjemmel)));
  // Et valg som ikke lenger står, er ikke valgt.
  const kategori = $derived(
    valg.kategori !== null && kategorier.includes(valg.kategori) ? valg.kategori : null
  );

  // Byggherrens svar i sporet som gjaldt på dagen, med brevet hvert står i (arbeidsvalget 16.11,
  // punkt 6, D-9 i BF-49).
  const svarene = $derived(
    svareneSomGjaldt(u, spor, valg.korrespondanse.dato).flatMap((s) => {
      const b = brevet(u, s.dokument);
      return b ? [{ verdi: s.id, tekst: LEGG_TIL.svaretValg(b) }] : [];
    })
  );

  // Et svar som ikke lenger står i sporet, er ikke valgt.
  const svaret = $derived(svarene.some((x) => x.verdi === valg.svar) ? valg.svar : null);
  const vedlegg = $derived(vedleggskart(valg.korrespondanse.vedlegg));
  const kommando = $derived(
    kategori === 'dokumentasjon'
      ? dokumentasjonen(valg, kjernesak.part)
      : kategori === 'varsel'
        ? varselet({ ...valg, varsler: valgteVarsler })
        : kategori === 'aksept' && svaret
          ? lagtTil(aksepten(spor, svaret, kjernesak.regelversjon), valg.korrespondanse)
          : kategori === 'krav' && spor === 'forhold'
            ? lagtTil(nyVersjonAvPaaberopelsen(u, ''), valg.korrespondanse)
            : null
  );
  // Merknadene etter OV-U102–OV-U104 for det som legges til herfra (`Lagttilmerknader`).
  const merknader = $derived(
    (kategori === 'aksept' || kategori === 'krav') && kommando ? kommando : null
  );

  const feltene = $derived(
    lagttilmangler({ ...valg, kategori, svar: svaret, varsler: valgteVarsler })
  );
  const mangler = $derived(
    Object.entries(feltene).map(
      ([felt, tekst]): Mangel => ({ felt: id(felt), post: null, tekst: tekst! })
    )
  );
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  const feil = (felt: string): string | null =>
    flyt.forsoekt ? ((feltene as Record<string, string | undefined>)[felt] ?? null) : null;
  let oppsummering = $state<HTMLElement | null>(null);

  const viderekategori = (k: Korrespondansekategori | null): k is 'krav' | 'svar' =>
    fyllesUtISkjemaet(k, spor);

  function velgVarsel(h: (typeof varslene)[number], valgt: boolean) {
    valg.varsler = valgt
      ? [...valg.varsler, { hjemmel: h, arbeid: '', klarOver: '' }]
      : valg.varsler.filter((x) => x.hjemmel !== h);
  }

  async function send() {
    if (!flyt.kontroller(mangler.length ? () => oppsummering : null)) return;
    const k = kategori;
    if (viderekategori(k)) return onneste(k);
    if (!kommando || k === null) return;
    if (await flyt.leggTil(kommando, vedlegg, LEGG_TIL.ikkeLagtTilFeil)) onlagttil(k);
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
<Formdrakt>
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
            <h2 id={id('tittel')}>
              {retter ? LEGG_TIL.tittelPaaNytt : LEGG_TIL.tittel}
            </h2>
            {#if smal.treff}<Utkaststempel tekst={LEGG_TIL.utkast} />{/if}
          </div>
          <p class="dempet">{retter ? LEGG_TIL.paaNytt(retter) : LEGG_TIL.vurderes}</p>
        </header>

        {#if flyt.forsoekt && mangler.length}
          <Manglene
            tittel={LEGG_TIL.mangler}
            {mangler}
            ongaa={gaaTil}
            bind:element={oppsummering}
          />
        {/if}

        <div class="innhold">
          <Korrespondansen
            {id}
            bind:valg={valg.korrespondanse}
            {feil}
            {grense}
            hva="korrespondanse"
          >
            {#snippet etterTypen()}
              <Valg
                navn={id('avsender')}
                spoersmaal={LEGG_TIL.avsenderen}
                valg={LEGG_TIL.avsendere}
                bind:verdi={() => valg.avsender, (p: Part | null) => (valg.avsender = p)}
                feil={feil('avsender')}
                stablet
                lett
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
              <Valg
                navn={id('kategori')}
                spoersmaal={LEGG_TIL.kategorien}
                valg={kategorier.map((k) => ({ verdi: k, tekst: LEGG_TIL.kategorier[k] }))}
                bind:verdi={() => kategori, (k) => (valg.kategori = k)}
                feil={feil('kategori')}
                hjelp={motparten ? LEGG_TIL.motparten : undefined}
                stablet
                lett
              />

              {#if kategori === 'dokumentasjon'}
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
              {:else if kategori === 'varsel'}
                <fieldset
                  class="gruppe"
                  id={id('varsler')}
                  tabindex="-1"
                  aria-describedby={[
                    id('varsler-hjelp'),
                    id('kapittel-b'),
                    ...(feil('varsler') ? [id('varsler-feil')] : []),
                  ].join(' ')}
                >
                  <legend>{LEGG_TIL.varslene}</legend>
                  <p class="dempet" id={id('varsler-hjelp')}>{LEGG_TIL.varsleneHjelp}</p>
                  <!-- U-5: opplysningen om kapittel B, som ved varselet etter punkt 32.2 (VS-U77 punkt 29). -->
                  <p class="dempet" id={id('kapittel-b')}>{KORRESPONDANSEN.kapittelB}</p>
                  {#each varslene as h (h)}
                    {@const x = valgteVarsler.find((y) => y.hjemmel === h)}
                    <label class:valgt={!!x}>
                      <input
                        type="checkbox"
                        checked={!!x}
                        onchange={(e) => velgVarsel(h, e.currentTarget.checked)}
                      />
                      {LEGG_TIL.varselvalg(LEGG_TIL.varselnavn[h], h)}
                    </label>
                    {#if x && h === '34.1.3'}
                      <div class="under">
                        <Datofelt
                          id={id('klarOver')}
                          etikett={KUNNSKAPSDATO.etikett}
                          hjelp={LEGG_TIL.klarOverHjelp}
                          maks={valg.korrespondanse.dato || iDag}
                          bind:verdi={x.klarOver}
                          feil={feil('klarOver')}
                          valgfri
                        />
                        {#if sisteKunnskapsdato}
                          <p class="dempet">{KUNNSKAPSDATO.fast(sisteKunnskapsdato)}</p>
                        {/if}
                      </div>
                    {:else if x && harArbeid(h)}
                      <div class="under">
                        <Tekstomraade
                          id={id(`arbeid-${h}`)}
                          etikett={VEDERLAGSVARSEL.beskrivelse[h].etikett}
                          hjelp={VEDERLAGSVARSEL.beskrivelse[h].hjelpRegistrert}
                          bind:verdi={x.arbeid}
                          rader={2}
                        />
                      </div>
                    {/if}
                  {/each}
                  {#if feil('varsler')}<p class="feilmelding" id={id('varsler-feil')}>
                      {feil('varsler')}
                    </p>{/if}
                </fieldset>
              {:else if kategori === 'aksept'}
                <Valg
                  navn={id('svar')}
                  spoersmaal={LEGG_TIL.svaret}
                  valg={svarene}
                  bind:verdi={() => svaret, (x) => (valg.svar = x)}
                  feil={feil('svar')}
                  hjelp={LEGG_TIL.svaretHjelp}
                  stablet
                  lett
                />
              {:else if viderekategori(kategori)}
                <p class="dempet">{LEGG_TIL.neste[kategori]}</p>
                {#if kategori === 'krav'}
                  <p class="dempet">{LEGG_TIL.kravetErVarselet}</p>
                {/if}
              {/if}
            {/snippet}
          </Korrespondansen>

          {#if merknader}
            <Lagttilmerknader {kjernesak} {u} {spor} kommando={merknader} {vedlegg} />
          {/if}
        </div>
      </form>
    {/snippet}

    {#snippet hoeyre()}
      <Panelramme fast stegene={false} merke={LEGG_TIL.utkast}>
        <div>
          {#snippet knapprad(knappen: Snippet)}
            <div class="knapper">
              {@render knappen()}
              <Knapp variant="lenke" onclick={onavbryt}>{LEGG_TIL.avbryt}</Knapp>
            </div>
          {/snippet}
          <Sendeknapp {flyt} onclick={send} opptatt={kjernesak.sender} ramme={knapprad}
            >{viderekategori(kategori) ? LEGG_TIL.gaaVidere : LEGG_TIL.leggTil}</Sendeknapp
          >
        </div>
      </Panelramme>
    {/snippet}
  </Arbeidsflate>
</Formdrakt>

<style>
  /* Skjemaet står uten egen ramme, med tittelen som i de andre skjemaene, og panelrammen har
     kanten og luften (`Formdrakt`, `Panelramme`). */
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
  @media (min-width: 1181px) {
    h2 {
      font-size: 27px;
    }
  }
  .innhold {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-5);
    padding: var(--seksjon-luft);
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
  .under {
    padding-left: var(--spacing-8);
  }
  .feilmelding {
    color: var(--danger);
    font-size: 14px;
    font-weight: 500;
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
    text-wrap: pretty;
  }
  .knapper {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-2) var(--spacing-5);
  }
</style>
