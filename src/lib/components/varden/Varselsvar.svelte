<!--
  BH svarer på et varsel som står alene (G-9 i BF-14, G-7 i BF-37, VS-U146 punkt 16), i samme svarskjema som svaret
  på kravet, med bare varselet (designdelen i VS-U77). Svaret er et vanlig svar i sporet varselet
  står i, og `gjelder` er varselet (VS-U79, VS-U96 punkt 32). Et nytt svar erstatter det forrige
  (VS-U96 punkt 33). Kjernen lager brevet og avviser det den ikke godtar. Er varselet lagt til
  mellom to krav, viser et kort i høyre kolonne svarene på kravpostene fra forrige brev, bare til
  lesing (VS-U65).
-->
<script lang="ts">
  import { SVARTITTEL_PAA_VARSELET } from '#kjerne/frosset/brevtittel.ts';
  import { FORHOLDET } from '#kjerne/frosset/tekst.ts';
  import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
  import { type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import {
    iKjedenTil,
    svarsporet,
    innsigelsenGjelderIkke,
    varseletFoerBrevet,
    type VarseletAlene,
  } from '#lib/kjernesak/vederlagskrav.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kravpost } from '#kjerne/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import { foresporselsvalg, fristpunktForSpoersmaal } from '#lib/kjernesak/fristsvar.ts';
  import { endreValg, valgliste, vedSpesifiseringen, veiledning } from './foresporsler';
  import Avkrysninger from './Avkrysninger.svelte';
  import TidligereInnsigelse from './TidligereInnsigelse.svelte';
  import Valg from './Valg.svelte';
  import Forholdsgrunn from './Forholdsgrunn.svelte';
  import Gjelderhvis from './Gjelderhvis.svelte';
  import Subsidiaersetning from './Subsidiaersetning.svelte';
  import Knapp from './Knapp.svelte';
  import Stoettekort from './Stoettekort.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Svarskjema from './Svarskjema.svelte';
  import { innsigelseneISkjemaet, innsigelseneVed, oppgivelsen } from './innsigelser';
  import Knapperad from './Knapperad.svelte';
  import Varselspoersmaal from './Varselspoersmaal.svelte';
  import {
    kravetIKortform,
    tomtVarselsvar,
    utenTekster,
    utfyltVarselsvalg,
    varselsvaret,
    innsigelsenI,
    type Varselsvalg,
  } from './kommandoer';
  import { brevMedUtsagn, brevene, brevet, standpunktene } from './lesing';
  import type { Innsigelsen } from './svarlagene';
  import {
    manglene,
    medHenvisningen,
    stilt,
    ubesvart,
    ugyldig,
    valgfri,
    utenInnsigelse,
    varseletRammer,
  } from './svarskjema';
  import {
    FORHOLDSSVAR,
    FRISTSVAR,
    FORESPORSELEN,
    gjelderIkkeTekst,
    grunntekst,
    HANDLINGENE,
    leselinjene,
    SKJEMA,
    SVARSKJEMA,
    VARSELSVARET,
    VEDERLAGET,
    standpunkttekst,
  } from './tekster';

  let {
    kjernesak,
    u,
    varselet,
    valg = $bindable(tomtVarselsvar()),
    onbrevkontroll,
    onforkast,
    onforholdet,
    nyttSvarPaaKravet = null,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Varselet svaret gjelder (`varseletSvaretPaa`). */
    varselet: VarseletAlene;
    /** Valgene står når BH går til brevkontrollen og tilbake. */
    valg?: Varselsvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** BH har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
    /** Åpner siden for forholdet uten å forkaste svarutkastet. */
    onforholdet?: () => void;
    /**
     * Åpner et nytt svar på kravet når kjernen tilbyr det (VS-U65), `'ikke bygget'` når Varden
     * ikke har skjemaet for det (#1636), og `null` når kjernen ikke tilbyr det.
     */
    nyttSvarPaaKravet?: (() => void) | 'ikke bygget' | null;
  } = $props();
  const uid = $props.id();

  const hjemmel = $derived(varselet.hjemmel);
  const spor = $derived(svarsporet(hjemmel));
  const etter336 = $derived(hjemmel === '33.6.1' || hjemmel === '33.6.2');
  const kilder = $derived.by(() => {
    if (hjemmel === '33.6.1') return vedSpesifiseringen(u, varselet.id);
    if (hjemmel === '33.6.2')
      return foresporselsvalg(u, 'BH', valg.foresporsler).filter((f) => f.svar === varselet.id);
    return [];
  });
  const valgte = $derived(valg.foresporsler ?? (kilder.length === 1 ? [kilder[0]!.valg] : []));
  const medValg = $derived(hjemmel === '33.6.2' ? { ...valg, foresporsler: valgte } : valg);
  // Brevet svaret gjelder: kravversjonen når kravet selv er varselet (VS-U96 punkt 38).
  const varselbrevet = $derived(brevMedUtsagn(u, varselet.kravversjon ?? varselet.id));
  const innsigelsene = $derived(
    innsigelseneVed(innsigelseneISkjemaet(u, spor, varselet.id), hjemmel).filter((x) =>
      hjemmel === '33.6.2' ? valgte.some((f) => f.element === x.gjelder) : x.gjelder === varselet.id
    )
  );
  const utkast = $derived(varselsvaret(utenTekster(medValg), varselet, kjernesak.regler));
  const nyttSvarI = (k: Record<string, unknown>) => {
    const etter = kjernesak.forhaandsvist(k);
    const s = etter?.spor[spor].svarPaaVarsler.findLast(iKjedenTil(varselet));
    // Svaret fryses med det gjeldende svaret på forholdet (OV-U32).
    return s && s.id !== varselet.forrigeSvar
      ? standpunktene(s, etter!, etter!.spor.forhold.gjeldendeSvar)
      : [];
  };
  const nyeStandpunkter = $derived(nyttSvarI(utkast));
  // Hva som stilles, er påkrevd og avvises, lest av kjernen med de samme kontrollene som
  // sendingen (#2821). Før kjernen har svart: spørsmålet står, og ingenting er påkrevd eller ugyldig.
  const spoersmaalene = $derived(
    kjernesak.varselskjema(
      Array.isArray(utkast.svar) ? (utkast.svar[0] as never) : (utkast.svar as never),
      varselet
    ) ?? null
  );
  const felt = $derived(
    hjemmel === '33.6.1'
      ? 'spesifisert_krav_ok'
      : hjemmel === '33.6.2'
        ? 'foresporsel_svar_ok'
        : 'varslet_i_tide'
  );
  const varselpunkt = $derived(etter336 ? fristpunktForSpoersmaal(felt)! : hjemmel);
  const varselStilt = $derived(stilt(spoersmaalene, felt));
  const begrunnelseAlene = $derived(
    hjemmel === '33.6.2' && stilt(spoersmaalene, 'begrunnelse_ikke_svar')
  );
  const justeringStilt = $derived(stilt(spoersmaalene, 'godtar_justering'));
  const varselUbesvart = $derived(ubesvart(spoersmaalene, felt));
  const justeringUbesvart = $derived(ubesvart(spoersmaalene, 'godtar_justering'));
  const varselValgfri = $derived(valgfri(spoersmaalene, 'varslet_i_tide'));
  const justeringValgfri = $derived(valgfri(spoersmaalene, 'godtar_justering'));
  // OV-U32, VS-U4: det varselet og justeringen gjelder hvis, lest av kjernen, også før de er
  // besvart (`utfyltVarselsvalg`).
  const utfylt = $derived(
    hjemmel !== '34.4' &&
      (etter336
        ? valg.omSvaret == null
        : valg.omVarselet === null || (hjemmel === '34.3.3' && valg.godtarJustering === null))
      ? nyttSvarI(
          varselsvaret(utenTekster(utfyltVarselsvalg(medValg, hjemmel)), varselet, kjernesak.regler)
        )
      : nyeStandpunkter
  );
  // KA-U64: standpunktet etter § 34.4 har ikke noe lag.
  const gjelderHvis = (art: 'rettidighet' | 'justering' | 'spesifisering'): Innsigelsen[] =>
    hjemmel === '34.4'
      ? []
      : (utfylt.find(
          (l) =>
            'standpunkt' in l &&
            l.standpunkt.art === art &&
            (l.standpunkt.art !== 'rettidighet' || l.standpunkt.hjemmel === hjemmel)
        )?.vilkaar ?? []);
  const varseletGjelderHvis = $derived(
    gjelderHvis(hjemmel === '33.6.1' ? 'spesifisering' : 'rettidighet')
  );
  const justeringenGjelderHvis = $derived(gjelderHvis('justering'));

  const linjer = $derived(
    nyeStandpunkter.map((l) => {
      // OV-U32: lagene svaret på forholdet opptar, står foran, i punktet «Forholdet».
      if ('grunn' in l)
        return {
          punkt: FORHOLDET,
          tekst: grunntekst(l.grunn, true, l.brev),
          ...('lag' in l ? { lag: l.lag } : {}),
          vilkaar: l.vilkaar,
          heller: l.heller,
        };
      const s = l.standpunkt;
      return {
        punkt: s.art === 'justering' ? 'justering' : varselpunkt,
        tekst: oppgivelsen(s, innsigelsene) ?? standpunkttekst(s, true),
        ...('lag' in l ? { lag: l.lag } : {}),
        vilkaar: l.vilkaar,
        heller: l.heller,
      };
    })
  );

  const varselpunktet = $derived(VARSELSVARET.punktet(hjemmel));
  /** Punktet i panelet med linjene slik kjernen skriver dem, eller statusen før svaret. */
  const punktet = (punkt: string, navn: string, foerSvaret: string) => {
    const iPunktet = linjer.filter((l) => l.punkt === punkt);
    return {
      punkt,
      navn,
      anker: `${uid}-sp-${punkt === 'justering' ? 'justeringen' : 'varselet'}`,
      besvart: iPunktet.length > 0,
      linjer: iPunktet.length ? iPunktet : [{ tekst: foerSvaret }],
    };
  };
  const egnePunkter = $derived(
    hjemmel !== '34.3.3'
      ? [punktet(varselpunkt, varselpunktet, SKJEMA.ikkeBesvart)]
      : [
          punktet(hjemmel, varselpunktet, SKJEMA.ikkeBesvart),
          punktet('justering', VARSELSVARET.justeringen, SKJEMA.ikkeBesvart),
        ]
  );
  const punkteneForVarselet = $derived(egnePunkter);
  const forholdet = $derived(linjer.filter((l) => l.punkt === FORHOLDET));
  const skjemapunkter = $derived([
    ...(forholdet.length
      ? [{ punkt: FORHOLDET, navn: SKJEMA.forholdspunktet, linjer: forholdet }]
      : []),
    ...punkteneForVarselet,
  ]);
  // VS-U110: `utenInnsigelseAvvisning` i `nyttelast.ts`.
  const manglendeStandpunkt = $derived.by(() => {
    if (!varselStilt) return null;
    if (varselUbesvart) {
      if (hjemmel === '33.6.1') return FRISTSVAR.manglerSpesifisering;
      if (hjemmel === '33.6.2') return FRISTSVAR.manglerForesporsel;
      return SKJEMA.manglerInnsigelsen(hjemmel);
    }
    return spoersmaalene?.utenInnsigelse || utenInnsigelse(spoersmaalene, valg)
      ? VARSELSVARET.utenInnsigelse
      : null;
  });
  const mangler = $derived(
    manglene(uid, [
      {
        felt: 'foresporsler',
        post: null,
        tekst: ubesvart(spoersmaalene, 'foresporsler')
          ? FORESPORSELEN.manglerValg
          : ugyldig(spoersmaalene, 'foresporsler')
            ? FORESPORSELEN.endret
            : null,
      },
      { felt: 'varsel', post: null, tekst: manglendeStandpunkt },
      {
        felt: 'justering',
        post: null,
        tekst: justeringStilt && justeringUbesvart ? SKJEMA.manglerJustering : null,
      },
    ])
  );
  // Svaret på kravet som gjelder, med brevet og kravpostene, til kortet i høyre kolonne (VS-U65).
  let ikkeBygget = $state(false);
  const forrigeSvar = $derived.by(() => {
    if (spor !== 'vederlag') return null;
    const { gjeldendeKrav: krav, gjeldendeSvar: svar } = u.spor.vederlag;
    if (!krav || !svar || svar.gjelder !== krav.id) return null;
    // Bare et varsel lagt til etter en kravversjon står mellom to krav (#2358).
    const alle = brevene(u);
    const plass = (id: string) => alle.findIndex((b) => b.id === id);
    const varselet = varselbrevet ? plass(varselbrevet.id) : -1;
    const krevd = u.spor.vederlag.krav.map((k) => plass(k.dokument)).filter((i) => i >= 0);
    if (varselet < 0 || !krevd.some((i) => i < varselet)) return null;
    const brev = brevet(u, svar.dokument);
    return brev && { brev, poster: kravposterI(krav), linjer: standpunktene(svar, u) };
  });

  /** Svaret på kravposten, etter standpunktet før (MM-U50). */
  const leselinje = (f: NonNullable<typeof forrigeSvar>, p: Kravpost) => {
    const annen = innsigelsenGjelderIkke(u, f.brev.id).get(p.id);
    return leselinjene(
      f.linjer,
      p,
      VEDERLAGET.lagetVilkaar,
      varseletFoerBrevet(u, p, f.brev.id)?.iTide === false,
      annen
        ? gjelderIkkeTekst(brevet(u, annen.dokument)!, p.betegnelse, annen.annetVarsel !== null)
        : null
    );
  };
  // VS-U77 punkt 30 og 31: svaret på varselet gir ingen enighet og ikke noe sammenfall.
  const virkninger: string[] = [];
</script>

{#snippet nyttSvaret()}
  {#if nyttSvarPaaKravet}
    {@const aapne = nyttSvarPaaKravet}
    <Knapp
      variant="lenke"
      kompakt
      iFlukt
      onclick={() => (aapne === 'ikke bygget' ? (ikkeBygget = true) : aapne())}
      >{VARSELSVARET.nyttSvarPaaKravet}</Knapp
    >
    {#if aapne === 'ikke bygget'}
      <!-- Den levende regionen står fra start, så teksten leses opp når den kommer (#1636). -->
      <p class="dempet" role="status">{ikkeBygget ? HANDLINGENE.ikkeBygget : ''}</p>
    {/if}
  {/if}
{/snippet}

{#snippet svareneFoer()}
  {#if forrigeSvar}
    {@const f = forrigeSvar}
    <!-- Et lite kort i høyre kolonne, fordi svarene ikke er en del av brevet (VS-U65,
       oppdragsgiver 25.11 i #2358). -->
    <Stoettekort
      id={`${uid}-svarene-foer`}
      tittel={VARSELSVARET.svareneFoer(f.brev)}
      bunn={nyttSvarPaaKravet ? nyttSvaret : undefined}
    >
      <!-- Den andre setningen viser til lenken, så den står bare med lenken (MM-U25). -->
      <p class="dempet">
        {VARSELSVARET.svareneStaar}{#if nyttSvarPaaKravet}{` ${VARSELSVARET.endreDem}`}{/if}
      </p>
      <ul>
        {#each f.poster as p (p.id)}
          {@const lest = leselinje(f, p)}
          <li>
            <strong
              ><span class="betegnelse">{p.betegnelse}</span>
              {p.beskrivelse}</strong
            >
            <span class="krav"
              ><span class="visually-hidden">{SVARSKJEMA.kravetKolonne}:</span>
              {kravetIKortform(p)}</span
            >
            <span class="visually-hidden">{VARSELSVARET.svaretI(f.brev)}:</span>
            {#each lest as l, i (i)}<span>{l}</span>{:else}<span class="dempet"
                >{SKJEMA.ikkeBesvart}</span
              >{/each}
          </li>
        {/each}
      </ul>
    </Stoettekort>
  {/if}
{/snippet}

<Svarskjema
  {kjernesak}
  {onforholdet}
  {u}
  {spor}
  tittel={SVARTITTEL_PAA_VARSELET[hjemmel]}
  svarerPaa={varselbrevet}
  {utkast}
  medTekstene={(punktene) => varselsvaret(medValg, varselet, kjernesak.regler, punktene)}
  bind:tekster={valg}
  {virkninger}
  {mangler}
  begrunnelserISkjemaet={punkteneForVarselet}
  {skjemapunkter}
  {onbrevkontroll}
  {onforkast}
  stoettekort={svareneFoer}
  skjemanavn
>
  {#snippet spoersmaal(feil, begrunnelse)}
    {#snippet vilkaaret(i: Innsigelsen)}
      {#if i.art === 'grunn'}
        <Forholdsgrunn grunn={i.grunn} brev={i.brev} {onforholdet} />
      {:else}
        <!-- Innsigelsen mot varselet, eller avslaget på justeringen, som går foran den (VS-U158). -->
        <a href={`#${uid}-${i.art === 'justering' ? 'justering' : 'varsel'}`}
          >{VEDERLAGET.innsigelsen(i)}</a
        >
      {/if}
    {/snippet}
    {#snippet foranVarselet()}
      <Gjelderhvis
        id={`${uid}-varsel-forutsetninger`}
        liste={varseletGjelderHvis}
        punkt={vilkaaret}
      />
    {/snippet}
    {#snippet foranJusteringen()}
      <Gjelderhvis
        id={`${uid}-justering-forutsetninger`}
        liste={justeringenGjelderHvis}
        punkt={vilkaaret}
      />
    {/snippet}
    {#snippet etterVarselet()}
      <Subsidiaersetning
        vis={!!innsigelsenI(valg.omVarselet) && varseletRammer([justeringenGjelderHvis], hjemmel)}
      />
      {@render begrunnelse(hjemmel)}
    {/snippet}
    <!-- Punktene i brevet, med samme nummer, og blekkstreken ved punktet som venter på svar
       (`system.md`, «Utkastet er brevet mens det skrives»). -->
    {@const h = medHenvisningen(varselpunktet)}
    <Spoersmaal
      id={`${uid}-sp-varselet`}
      aktiv={hjemmel !== '34.3.3' && varselUbesvart}
      tittel={h.tittel}
      hjemmel={h.hjemmel}
    >
      {#if varselet.arbeid}<p class="dempet">
          {VARSELSVARET.arbeidet(hjemmel, varselet.arbeid)}
        </p>{/if}
      {#if etter336}
        {#if hjemmel === '33.6.2'}
          <Avkrysninger
            id={`${uid}-foresporsler`}
            spoersmaal={FORESPORSELEN.velg}
            valg={valgliste(u, kjernesak, kilder).map((k) => ({
              ...k,
              laast: kilder.length === 1,
            }))}
            stablet
            erValgt={(id) => valgte.some((f) => f.element === id)}
            onendre={(id, paa) => (valg.foresporsler = endreValg(kilder, valgte, id, paa))}
            feil={feil(`${uid}-foresporsler`)}
          />
        {:else}
          {#each valgliste(u, kjernesak, kilder) as f (f.verdi)}
            <p class="dempet">{f.tekst} {f.forklaring.join(' ')}</p>
          {/each}
        {/if}
        {#if kilder.length}
          {#each veiledning(kilder.some((k) => k.kilde === 'dokument')) as linje (linje)}
            <p class="dempet">{linje}</p>
          {/each}
        {/if}
        {@render foranVarselet()}
        <TidligereInnsigelse
          id={`${uid}-foer`}
          {innsigelsene}
          svaret={valg.omSvaret === 'ingen' ? SKJEMA.girOppInnsigelsen : undefined}
        />
        <Valg
          navn={`${uid}-varsel`}
          spoersmaal={hjemmel === '33.6.1'
            ? FRISTSVAR.spesifiseringSpoersmaal
            : FRISTSVAR.begrunnelseSpoersmaal}
          valg={[
            { verdi: 'ingen' as const, tekst: SKJEMA.korteVarselsvar.ingen },
            {
              verdi: 'for_sent' as const,
              tekst:
                hjemmel === '33.6.1' ? FRISTSVAR.spesifisertForSent : FRISTSVAR.foresporselForSent,
            },
            ...(hjemmel === '33.6.2'
              ? [
                  { verdi: 'mangler' as const, tekst: FRISTSVAR.svarMangler },
                  { verdi: 'for_sent_og_mangler' as const, tekst: FRISTSVAR.svarManglerOgForSent },
                ]
              : []),
            ...(begrunnelseAlene
              ? [{ verdi: 'ikke_svar' as const, tekst: FRISTSVAR.begrunnelseIkkeSvar }]
              : []),
          ]}
          bind:verdi={
            () => valg.omSvaret ?? null, (v: Varselsvalg['omSvaret']) => (valg.omSvaret = v)
          }
          feil={feil(`${uid}-varsel`)}
          beskrevetAv={innsigelsene.length ? `${uid}-foer` : undefined}
          stablet
        />
        {#if valg.omSvaret === 'ikke_svar'}<p class="dempet">{FRISTSVAR.utenVirkning}</p>{/if}
        {@render begrunnelse(varselpunkt)}
      {:else}
        <Varselspoersmaal
          navn={`${uid}-varsel`}
          hjemmel={varselet.hjemmel}
          spoersmaal={FORHOLDSSVAR.varselSpoersmaal(false)}
          bind:svaret={valg.omVarselet}
          valgfri={varselValgfri}
          valgfriHjelp={null}
          aapen
          {innsigelsene}
          feil={feil(`${uid}-varsel`)}
          overskrift={`${uid}-sp-varselet`}
          beskrevetAv={varseletGjelderHvis.length ? `${uid}-varsel-forutsetninger` : undefined}
          foran={foranVarselet}
          children={etterVarselet}
        />
      {/if}
    </Spoersmaal>
    {#if hjemmel === '34.3.3'}
      {@const h = medHenvisningen(VARSELSVARET.justeringen)}
      <Spoersmaal
        id={`${uid}-sp-justeringen`}
        aktiv={justeringUbesvart}
        tittel={h.tittel}
        hjemmel={h.hjemmel}
      >
        {@render foranJusteringen()}
        <Knapperad
          navn={`${uid}-justering`}
          spoersmaal={SKJEMA.justeringSpoersmaalKort}
          valgfri={justeringValgfri}
          beskrevetAv={justeringenGjelderHvis.length
            ? `${uid}-justering-forutsetninger`
            : undefined}
          valg={[
            { verdi: true, tekst: SKJEMA.godkjennerJustering },
            { verdi: false, tekst: SKJEMA.bestriderJustering },
          ]}
          bind:verdi={valg.godtarJustering}
          feil={feil(`${uid}-justering`)}
        />
        {@render begrunnelse('justering')}
      </Spoersmaal>
    {/if}
  {/snippet}
</Svarskjema>

<style>
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  ul {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  /* Posten, kravet og svaret under hverandre, som de lukkede postene på smal skjerm. */
  li {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: var(--spacing-3) 0;
    border-bottom: var(--rule-subtle);
    font-size: 14px;
    color: var(--ink-2);
  }
  li:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }
  li strong {
    color: var(--ink);
    font-weight: 600;
  }
  .betegnelse,
  .krav {
    font-variant-numeric: tabular-nums;
  }
  .betegnelse {
    margin-inline-end: var(--spacing-2);
  }
  .krav {
    color: var(--ink-3);
  }
</style>
