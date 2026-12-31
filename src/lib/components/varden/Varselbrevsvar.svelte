<!--
  BH svarer på flere varsler som står alene i samme brev, i ett skjema (M-5 og U-8 i BF-37), med
  ett svar per varsel BH tar stilling til (svaret 27.11 i #2451, VS-U96 punkt 32). Hver rad har
  spørsmålene fra `Varselsvar` (`Varselstandpunkt`). Et nytt svar på ett varsel har sitt eget skjema
  (VS-U96 punkt 33). Kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import { lagBrevtittel } from '#kjerne/frosset/brevtittel.ts';
  import { FORHOLDET } from '#kjerne/frosset/tekst.ts';
  import { svaretPaaForholdet, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { iKjedenTil, svarsporet, type VarseletAlene } from '#lib/kjernesak/vederlagskrav.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Forholdsgrunn from './Forholdsgrunn.svelte';
  import Gjelderhvis from './Gjelderhvis.svelte';
  import Subsidiaersetning from './Subsidiaersetning.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Svarskjema from './Svarskjema.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import { svarISkjemaet, svarEtter, type Begrunnelsesfeltet } from './innsigelser';
  import Knapperad from './Knapperad.svelte';
  import Varselspoersmaal from './Varselspoersmaal.svelte';
  import {
    harStandpunkt,
    utenTekster,
    utfyltVarselsvalg,
    varselbrevsvaret,
    innsigelsenI,
    varselsvaret,
    varselvalget,
    type Varselbrevvalg,
    type Varselsvalg,
  } from './kommandoer';
  import { brevMedUtsagn, standpunktene } from './lesing';
  import type { Innsigelsen } from './svarvilkaar';
  import {
    manglene,
    medHenvisningen,
    ubesvart,
    utenInnsigelse,
    valgfri,
    varseletRammer,
    type Skjemapunkt,
  } from './svarskjema';
  import {
    FORHOLDSSVAR,
    grunntekst,
    SKJEMA,
    VARSELSVARET,
    VEDERLAGET,
    SVARHISTORIKK,
    standpunkttekst,
  } from './tekster';

  let {
    kjernesak,
    u,
    varslene,
    valg = $bindable({}),
    onbrevkontroll,
    onforkast,
    onforholdet,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Varslene i brevet svaret kan gjelde (`varsleneIBrevet`), minst to. */
    varslene: readonly (VarseletAlene & { nr: number })[];
    /** Valgene per varsel står når BH går til brevkontrollen og tilbake. */
    valg?: Varselbrevvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** BH har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
    /** Åpner siden for forholdet uten å forkaste svarutkastet. */
    onforholdet?: () => void;
  } = $props();
  const uid = $props.id();

  const spor = $derived(svarsporet(varslene[0]!.hjemmel));
  const varselbrevet = $derived(brevMedUtsagn(u, varslene[0]!.id));
  const oppdater = (id: string, endring: Partial<Varselsvalg>) =>
    (valg = { ...valg, [id]: { ...varselvalget(valg, id), ...endring } });
  const utenTekstene = (v: Varselbrevvalg): Varselbrevvalg =>
    Object.fromEntries(Object.entries(v).map(([id, x]) => [id, utenTekster(x)]));

  const besvart = (v: VarseletAlene) => harStandpunkt(varselvalget(valg, v.id), v);
  // Hva som stilles, er påkrevd og valgfritt i svaret på hvert varsel, lest av kjernen med de
  // samme kontrollene som sendingen (#2840, som `Varselsvar`). Spørsmålene er valgfrie
  // for et varsel uten standpunkt.
  const spoersmaalene = $derived(
    new Map(
      varslene.filter(besvart).map((v) => {
        const k = varselsvaret(utenTekster(varselvalget(valg, v.id)), v, kjernesak.regler);
        return [
          v.id,
          kjernesak.varselskjema((Array.isArray(k.svar) ? k.svar[0] : k.svar) as never, v) ?? null,
        ];
      })
    )
  );
  /** Kjernen avgjør hvilke av svarene på enkeltvarsler som kan sendes (VS-U146 punkt 16, VS-U178). */
  const sendes = $derived(
    varslene.filter(
      (v) =>
        besvart(v) && !utenInnsigelse(spoersmaalene.get(v.id) ?? null, varselvalget(valg, v.id))
    )
  );
  const utkast = $derived(varselbrevsvaret(utenTekstene(valg), sendes, kjernesak.regler));
  /** Standpunktene i det nye svaret på hvert varsel, lest av kjernen, med varselet som nøkkel. */
  const nyeSvar = (k: Record<string, unknown>) => {
    const etter = kjernesak.forhaandsvist(k);
    const svarene = varslene.flatMap((v) => {
      const s = etter?.spor[spor].svarPaaVarsler.findLast(iKjedenTil(v));
      return s ? [s] : [];
    });
    const linjene = new Map(
      svarene.map((s) => [
        s.gjelder,
        // Svaret sendes fra løsningen, så det fryses med svaret på forholdet slik brevet leser det (OV-U32).
        standpunktene(s, etter!, svaretPaaForholdet(etter!)),
      ])
    );
    return { svarene, get: (id: string) => linjene.get(id) };
  };
  const nyeStandpunkter = $derived(nyeSvar(utkast));
  // OV-U32, VS-U4: det varselet og justeringen gjelder hvis, lest av kjernen også før de er besvart.
  // Som i `Varselsvar` regnes et ubesvart varsel som innsigelse og en ubesvart justering som
  // godtatt. Standpunktet etter § 34.4 står uten vilkår (KA-U64).
  const erUtfylt = (v: VarseletAlene) => {
    const x = varselvalget(valg, v.id);
    return (
      v.hjemmel === '34.4' ||
      (x.omVarselet !== null && (v.hjemmel !== '34.3.3' || x.godtarJustering !== null))
    );
  };
  const utfylteValg = $derived(
    Object.fromEntries(
      varslene.map((v) => [
        v.id,
        utfyltVarselsvalg(utenTekster(varselvalget(valg, v.id)), v.hjemmel),
      ])
    )
  );
  // Utfylt er det samme svaret når alle spørsmålene er besvart, så kjernen kjøres bare én gang.
  const utfylt = $derived(
    varslene.every(erUtfylt)
      ? nyeStandpunkter
      : nyeSvar(varselbrevsvaret(utfylteValg, varslene, kjernesak.regler))
  );
  const gjelderHvis = (v: VarseletAlene, art: 'rettidighet' | 'justering'): Innsigelsen[] =>
    v.hjemmel === '34.4'
      ? []
      : ((utfylt.get(v.id) ?? []).find(
          (l) =>
            'standpunkt' in l &&
            l.standpunkt.art === art &&
            (l.standpunkt.art !== 'rettidighet' || l.standpunkt.hjemmel === v.hjemmel)
        )?.vilkaar ?? []);

  const valgfriI = (v: VarseletAlene, spoersmaal: Parameters<typeof valgfri>[1]) =>
    !besvart(v) || valgfri(spoersmaalene.get(v.id) ?? null, spoersmaal);
  // I panelet uten nummeret fra totalentreprenørens brev, som ikke er nummeret i svaret (system.md).
  const navnet = (v: VarseletAlene, navn = VARSELSVARET.punktet(v.hjemmel)) =>
    `${navn}${v.arbeid ? `: ${v.arbeid}` : ''}`;

  const tidligere = $derived(svarISkjemaet(u));

  /** Linjene i svaret på varselet `v`, med punktet i panelet: varselet eller justeringen. */
  const linjerFor = (v: VarseletAlene) =>
    (nyeStandpunkter.get(v.id) ?? []).map((l) => {
      // OV-U32: grunnene fra svaret på forholdet står foran, i punktet «Forholdet».
      if ('grunn' in l)
        return {
          punkt: FORHOLDET,
          tekst: grunntekst(l.grunn, true, l.brev),
          vilkaar: l.vilkaar,
          heller: l.heller,
        };
      const s = l.standpunkt;
      return {
        punkt: s.art === 'justering' ? `${v.id}-justering` : v.id,
        tekst: standpunkttekst(s, true),
        vilkaar: l.vilkaar,
        heller: l.heller,
      };
    });
  const perVarsel = $derived(varslene.map((v) => ({ v, linjer: linjerFor(v) })));
  // «12 A» i #2337: punktet «Forholdet» står én gang, i det første svaret.
  const forholdet = $derived(
    perVarsel
      .find((x) => x.linjer.some((l) => l.punkt === FORHOLDET))
      ?.linjer.filter((l) => l.punkt === FORHOLDET) ?? []
  );
  const linjer = $derived([
    ...forholdet,
    ...perVarsel.flatMap((x) => x.linjer.filter((l) => l.punkt !== FORHOLDET)),
  ]);
  const iPunktet = (punkt: string, foerSvaret: string) => {
    const l = linjer.filter((x) => x.punkt === punkt);
    return l.length ? l : [{ tekst: foerSvaret }];
  };
  const skjemapunkter = $derived<Skjemapunkt[]>([
    ...(forholdet.length
      ? [{ punkt: FORHOLDET, navn: SKJEMA.forholdspunktet, linjer: forholdet }]
      : []),
    ...varslene.flatMap((v) => {
      const punkter = [
        {
          punkt: v.id,
          navn: navnet(v),
          anker: `${uid}-${v.id}-sp`,
          linjer: iPunktet(
            v.id,
            varselvalget(valg, v.id).omVarselet === 'ingen'
              ? SKJEMA.ingenInnsigelse
              : SKJEMA.ikkeBesvart
          ),
        },
        ...(v.hjemmel === '34.3.3'
          ? [
              {
                punkt: `${v.id}-justering`,
                navn: navnet(v, VARSELSVARET.justeringen),
                linjer: iPunktet(`${v.id}-justering`, SKJEMA.ikkeBesvart),
              },
            ]
          : []),
      ];
      // VS-U160: les rekkefølgen fra det forhåndsviste svaret.
      return linjer.find((l) => punkter.some((p) => p.punkt === l.punkt))?.punkt ===
        `${v.id}-justering`
        ? punkter.reverse()
        : punkter;
    }),
  ]);
  /** Punktene i brevet svaret på varselet `v` har en begrunnelse i, som kjernen skriver dem. */
  const punkteneFor = (v: VarseletAlene): string[] => [
    ...(linjer.some((l) => l.punkt === v.id) ? [v.hjemmel] : []),
    ...(linjer.some((l) => l.punkt === `${v.id}-justering`) ? ['justering'] : []),
  ];
  const begrunnelseId = (v: VarseletAlene, punkt: string) => `${uid}-${v.id}-begrunnelse-${punkt}`;
  const skrivBegrunnelsen = (v: VarseletAlene, punkt: string, tekst: string) =>
    oppdater(v.id, {
      begrunnelser: { ...varselvalget(valg, v.id).begrunnelser, [punkt]: tekst },
    });
  /** Begrunnelsen står per varsel, så «Vis til» setter inn bare ved dette varselet. */
  const feltet = (v: VarseletAlene): Begrunnelsesfeltet | null =>
    punkteneFor(v).includes(v.hjemmel)
      ? {
          id: begrunnelseId(v, v.hjemmel),
          tekst: varselvalget(valg, v.id).begrunnelser[v.hjemmel] ?? '',
          skriv: (tekst) => skrivBegrunnelsen(v, v.hjemmel, tekst),
        }
      : null;
  // Begrunnelsen og forbeholdet står ved hvert varsel, så skjemaet har ingen felt for punktene
  // i brevet som deler nøkkel mellom svarene (LV-U71).
  const begrunnelserISkjemaet = $derived(
    [...new Set([FORHOLDET, ...varslene.flatMap((v) => [v.hjemmel, 'justering'])])].map(
      (punkt) => ({ punkt, navn: punkt, besvart: false })
    )
  );
  const tekster = $derived({
    begrunnelser: {},
    forbehold: sendes.some((v) => varselvalget(valg, v.id).forbehold.trim()) ? SKJEMA.skrevet : '',
  });

  const mangler = $derived(
    manglene(uid, [
      // Beskjeden står under innledningen, fordi den gjelder alle varslene.
      {
        felt: 'varsler',
        post: null,
        tekst: sendes.length ? null : VARSELSVARET.manglerVarsel,
      },
      ...varslene.flatMap((v) => {
        const kontroll = spoersmaalene.get(v.id) ?? null;
        if (!kontroll) return [];
        return [
          {
            felt: `${v.id}-varsel`,
            post: null,
            tekst: ubesvart(kontroll, 'varslet_i_tide')
              ? SKJEMA.manglerInnsigelsen(v.hjemmel)
              : null,
          },
          {
            felt: `${v.id}-justering`,
            post: null,
            tekst: ubesvart(kontroll, 'godtar_justering') ? SKJEMA.manglerJustering : null,
          },
        ];
      }),
    ])
  );
  // VS-U77 punkt 30 og 31: svaret på varselet gir ingen enighet og ikke noe sammenfall.
  const virkninger: string[] = [];
  // Tittelen kjernen gir brevet, etter svarene i det (LV-U80), og før BH har valgt, varslene i brevet.
  const tittel = $derived(
    lagBrevtittel({ krav: [], utsagn: [], svar: nyeStandpunkter.svarene }) ??
      VARSELSVARET.svarPaaVarsleneI(varselbrevet!)
  );
</script>

{#snippet forbeholdene(hjelpId: string)}
  {#each sendes as v (v.id)}
    <Tekstomraade
      id={`${uid}-${v.id}-forbehold`}
      etikett={VARSELSVARET.forbeholdFor(v.hjemmel, v.arbeid)}
      valgfri
      underordnet
      rader={2}
      foran={[hjelpId]}
      bind:verdi={() => varselvalget(valg, v.id).forbehold, (x) => oppdater(v.id, { forbehold: x })}
    />
  {/each}
{/snippet}

<Svarskjema
  {kjernesak}
  {onforholdet}
  {u}
  {spor}
  {tittel}
  svarerPaa={varselbrevet}
  {utkast}
  medTekstene={(punktene) =>
    varselbrevsvaret(valg, sendes, kjernesak.regler, (id) =>
      punkteneFor(varslene.find((v) => v.id === id)!).filter((p) => punktene.includes(p))
    )}
  {tekster}
  {virkninger}
  {mangler}
  {begrunnelserISkjemaet}
  {skjemapunkter}
  {onbrevkontroll}
  {onforkast}
  {forbeholdene}
  egnePunkter
>
  {#snippet spoersmaal(feil)}
    <div class="innledning">
      <p class="dempet">{VARSELSVARET.hvertVarsel}</p>
      {#if feil(`${uid}-varsler`)}
        <p class="feilmelding" id={`${uid}-varsler`} tabindex="-1">{feil(`${uid}-varsler`)}</p>
      {/if}
    </div>
    {#each varslene as v (v.id)}
      {@const id = `${uid}-${v.id}`}
      {@const x = varselvalget(valg, v.id)}
      {@const varseletGjelderHvis = gjelderHvis(v, 'rettidighet')}
      {@const justeringenGjelderHvis = gjelderHvis(v, 'justering')}
      {#snippet vilkaaret(i: Innsigelsen)}
        {#if i.art === 'grunn'}
          <Forholdsgrunn grunn={i.grunn} brev={i.brev} {onforholdet} />
        {:else}
          <a href={`#${id}-${i.art === 'justering' ? 'justering' : 'varsel'}`}
            >{VEDERLAGET.innsigelsen(i)}</a
          >
        {/if}
      {/snippet}
      {#snippet foranVarselet()}
        <Gjelderhvis
          id={`${id}-varsel-forutsetninger`}
          liste={varseletGjelderHvis}
          punkt={vilkaaret}
        />
      {/snippet}
      {#snippet foranJusteringen()}
        <Gjelderhvis
          id={`${id}-justering-forutsetninger`}
          liste={justeringenGjelderHvis}
          punkt={vilkaaret}
        />
      {/snippet}
      {#snippet begrunnelsen(punkt: string, navn: string, visTil = false)}
        {#if punkteneFor(v).includes(punkt)}
          <Tekstomraade
            id={begrunnelseId(v, punkt)}
            hjelp={visTil ? SVARHISTORIKK.hjelp : null}
            etikett={SKJEMA.begrunnelse}
            skjultTillegg={`, ${navn}`}
            underordnet
            valgfri
            rader={2}
            bind:verdi={
              () => x.begrunnelser[punkt] ?? '', (tekst) => skrivBegrunnelsen(v, punkt, tekst)
            }
          />
        {/if}
      {/snippet}
      {#snippet etterVarselet()}
        <Subsidiaersetning
          vis={!!innsigelsenI(x.omVarselet) && varseletRammer([justeringenGjelderHvis], v.hjemmel)}
        />
        {@render begrunnelsen(v.hjemmel, navnet(v), svarEtter(tidligere, v.hjemmel).length > 0)}
      {/snippet}
      <!-- U-8 i BF-37: én rad per varsel, med nummeret i brevet og arbeidet under navnet. -->
      {@const h = medHenvisningen(`${v.nr}. ${VARSELSVARET.punktet(v.hjemmel)}`)}
      <Spoersmaal id={`${id}-sp`} aktiv={!besvart(v)} tittel={h.tittel} hjemmel={h.hjemmel}>
        {#if v.arbeid}<p class="dempet">{VARSELSVARET.arbeidet(v.hjemmel, v.arbeid)}</p>{/if}
        <Varselspoersmaal
          navn={`${id}-varsel`}
          hjemmel={v.hjemmel}
          spoersmaal={FORHOLDSSVAR.varselSpoersmaal(false)}
          bind:svaret={() => x.omVarselet, (y) => oppdater(v.id, { omVarselet: y })}
          valgfri={valgfriI(v, 'varslet_i_tide')}
          valgfriHjelp={null}
          aapen
          tidligere={svarEtter(tidligere, v.hjemmel)}
          felt={feltet(v)}
          feil={feil(`${id}-varsel`)}
          overskrift={`${id}-sp`}
          beskrevetAv={varseletGjelderHvis.length ? `${id}-varsel-forutsetninger` : undefined}
          foran={foranVarselet}
          children={etterVarselet}
        />
        {#if v.hjemmel === '34.3.3'}
          {@render foranJusteringen()}
          <Knapperad
            navn={`${id}-justering`}
            spoersmaal={SKJEMA.justeringSpoersmaal}
            valgfri={valgfriI(v, 'godtar_justering')}
            beskrevetAv={justeringenGjelderHvis.length
              ? `${id}-justering-forutsetninger`
              : undefined}
            valg={[
              { verdi: true, tekst: SKJEMA.godkjennerJustering },
              { verdi: false, tekst: SKJEMA.bestriderJustering },
            ]}
            bind:verdi={() => x.godtarJustering, (y) => oppdater(v.id, { godtarJustering: y })}
            feil={feil(`${id}-justering`)}
          />
          {@render begrunnelsen('justering', VARSELSVARET.justeringen)}
        {/if}
      </Spoersmaal>
    {/each}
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
