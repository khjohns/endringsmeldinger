<!--
  BH svarer bare på varslene i et vederlagskrav der kravet selv er varselet: etter punkt 34.3.3
  første ledd eller 34.4 per kravpost (VS-U96 punkt 38), etter punkt 34.1.2 for hele kravet og etter
  punkt 34.1.3 for den særskilte posten (VS-U138). Skjemaet har mønsteret i svaret på et
  varsel som står alene (`Varselsvar`), med ett punkt per kravpost og spørsmålene fra svaret på
  kravposten (`Varselstandpunkt`, designdelen i VS-U96: samme svarskjema). Svaret er ikke et svar
  på kravet (punkt 39). BH svarer på postene BH vil ta stilling til, minst én. Et nytt svar
  erstatter det forrige (punkt 33). Kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import { FORHOLDET } from '#kjerne/frosset/tekst.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import {
    iKjedenTilVarslene,
    uavklarteForPostene,
    type VarseletIPosten,
    type VarsleneIVederlagskravet,
  } from '#lib/kjernesak/vederlagskrav.ts';
  import type { Standpunkt } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Forholdsgrunn from './Forholdsgrunn.svelte';
  import Gjelderhvis from './Gjelderhvis.svelte';
  import Subsidiaersetning from './Subsidiaersetning.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Svarskjema from './Svarskjema.svelte';
  import Varseldatoer from './Varseldatoer.svelte';
  import Varselstandpunkt from './Varselstandpunkt.svelte';
  import {
    kravetIKortform,
    varsleneITittelen,
    postvarselvalget,
    tomtVarslenesvar,
    utenTekster,
    varseletIPosten,
    hovedvarseletISvaret,
    saerskiltISvaret,
    varslenesvaret,
    type Varslenesvalg,
  } from './kommandoer';
  import {
    brevet,
    brevMedUtsagn,
    kunnskapsdatoenSvaretLesesMed,
    standpunktene,
    standpunktetMedBrevet,
  } from './lesing';
  import { innsigelsenGjaldtIkke } from './varsellinjene';
  import type { Innsigelsen } from './svarlagene';
  import {
    manglene,
    medHenvisningen,
    stilt,
    ubesvart,
    valgfri,
    varseletRammer,
  } from './svarskjema';
  import {
    dato,
    grunntekst,
    SKJEMA,
    VARSELSVARET,
    gjelderIkkeTekst,
    innsigelsenOmVarselet,
    standpunkttekst,
  } from './tekster';

  let {
    kjernesak,
    u,
    varslene,
    valg = $bindable(tomtVarslenesvar()),
    onbrevkontroll,
    onforkast,
    onforholdet,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Kravpostene svaret kan gjelde (`varsleneIVederlagskravet`). */
    varslene: VarsleneIVederlagskravet;
    /** Valgene står når BH går til brevkontrollen og tilbake. */
    valg?: Varslenesvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** BH har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
    /** Åpner siden for forholdet uten å forkaste svarutkastet. */
    onforholdet?: () => void;
  } = $props();
  const uid = $props.id();

  const kravbrevet = $derived(brevMedUtsagn(u, varslene.kravversjon));
  const utkast = $derived(varslenesvaret(utenTekster(valg), varslene, kjernesak.regler));
  const nyttSvarI = (k: Record<string, unknown>) => {
    const etter = kjernesak.forhaandsvist(k);
    const s = etter?.spor.vederlag.svarPaaVarsler.findLast(
      iKjedenTilVarslene(varslene.kravversjon)
    );
    // Svaret sendes fra løsningen, så det fryses med det gjeldende svaret på forholdet (OV-U32).
    return s && s.id !== varslene.forrigeSvar
      ? standpunktene(s, etter!, etter!.spor.forhold.gjeldendeSvar)
      : [];
  };
  const nyeStandpunkter = $derived(nyttSvarI(utkast));
  // Hva som stilles, er påkrevd og valgfritt for hovedvarselet og hver kravpost, lest av kjernen
  // med de samme kontrollene som sendingen (#2840).
  const lag = $derived(
    kjernesak.lagPaaVarsleneIKravet(
      (Array.isArray(utkast.svar) ? utkast.svar[0] : utkast.svar) as never
    ) ?? null
  );
  // OV-U32, VS-U4: det varselet og justeringen gjelder hvis, lest av kjernen også før de er
  // besvart. Som i `Varselsvar` regnes et ubesvart varsel etter § 34.3.3 som innsigelse og en
  // ubesvart justering som bestridt.
  const utfylteValg = $derived(
    Object.fromEntries(
      varslene.poster.map((p) => {
        const v = postvarselvalget(valg, p.post.id);
        return [
          p.post.id,
          p.hjemmel === '34.4'
            ? v
            : {
                varsletITide: v.varsletITide ?? false,
                godtarJustering: v.godtarJustering ?? false,
              },
        ];
      })
    )
  );
  const saerskiltMangler = $derived(
    varslene.saerskiltFoer !== undefined &&
      saerskiltISvaret(valg, varslene.saerskiltFoer) === undefined
  );
  // Utfylt er det samme svaret når alle spørsmålene er besvart, så kjernen kjøres bare én gang.
  const utfylt = $derived(
    !saerskiltMangler &&
      varslene.poster.every(
        (p) =>
          p.hjemmel === '34.4' ||
          (postvarselvalget(valg, p.post.id).varsletITide !== null &&
            postvarselvalget(valg, p.post.id).godtarJustering !== null)
      )
      ? nyeStandpunkter
      : nyttSvarI(
          varslenesvaret(
            utenTekster({
              ...valg,
              poster: utfylteValg,
              ...(saerskiltMangler ? { saerskiltITide: false } : {}),
            }),
            varslene,
            kjernesak.regler
          )
        )
  );
  const gjelderHvis = (p: VarseletIPosten, art: 'rettidighet' | 'justering'): Innsigelsen[] =>
    p.hjemmel === '34.4'
      ? []
      : (utfylt.find(
          (l) =>
            'standpunkt' in l &&
            l.standpunkt.art === art &&
            'gjelder' in l.standpunkt &&
            l.standpunkt.gjelder === p.post.id
        )?.vilkaar ?? []);

  /** VS-U119: varselet etter § 34.1.3 gjelder hvis innsigelsen etter § 34.1.2 ikke gjelder. */
  const saerskiltGjelderHvis = $derived<Innsigelsen[]>(
    utfylt.find(
      (l) =>
        'standpunkt' in l && l.standpunkt.art === 'rettidighet' && l.standpunkt.hjemmel === '34.1.3'
    )?.vilkaar ?? []
  );
  // U-9 i BF-48: datoen totalentreprenøren oppgir etter § 34.1.3 annet ledd.
  const kunnskapsdato = $derived(kunnskapsdatoenSvaretLesesMed(u, null));

  const uavklarte = $derived(uavklarteForPostene(u));
  /** VS-U137 punkt 12: «i tide» sier at innsigelsen for en annen kravpost ikke gjelder denne. */
  const standpunktteksten = (s: Standpunkt): string => {
    const post =
      s.art === 'rettidighet' && s.iTide
        ? varslene.poster.find((p) => p.post.id === s.gjelder)?.post
        : undefined;
    const uavklart = post && uavklarte.get(post.id);
    return uavklart
      ? gjelderIkkeTekst(
          brevet(u, uavklart.dokument)!,
          post.betegnelse,
          uavklart.gjaldt === 'annet_varsel'
        )
      : standpunkttekst(s, true);
  };

  const linjer = $derived(
    nyeStandpunkter.map((l) => {
      if ('grunn' in l)
        return {
          punkt: FORHOLDET,
          tekst: grunntekst(l.grunn, true, l.brev),
          lag: l.lag,
          vilkaar: l.vilkaar,
          heller: l.heller,
        };
      const s = l.standpunkt;
      return {
        punkt:
          s.art === 'rettidighet' && (s.hjemmel === '34.1.2' || s.hjemmel === '34.1.3')
            ? s.hjemmel
            : 'gjelder' in s
              ? s.gjelder
              : '',
        tekst: standpunktteksten(s),
        lag: l.lag,
        vilkaar: l.vilkaar,
        heller: l.heller,
      };
    })
  );
  const forholdet = $derived(linjer.filter((l) => l.punkt === FORHOLDET));
  const kravpunktet = (hjemmel: '34.1.2' | '34.1.3', navn: string) => {
    const svar = linjer.filter((l) => l.punkt === hjemmel);
    return {
      punkt: hjemmel,
      navn: VARSELSVARET.punktet(hjemmel),
      anker: `${uid}-sp-${navn}`,
      besvart: svar.length > 0,
      linjer: svar.length ? svar : [{ tekst: SKJEMA.ikkeBesvart, lag: null }],
    };
  };
  const hovedvarselet = $derived(
    varslene.hovedvarseletFoer === undefined ? null : kravpunktet('34.1.2', 'hovedvarsel')
  );
  // VS-U138: varselet for den særskilte posten.
  const saerskiltvarselet = $derived(
    varslene.saerskiltFoer === undefined ? null : kravpunktet('34.1.3', 'saerskiltvarsel')
  );
  const saerskiltFoer = $derived(standpunktetMedBrevet(u, varslene.saerskiltFoer));
  const antall = $derived(
    varslene.poster.length + (hovedvarselet ? 1 : 0) + (saerskiltvarselet ? 1 : 0)
  );
  const hovedvarseletFoer = $derived(standpunktetMedBrevet(u, varslene.hovedvarseletFoer));
  // Brevet har ett punkt per kravpost, med betegnelsen som nøkkel (`brevtekst.ts`).
  const postpunktene = $derived(
    varslene.poster.map((p) => {
      const iPunktet = linjer.filter((l) => l.punkt === p.post.id);
      return {
        punkt: p.post.betegnelse,
        navn: `${p.post.betegnelse} ${p.post.beskrivelse}`,
        anker: `${uid}-${p.post.id}-sp`,
        besvart: iPunktet.length > 0,
        linjer: iPunktet.length ? iPunktet : [{ tekst: SKJEMA.ikkeBesvart, lag: null }],
      };
    })
  );
  const skjemapunkter = $derived([
    ...(forholdet.length
      ? [{ punkt: FORHOLDET, navn: SKJEMA.forholdspunktet, linjer: forholdet }]
      : []),
    ...(hovedvarselet ? [hovedvarselet] : []),
    ...postpunktene,
    ...(saerskiltvarselet ? [saerskiltvarselet] : []),
  ]);
  const besvart = (p: VarseletIPosten) =>
    varseletIPosten(valg, p) !== null || postvarselvalget(valg, p.post.id).godtarJustering !== null;
  const mangler = $derived(
    manglene(uid, [
      // Beskjeden står under innledningen, fordi den gjelder alle postene.
      {
        felt: 'poster',
        post: null,
        tekst: lag?.utenStandpunkt
          ? VARSELSVARET.manglerVarselIKravet(antall, varslene.poster.length)
          : null,
      },
      ...(hovedvarselet && stilt(lag, 'hovedkrav_varslet_i_tide')
        ? [
            {
              felt: 'hovedvarsel',
              post: null,
              tekst: ubesvart(lag, 'hovedkrav_varslet_i_tide') ? SKJEMA.manglerUtenOpphold : null,
            },
          ]
        : []),
      ...varslene.poster.flatMap((p) => [
        {
          felt: `${p.post.id}-varsel`,
          post: null,
          tekst: ubesvart(lag, 'varslet_i_tide', p.post.id)
            ? SKJEMA.varselvalget(p.hjemmel).mangler
            : null,
        },
        {
          felt: `${p.post.id}-justering`,
          post: null,
          tekst: ubesvart(lag, 'godtar_justering', p.post.id) ? SKJEMA.manglerJustering : null,
        },
      ]),
      ...(saerskiltvarselet && stilt(lag, 'produktivitet_varslet_i_tide')
        ? [
            {
              felt: 'saerskiltvarsel',
              post: null,
              tekst: ubesvart(lag, 'produktivitet_varslet_i_tide')
                ? SKJEMA.manglerUtenOpphold
                : null,
            },
          ]
        : []),
    ])
  );
  const virkninger: string[] = [];
  const tittel = $derived(VARSELSVARET.tittel(varsleneITittelen(valg, varslene)));
</script>

{#snippet vilkaaret(i: Innsigelsen, p?: VarseletIPosten)}
  {#if i.art === 'grunn'}
    <Forholdsgrunn grunn={i.grunn} brev={i.brev} {onforholdet} />
  {:else}
    {@const iPosten = i.art === 'varsel' && i.hjemmel === '34.1.2' ? undefined : p}
    <a
      href={`#${iPosten ? `${uid}-${iPosten.post.id}-varsel` : `${uid}-hovedvarsel`}${(iPosten ? iPosten.foer : hovedvarseletFoer)?.iTide === false ? '-standpunkt' : ''}`}
      >{innsigelsenOmVarselet(i.art === 'varsel' ? i.hjemmel : (iPosten?.hjemmel ?? '34.1.2'))}</a
    >
  {/if}
{/snippet}

<Svarskjema
  {kjernesak}
  {onforholdet}
  {u}
  spor="vederlag"
  {tittel}
  svarerPaa={kravbrevet}
  {utkast}
  medTekstene={(punktene) => varslenesvaret(valg, varslene, kjernesak.regler, punktene)}
  bind:tekster={valg}
  {virkninger}
  {mangler}
  begrunnelserISkjemaet={[
    ...(hovedvarselet ? [hovedvarselet] : []),
    ...postpunktene,
    ...(saerskiltvarselet ? [saerskiltvarselet] : []),
  ]}
  {skjemapunkter}
  {onbrevkontroll}
  {onforkast}
  skjemanavn
>
  {#snippet spoersmaal(feil, begrunnelse)}
    <div class="innledning">
      <p class="dempet">{VARSELSVARET.bareVarslene(antall)}</p>
      {#if feil(`${uid}-poster`)}
        <p class="feilmelding" id={`${uid}-poster`} tabindex="-1">{feil(`${uid}-poster`)}</p>
      {/if}
    </div>
    {#if hovedvarselet}
      {@const h = medHenvisningen(hovedvarselet.navn)}
      <Spoersmaal id={`${uid}-sp-hovedvarsel`} tittel={h.tittel} hjemmel={h.hjemmel}>
        <Varseldatoer
          {u}
          spor="vederlag"
          krav={varslene.kravversjon}
          sendt={SKJEMA.kravSendt}
          rader
        />
        <Varselstandpunkt
          varselId={`${uid}-hovedvarsel`}
          justeringId={`${uid}-hovedvarsel-justering`}
          overskrift={`${uid}-sp-hovedvarsel`}
          hjemmel="34.1.2"
          foer={hovedvarseletFoer}
          bind:varsletITide={
            () => valg.hovedvarseletITide ?? null, (x) => (valg.hovedvarseletITide = x)
          }
          godtarJustering={null}
          varselValgfri={valgfri(lag, 'hovedkrav_varslet_i_tide')}
          varselFeil={feil(`${uid}-hovedvarsel`)}
          justeringValgfri={true}
          vis="varselet"
          ogsaa3412={varslene.poster.length > 0}
        />
        <Subsidiaersetning
          vis={hovedvarseletISvaret(valg, varslene.hovedvarseletFoer) === false &&
            varseletRammer(
              [
                ...varslene.poster.flatMap((p) => [
                  gjelderHvis(p, 'rettidighet'),
                  gjelderHvis(p, 'justering'),
                ]),
                saerskiltGjelderHvis,
              ],
              '34.1.2'
            )}
        />
        {@render begrunnelse('34.1.2')}
      </Spoersmaal>
    {/if}
    {#each varslene.poster as p (p.post.id)}
      {@const id = `${uid}-${p.post.id}`}
      {@const v = postvarselvalget(valg, p.post.id)}
      {@const foer = standpunktetMedBrevet(u, p.foer)}
      {@const uavklart = uavklarte.get(p.post.id)}
      {@const varseletGjelderHvis = gjelderHvis(p, 'rettidighet')}
      {@const justeringenGjelderHvis = gjelderHvis(p, 'justering')}
      {#snippet iPosten(i: Innsigelsen)}{@render vilkaaret(i, p)}{/snippet}
      {#snippet foranVarselet()}
        <Gjelderhvis
          id={`${id}-varsel-forutsetninger`}
          liste={varseletGjelderHvis}
          punkt={iPosten}
        />
      {/snippet}
      {#snippet foranJusteringen()}
        <Gjelderhvis
          id={`${id}-justering-forutsetninger`}
          liste={justeringenGjelderHvis}
          punkt={iPosten}
        />
      {/snippet}
      {#snippet etterJusteringen()}{@render begrunnelse(p.post.betegnelse)}{/snippet}
      {#snippet subsidiaersetningen()}
        <Subsidiaersetning
          vis={varseletIPosten(valg, p) === false &&
            varseletRammer([justeringenGjelderHvis], p.hjemmel)}
          gjelder={varslene.poster.length > 1 ? p.post.betegnelse : null}
        />
      {/snippet}
      {@const h = medHenvisningen(`${p.post.betegnelse} ${p.post.beskrivelse}`)}
      <Spoersmaal id={`${id}-sp`} aktiv={!besvart(p)} tittel={h.tittel} hjemmel={h.hjemmel}>
        <p class="dempet">{kravetIKortform(p.post)}</p>
        <Varseldatoer {u} gjelder={varslene.kravversjon} />
        <Varselstandpunkt
          varselId={`${id}-varsel`}
          justeringId={`${id}-justering`}
          overskrift={`${id}-sp`}
          hjemmel={p.hjemmel}
          foer={p.foer &&
            foer && {
              ...foer,
              gjaldtIkke: innsigelsenGjaldtIkke(u, p.foer.dokument, p.post),
            }}
          uavklart={uavklart && {
            ...uavklart,
            brev: brevet(u, uavklart.dokument)!,
            varselbrev: uavklart.annetVarsel ? brevet(u, uavklart.annetVarsel)! : null,
            post: p.post.betegnelse,
          }}
          bind:varsletITide={
            () => v.varsletITide,
            (x) => (valg.poster = { ...valg.poster, [p.post.id]: { ...v, varsletITide: x } })
          }
          bind:godtarJustering={
            () => v.godtarJustering,
            (x) => (valg.poster = { ...valg.poster, [p.post.id]: { ...v, godtarJustering: x } })
          }
          varselValgfri={valgfri(lag, 'varslet_i_tide', p.post.id)}
          varselFeil={feil(`${id}-varsel`)}
          justeringValgfri={valgfri(lag, 'godtar_justering', p.post.id)}
          justeringFeil={feil(`${id}-justering`)}
          {foranVarselet}
          {foranJusteringen}
          beskrevetAvVarselet={varseletGjelderHvis.length
            ? `${id}-varsel-forutsetninger`
            : undefined}
          beskrevetAvJusteringen={justeringenGjelderHvis.length
            ? `${id}-justering-forutsetninger`
            : undefined}
          etterVarselet={p.hjemmel === '34.4' ? etterJusteringen : subsidiaersetningen}
          etterJusteringen={p.hjemmel === '34.4' ? undefined : etterJusteringen}
        />
      </Spoersmaal>
    {/each}
    {#if saerskiltvarselet}
      {@const h = medHenvisningen(saerskiltvarselet.navn)}
      {#snippet foranSaerskilt()}
        <Gjelderhvis
          id={`${uid}-saerskiltvarsel-forutsetninger`}
          liste={saerskiltGjelderHvis}
          punkt={vilkaaret}
        />
      {/snippet}
      <Spoersmaal id={`${uid}-sp-saerskiltvarsel`} tittel={h.tittel} hjemmel={h.hjemmel}>
        <Varseldatoer
          {u}
          gjelder={varslene.saerskiltvarsel}
          rader
          medDatoen
          foerst={[
            {
              navn: SKJEMA.datorader.klarOverUtgiftene,
              verdi: kunnskapsdato ? dato(kunnskapsdato.dato) : SKJEMA.datorader.ikkeOppgitt,
              kilde: kunnskapsdato ? SKJEMA.datorader.oppgittI(kunnskapsdato.brev) : undefined,
            },
          ]}
        />
        <Varselstandpunkt
          varselId={`${uid}-saerskiltvarsel`}
          justeringId={`${uid}-saerskiltvarsel-justering`}
          overskrift={`${uid}-sp-saerskiltvarsel`}
          hjemmel="34.1.3"
          foer={saerskiltFoer}
          foranVarselet={foranSaerskilt}
          beskrevetAvVarselet={saerskiltGjelderHvis.length
            ? `${uid}-saerskiltvarsel-forutsetninger`
            : undefined}
          bind:varsletITide={() => valg.saerskiltITide ?? null, (x) => (valg.saerskiltITide = x)}
          godtarJustering={null}
          varselValgfri={valgfri(lag, 'produktivitet_varslet_i_tide')}
          varselFeil={feil(`${uid}-saerskiltvarsel`)}
          justeringValgfri={true}
          vis="varselet"
        />
        {@render begrunnelse('34.1.3')}
      </Spoersmaal>
    {/if}
  {/snippet}
</Svarskjema>

<style>
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  /* Med innrykket spørsmålene har (`Spoersmaal`). */
  .innledning {
    padding: var(--spacing-5) 0 0;
  }
  .feilmelding {
    margin-top: var(--spacing-2);
    color: var(--danger);
    font-size: 14px;
    font-weight: 500;
  }
</style>
