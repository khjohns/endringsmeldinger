<!--
  BH skriver svar på krav om vederlag (Varden, skjerm B), i skallet for svarskjemaene
  (`Svarskjema.svelte`): oppgjørsformen, beløpet, varselet og justeringen for hver kravpost, og
  varselet, begrensningen og beløpet for posten etter punkt 34.1.3 annet ledd (VS-U5).
  Ingenting er forhåndsvalgt. Kommandoen bygges i `kommandoer.ts`, og kjernen regner resultatet,
  lager brevet og avviser det den ikke godtar. Et svar lagt til (OV-U80, OV-U98) gjelder
  kravversjonen og leses med innsigelsene på dagen det ble sendt (D-7 og D-8 i BF-49).
-->
<script lang="ts">
  import {
    denAndreRegelen,
    kravposterI,
    produktivitetspostI,
  } from '#kjerne/spor/vederlag/format.ts';
  import { innsigelsesnoekkel } from '#kjerne/innganger/blankett.ts';
  import { PRODUKTIVITETSFELT } from '#kjerne/spor/vederlag/frysing.ts';
  import { svarpunktet, svarpunkteneIVederlaget } from '#kjerne/spor/vederlag/tekst.ts';
  import { FORHOLDET, medHardeMellomrom } from '#kjerne/frosset/tekst.ts';
  import {
    hindrerSvarPaaKravet,
    sakenPaaDagen,
    varseletFoerBrevet,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { grupperKroner, lesKroner } from '#lib/utils/belop.ts';
  import type { Forutsetning, Vederlagsspoersmaal } from '#kjerne/spor/vederlag/kommando.ts';
  import {
    innsigelseneSomStaar,
    varseleneIEldreKrav,
    varseletFoer as varseletFoerIdag,
    varseletForKravposten,
    varselhjemmelFor,
  } from '#lib/kjernesak/vederlagskrav.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kravpost, Oppgjoersform, Standpunkt } from '#kjerne/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Forholdsgrunn from './Forholdsgrunn.svelte';
  import Gjelderhvis from './Gjelderhvis.svelte';
  import Subsidiaersetning from './Subsidiaersetning.svelte';
  import Knapp from './Knapp.svelte';
  import Knapperad from './Knapperad.svelte';
  import Kortsvar from './Kortsvar.svelte';
  import Postliste from './Postliste.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Svarskjema from './Svarskjema.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Stoettekort from './Stoettekort.svelte';
  import Datoer from './Datoer.svelte';
  import type { Datorad } from './Datorader.svelte';
  import Varseldatoer from './Varseldatoer.svelte';
  import { uavklarteForPostene } from '#lib/kjernesak/innsigelser.ts';
  import {
    gjentarInnsigelsen,
    innsigelseneISkjemaet,
    innsigelseneVed,
    innsigelsenSomGisOpp,
    medInnsigelsen,
    varselspoersmaalet as spoersmaaletOmVarselet,
  } from './innsigelser';
  import Varselstandpunkt from './Varselstandpunkt.svelte';
  import {
    beloepsvalget,
    etterRegel,
    foelgVarselspoersmaalet,
    innsigelsenStaar,
    kravetSvaretGjelder,
    kravetIKortform,
    postvalget,
    regelen,
    somNyttSvar,
    tomPost,
    tomtSaerskilt,
    tomtSvar,
    varseletIValgene,
    varselspoersmaalet,
    vederlagssvaret,
    type Beloepsvalg,
    type Formvalg,
    type Postvalg,
    type Regel,
    type Svarvalg,
  } from './kommandoer';
  import {
    brevet,
    brevMedElement,
    nyttSvarIUtkastet,
    kunnskapsdatoenSvaretLesesMed,
    standpunktene,
    standpunktetMedBrevet,
  } from './lesing';
  import { innsigelsenGjaldtIkke } from './varsellinjene';
  import { forhaandsvistSvar, type Korrespondansevalg } from './korrespondansen';
  import {
    type Skjemalinje,
    begrunnelserForTemaene,
    medHenvisningen,
    SVAR_OM_VARSELET,
    temanavn,
    manglene,
    erInnsigelsen,
    rammerSvarUnder,
    stilt,
    ubesvart,
    ugyldig,
    utenforBrevet,
  } from './svarskjema';
  import {
    BREVKONTROLL,
    VIRKNING,
    BREVSTEG,
    HOVEDLINJER,
    SKJEMA,
    SVARSKJEMA,
    grunntekst,
    innsigelsenOmVarselet,
    leselinjene,
    gjelderIkkeTekst,
    oppgivelsestekst,
    KUNNSKAPSDATO,
    LEGG_TIL,
    VEDERLAGET,
    standpunkttekst,
    dato,
    hjemmelsmerke,
  } from './tekster';
  import { kroner } from '#kjerne/frosset/tekst.ts';

  let {
    kjernesak,
    u,
    valg = $bindable(tomtSvar()),
    onbrevkontroll,
    onforkast,
    onforholdet,
    lagtTil = null,
    onavbrudd,
    onendre,
    onlagttil,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Valgene står når BH går til brevkontrollen og tilbake. */
    valg?: Svarvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** BH har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
    /** Åpner siden for forholdet uten å forkaste svarutkastet. */
    onforholdet?: () => void;
    /** Korrespondansen svaret legges til fra (OV-U80, OV-U98), eller `null`. */
    lagtTil?: Korrespondansevalg | null;
    /** U-9 i BF-49: korrespondansen lagt til som dokumentasjon uten skjemaet, og det som hindret. */
    onavbrudd?: () => Promise<string | null>;
    onendre?: () => void;
    onlagttil?: () => void;
  } = $props();
  const uid = $props.id();

  // D-7 i BF-49: et svar lagt til gjelder kravversjonen og leses med innsigelsene på dagen.
  const sendt = $derived(lagtTil?.dato || null);
  const krav = $derived(
    kravetSvaretGjelder(u, 'vederlag', sendt).krav ?? u.spor.vederlag.gjeldendeKrav!
  );
  const paaDagen = $derived(sakenPaaDagen(u, sendt));
  const varseletForPosten = (p: Kravpost) => varseletForKravposten(paaDagen, krav, p.id) ?? krav.id;
  const varseletFoer = (u: Utledning, post: Kravpost) => varseletFoerIdag(u, post, sendt);
  // U-15 i BF-49, OV-U120: kravpostene der et eldre krav er varselet, med brevet.
  const iEldreKrav = $derived(
    new Map(
      varseleneIEldreKrav(paaDagen).flatMap((v) => {
        const b = brevet(u, v.dokument);
        const retting = v.rettetIDokument ? brevet(u, v.rettetIDokument) : null;
        return b ? [[`${v.gjelder} ${v.hjemmel}`, { b, sendt: v.sendt, retting }] as const] : [];
      })
    )
  );
  const varseletIEldreKrav = (p: Kravpost) => {
    const hjemmel = varselhjemmelFor(p);
    const v = hjemmel === null ? undefined : iEldreKrav.get(`${p.id} ${hjemmel}`);
    return v ? LEGG_TIL.varseletErEldreKrav(v.b, v.sendt, v.retting, navnet(p)) : null;
  };
  // Innsigelsene svaret leses med, for valget etter U-7 i BF-49.
  const innsigelsene = $derived(innsigelseneSomStaar(u, sendt));
  const uavklarte = $derived(uavklarteForPostene(u, sendt));
  const innsigelseneVist = $derived(innsigelseneISkjemaet(u, 'vederlag', sendt));
  const motHovedvarselet = $derived(innsigelseneVed(innsigelseneVist, '34.1.2'));
  const motSaerskiltVarsel = $derived(innsigelseneVed(innsigelseneVist, '34.1.3'));
  // Svarene på varselet etter § 34.1.3 annet ledd, med virkningen i nei-svaret (#3016).
  const svarOmSaerskiltVarsel = [
    { verdi: true, tekst: SKJEMA.ja },
    { verdi: false, tekst: SKJEMA.neiUtgifteneTapt },
  ];
  // U-7: svaret lagt til som ikke sier noe om varselet, leses med innsigelsen fra brevet den sto i.
  const tausMedInnsigelsen = (p: Kravpost): string | null => {
    if (!lagtTil || !postvalget(valg, p.betegnelse).tausOmVarselet) return null;
    if (uavklarte.has(p.id)) return LEGG_TIL.tausOmVarselet;
    const foer = varseletFoer(u, p);
    const b = foer?.iTide === false ? brevet(u, foer.dokument) : null;
    return b ? LEGG_TIL.forSentSomFoer(b, varselhjemmelFor(p)!, navnet(p)) : null;
  };
  const poster = $derived(kravposterI(krav));
  const flere = $derived(poster.length > 1);
  const navnet = (p: Kravpost) => (flere ? p.betegnelse : undefined);
  const krevdI = (p: Kravpost) => p.beloep ?? 0;
  // Linjen om kravet står bare når den sier mer enn knappen for oppgjørsformen: justerte
  // enhetspriser, PNS, anslaget eller kostnadsoverslaget (#3016).
  const kravetUtoverKnappen = (
    p: Pick<Kravpost, 'oppgjoersform' | 'justert' | 'anslag' | 'kostnadsoverslag' | 'pns'>,
    krevd: number
  ): string | null => {
    if (etterRegel(p))
      return p.justert || p.anslag !== undefined || p.kostnadsoverslag !== undefined || p.pns
        ? SKJEMA.teKreverRegel(p)
        : null;
    return p.pns ? SKJEMA.teTilbyr(krevd, p.pns) : null;
  };
  // OV-U106: den særskilte posten har fast sum eller følger en beregningsregel uten beløp.
  const saerskiltpost = $derived(produktivitetspostI(krav));
  const harPost = $derived(saerskiltpost !== undefined);
  const krevdISaerskilt = $derived(saerskiltpost?.beloep ?? 0);
  const saerskiltITide = $derived(
    medInnsigelsen(valg.saerskilt?.varsletITide ?? null, motSaerskiltVarsel, !!lagtTil)
  );
  /** Teksten når svaret gir opp innsigelsen etter punkt 34.1.2 eller 34.1.3, ellers `null`. */
  const oppgivelsen = (hjemmel: '34.1.2' | '34.1.3', iTide: boolean | null) => {
    const x = innsigelsenSomGisOpp(iTide, innsigelseneVed(innsigelseneVist, hjemmel));
    return x && oppgivelsestekst(hjemmel, x.brev, true);
  };
  // Kjernen sier hva svaret ennå ikke kan gjelde: rigg og drift.
  const hinder = $derived(hindrerSvarPaaKravet(krav));
  const harRegel = $derived(poster.some(etterRegel));
  const godkjennAlleFormerTekst = $derived(
    !harRegel
      ? SKJEMA.godkjennAlleFormer
      : poster.every(etterRegel)
        ? SKJEMA.godkjennAlleFormerRegel
        : SKJEMA.godkjennAlleFormerBlandet
  );
  const stoppet = $derived(hinder !== null);
  // U-9 i BF-48, MM-U71: TEs opplysning om datoen etter § 34.1.3 som svaret leses med.
  const kunnskapsdato = $derived(kunnskapsdatoenSvaretLesesMed(u, sendt));

  // Brevet ved siden av skjemaet tar plassen til støttekortet (`Brevskjema`).
  let vedSiden = $state(false);
  let valgtPost = $state<string | null>(null);
  let postliste = $state<Postliste<Kravpost> | null>(null);
  // Valgene for hver kravpost i gjeldende krav finnes før skjemaet tegnes, også når kravet er nytt.
  $effect.pre(() => {
    for (const p of poster) {
      valg.poster[p.betegnelse] ??= tomPost();
      foelgVarselspoersmaalet(
        valg.poster[p.betegnelse]!,
        varselspoersmaalet(p, varseletForPosten(p), innsigelsene, uavklarte),
        { varsletITide: null, tausOmVarselet: false }
      );
    }
    foelgVarselspoersmaalet(
      valg,
      spoersmaaletOmVarselet(varseletFoerBrevet(paaDagen, '34.1.2'), motHovedvarselet),
      { iTide: null, tausOmHovedvarselet: false }
    );
    if (!harPost) return;
    foelgVarselspoersmaalet(
      (valg.saerskilt ??= tomtSaerskilt()),
      spoersmaaletOmVarselet(varseletFoerBrevet(paaDagen, '34.1.3'), motSaerskiltVarsel),
      { varsletITide: null, tausOmVarselet: false }
    );
  });
  function godkjennAlleFormer() {
    for (const p of poster) (valg.poster[p.betegnelse] ??= tomPost()).form = 'godtar';
  }
  function godkjennAlle() {
    for (const p of poster)
      if (!etterRegel(p)) (valg.poster[p.betegnelse] ??= tomPost()).beloep = 'hele';
  }

  // Svaret uten begrunnelsene og forbeholdet, så det ikke regnes på nytt for hvert tegn i et
  // tekstfelt (#1925).
  const brevutkast = $derived(
    vederlagssvaret(
      {
        iTide: valg.iTide,
        poster: valg.poster,
        saerskilt: valg.saerskilt,
        begrunnelser: {},
        forbehold: '',
      },
      u,
      kjernesak.regler,
      [],
      sendt
    )!
  );
  // Revisjonen av det gjeldende svaret når kravversjonen har et (HF-U29).
  const utkast = $derived(somNyttSvar(brevutkast, valg.erstatter));
  // Et svar lagt til forhåndsvises med datoen, så kjernen regner det mot saken slik den var da.
  const etter = $derived(forhaandsvistSvar(kjernesak, utkast, lagtTil));
  // OV-U33: lagene står også før spørsmålene er besvart (`lagIVederlaget`).
  const lagene = $derived(
    stoppet ? null : kjernesak.lagForUtkastet(brevutkast.svar[0], 'vederlag', sendt)
  );
  const foerstePunkt = $derived.by(() => {
    const sporsmaalene = lagene?.ubesvart ?? [];
    if (ubesvart(lagene, 'hovedkrav_varslet_i_tide')) return '34.1.2';
    return (
      poster.find((p) => sporsmaalene.some((s) => s.gjelder === p.id))?.betegnelse ??
      (sporsmaalene.some(iSaerskiltPost) ? SAERSKILT : undefined)
    );
  });
  type IPosten = { f: Forutsetning; post?: Kravpost };
  const iPosten = (liste: Forutsetning[], post?: Kravpost): IPosten[] =>
    liste.map((f) => ({ f, post }));
  const iLaget = (
    p: Kravpost,
    art: 'beloep' | 'oppgjoersform' | 'rettidighet' | 'justering'
  ): Forutsetning[] =>
    lagene?.standpunkter.find((x) => x.art === art && !x.saerskilt && x.gjelder === p.id)
      ?.forutsetninger ?? [];
  // Punktet og spørsmålene for posten etter § 34.1.3 annet ledd (`svarpunktet`, `LagIVederlaget`).
  const SAERSKILT = 'produktivitet';
  const SAERSKILTE_SPOERSMAAL: readonly string[] = Object.values(PRODUKTIVITETSFELT);
  const iSaerskiltPost = (s: { spoersmaal: string }) =>
    SAERSKILTE_SPOERSMAAL.includes(s.spoersmaal);
  const forutsetningeneISaerskilt = $derived(
    iPosten(
      lagene?.standpunkter.find((x) => x.art === 'beloep' && x.saerskilt === SAERSKILT)
        ?.forutsetninger ?? []
    )
  );
  const formforutsetningeneISaerskilt = $derived(
    iPosten(
      lagene?.standpunkter.find((x) => x.art === 'oppgjoersform' && x.saerskilt === SAERSKILT)
        ?.forutsetninger ?? []
    )
  );
  const sammeVilkaarISaerskilt = $derived(
    JSON.stringify(forutsetningeneISaerskilt) === JSON.stringify(formforutsetningeneISaerskilt)
  );
  // KA-U72, OV-U106: kjernen spør om beløpet for posten bare med fast sum som ikke er avvist, og
  // da gjelder også beløpet etter begrensningen.
  const fastSumISaerskilt = $derived(stilt(lagene, 'produktivitet_vurdering'));
  // OV-U89 punkt 12: med innsigelsen etter § 34.1.2 står varselet og begrensningen etter § 34.1.3
  // i laget etter den.
  const forutsetningeneForVarselet = $derived(
    iPosten(
      lagene?.standpunkter.find((x) => x.art === 'rettidighet' && x.hjemmel === '34.1.3')
        ?.forutsetninger ?? []
    )
  );
  // Grunnene fra grunnlaget står først i hver liste kjernen gir, og gjelder også varselet
  // (oppdragsgiver 30.10, 1A i #1411).
  const grunnene = $derived(
    poster[0] ? iLaget(poster[0], 'beloep').filter((f) => 'grunn' in f) : []
  );
  const forutsetningene = (p: Kravpost, art: 'oppgjoersform' | 'rettidighet' | 'justering') =>
    iPosten(iLaget(p, art), p);
  type Lagstandpunkt = NonNullable<typeof lagene>['standpunkter'][number];
  const innsigelsenRammer = (
    innsigelse: '34.1.2' | '34.1.3' | '34.3.3',
    blant?: (s: Lagstandpunkt) => boolean
  ) => rammerSvarUnder(lagene, erInnsigelsen(innsigelse), blant);
  const iKravposten = (p: Kravpost) => (s: Lagstandpunkt) => !s.saerskilt && s.gjelder === p.id;
  const formenRammer = (blant: (s: Lagstandpunkt) => boolean) =>
    rammerSvarUnder(lagene, (f) => 'oppgjoersform' in f, blant);
  const avviserFormen = (v: { form: Formvalg | null }) => v.form !== null && v.form !== 'godtar';
  const grunnlagsbrev = $derived.by(() => {
    const g = u.spor.forhold.gjeldendeSvar;
    return g ? brevet(u, g.dokument) : null;
  });
  const nyttSvar = $derived(nyttSvarIUtkastet(u, etter, 'vederlag'));
  // Standpunktene i svaret slik kjernen forhåndsviser det, med laget brevet gir dem.
  const nyeStandpunkter = $derived(nyttSvar ? standpunktene(nyttSvar, etter!) : []);
  const postenFor = (s: Standpunkt) =>
    'gjelder' in s && s.gjelder !== undefined ? poster.find((p) => p.id === s.gjelder) : undefined;
  // VS-U77 punkt 10: brevet med innsigelsen mot varselet for kravposten et «i tide» gir opp.
  const oppgittI = (s: Standpunkt, post: Kravpost) => {
    if (s.art !== 'rettidighet' || !s.iTide || s.hjemmel !== varselhjemmelFor(post)) return null;
    const foer = varseletFoer(u, post);
    return foer?.iTide === false ? foer : null;
  };
  /** VS-U137 punkt 12: svaret sier at innsigelsen for en annen kravpost ikke gjelder denne. */
  const gjelderIkke = (post: Kravpost): string | null => {
    const x = uavklarte.get(post.id);
    return x
      ? gjelderIkkeTekst(brevet(u, x.dokument)!, post.betegnelse, x.gjaldt === 'annet_varsel')
      : null;
  };
  const standpunktteksten = (s: Standpunkt): string => {
    const post = postenFor(s);
    const navn = post && navnet(post);
    if (post && s.art === 'rettidighet' && s.iTide) {
      const annen = gjelderIkke(post);
      if (annen) return annen;
      const oppgitt = oppgittI(s, post);
      if (oppgitt)
        return oppgivelsestekst(varselhjemmelFor(post)!, brevet(u, oppgitt.dokument)!, true, navn);
    }
    if (s.art === 'rettidighet' && (s.hjemmel === '34.1.2' || s.hjemmel === '34.1.3')) {
      const oppgitt = oppgivelsen(s.hjemmel, s.iTide);
      if (oppgitt) return oppgitt;
    }
    const krevd = s.art === 'beloep' && !s.saerskilt && post ? krevdI(post) : undefined;
    return standpunkttekst(s, true, krevd, navn);
  };
  const linjer = $derived(
    nyeStandpunkter.map((l) => {
      return {
        punkt:
          'grunn' in l
            ? FORHOLDET
            : (svarpunktet(l.standpunkt, krav) ??
              (l.standpunkt.art === 'rettidighet' ? l.standpunkt.hjemmel : undefined)),
        tekst: 'grunn' in l ? grunntekst(l.grunn, true, l.brev) : standpunktteksten(l.standpunkt),
        lag: l.lag,
        vilkaar: l.vilkaar,
        heller: l.heller,
      };
    })
  );
  // Leselinjen for en lukket kravpost: standpunktene slik kjernen skriver dem, eller valgene
  // til svaret er fullstendig.
  const leselinje = (p: Kravpost): string[] => {
    const fra = leselinjene(
      nyeStandpunkter,
      p,
      VEDERLAGET.lagetVilkaar,
      varseletFoer(u, p)?.iTide === false,
      gjelderIkke(p)
    );
    if (fra.length) return fra;
    const v = postvalget(valg, p.betegnelse);
    return [
      formlinje(v, p.oppgjoersform, stilt(lagene, 'krever_tilbud', p.id)),
      beloepslinje(beloepsvalget(v, p), v.delbeloep),
    ].filter((x): x is string => x !== null);
  };
  // Valget for oppgjørsformen til kjernen har standpunktet, med kravet om tilbud når kjernen
  // spør om det (`tilbudStilt`).
  const formlinje = (
    v: { form: Formvalg | null; kreverTilbud: boolean },
    oppgjoersform: Oppgjoersform,
    tilbudStilt: boolean
  ): string | null => {
    const regel = regelen({ oppgjoersform });
    const tilbud = tilbudStilt && v.kreverTilbud;
    const form =
      v.form === null
        ? tilbud && regel
          ? SKJEMA.godkjennerIkkeRegel(regel)
          : null
        : v.form === 'godtar'
          ? SKJEMA.godkjenner(oppgjoersform)
          : SKJEMA.menerForm(v.form);
    return form && tilbud ? `${form}, ${SKJEMA.kreverTilbudKort}` : form;
  };
  // Beløpet fra feltet med sifrene gruppert, som i feltet (#2708).
  const somKroner = (tekst: string) => grupperKroner(tekst) ?? (tekst.trim() || '–');
  const beloepslinje = (beloep: Beloepsvalg | null, delbeloep: string): string | null =>
    beloep === null
      ? null
      : beloep === 'deler'
        ? `${SKJEMA.deler}: ${somKroner(delbeloep)} kr`
        : SKJEMA[beloep];
  // Valgene for posten etter § 34.1.3 annet ledd til kjernen har standpunktene. Med innsigelsen
  // mot varselet står beløpet under vilkåret, som i brevet (VS-U5), også når svaret lagt til leses
  // med innsigelsen fra svaret før (VS-U120).
  const saerskiltlinje = (): Skjemalinje[] => {
    const s = valg.saerskilt ?? tomtSaerskilt();
    const form = saerskiltpost
      ? formlinje(s, saerskiltpost.oppgjoersform, stilt(lagene, 'produktivitet_krever_tilbud'))
      : null;
    const lestMed =
      !!lagtTil && s.tausOmVarselet && innsigelsene.some((x) => x.hjemmel === '34.1.3');
    const varselet =
      saerskiltITide === null
        ? lagtTil && s.tausOmVarselet
          ? LEGG_TIL.tausOmVarselet
          : null
        : saerskiltITide
          ? (oppgivelsen('34.1.3', true) ?? SKJEMA.komITide)
          : fastSumISaerskilt
            ? `${SKJEMA.komForSent}, ${SKJEMA.godkjennerEtterBegrensningen(somKroner(s.begrenset))}`
            : SKJEMA.komForSent;
    const beloep = fastSumISaerskilt ? beloepslinje(s.beloep, s.delbeloep) : null;
    return [
      ...(form ? [{ tekst: form, lag: null }] : []),
      ...(varselet ? [{ tekst: varselet, lag: null }] : []),
      ...(beloep
        ? [
            {
              tekst: beloep,
              lag: null,
              ...(saerskiltITide === false || lestMed
                ? { vilkaar: [{ art: 'varsel' as const, hjemmel: '34.1.3' }] }
                : {}),
            },
          ]
        : []),
    ];
  };
  // Beløp i mer enn ett lag er alternativer, ikke tillegg (Varden, skjerm B).
  const alternativer = $derived(
    new Set(
      nyeStandpunkter
        .filter((s) => s.lag && 'standpunkt' in s && s.standpunkt.art === 'beloep')
        .map((s) => s.lag)
    ).size > 1
  );
  // Det som mangler, med skjemaets ord: det kjernen sier er påkrevd og ubesvart (#2025), og et
  // beløp som er skrevet, men ikke kan godtas.
  // Beløpet i et felt som ikke kan leses, eller som kjernen avviser eller sier mangler. KA-U42:
  // kjernen avgjør om beløpet kan godtas (#2279).
  const beloepsfeil = (
    tekst: string,
    spoersmaal: Vederlagsspoersmaal,
    gjelder: string | undefined,
    utenfor: string,
    mangler: string
  ): string | null => {
    const lest = lesKroner(tekst);
    if ('feil' in lest) return lest.feil;
    if (ugyldig(lagene, spoersmaal, gjelder)) return utenfor;
    return ubesvart(lagene, spoersmaal, gjelder) ? mangler : null;
  };
  const delbeloepFeil = (p: Kravpost): string | null => {
    const v = postvalget(valg, p.betegnelse);
    if (beloepsvalget(v, p) !== 'deler') return null;
    return beloepsfeil(
      v.delbeloep,
      'godkjent_beloep',
      p.id,
      HOVEDLINJER.beloepUtenfor(krevdI(p)),
      SKJEMA.manglerDelbeloep
    );
  };
  const delbeloepISaerskilt = $derived(
    fastSumISaerskilt && valg.saerskilt?.beloep === 'deler'
      ? beloepsfeil(
          valg.saerskilt.delbeloep,
          'produktivitet_godkjent_beloep',
          undefined,
          HOVEDLINJER.beloepUtenfor(krevdISaerskilt),
          SKJEMA.manglerDelbeloep
        )
      : null
  );
  const begrensetFeil = $derived(
    fastSumISaerskilt && valg.saerskilt && saerskiltITide === false
      ? beloepsfeil(
          valg.saerskilt.begrenset,
          'produktivitet_begrenset_beloep',
          undefined,
          SKJEMA.begrensetOver,
          SKJEMA.manglerBegrenset
        )
      : null
  );
  const hovedvarselet = $derived(stilt(lagene, 'hovedkrav_varslet_i_tide'));
  const hovedvarseletITide = $derived(medInnsigelsen(valg.iTide, motHovedvarselet, !!lagtTil));
  // Punktene i brevet skjemaet har spørsmål for: varselet etter § 34.1.2 og ett per kravpost
  // (LV-U78).
  const svartemaene = $derived(
    svarpunkteneIVederlaget(krav, u.spor.forhold.gjeldendeKrav, kjernesak.regler).flatMap((t) =>
      t.punkt === '34.1.2' ||
      (t.punkt === SAERSKILT && harPost) ||
      poster.some((p) => p.betegnelse === t.punkt)
        ? // Med harde mellomrom, som overskriften i brevet (sprak.md).
          [{ ...t, overskrift: t.overskrift && medHardeMellomrom(t.overskrift) }]
        : []
    )
  );
  const begrunnelserISkjemaet = $derived(
    begrunnelserForTemaene(svartemaene, (punkt) => {
      if (!lagene || utenforBrevet(lagene, punkt)) return false;
      if (punkt === '34.1.2') return hovedvarselet && !ubesvart(lagene, 'hovedkrav_varslet_i_tide');
      const feil = [...lagene.ubesvart, ...lagene.ugyldig];
      if (punkt === SAERSKILT)
        return (
          lagene.standpunkter.some((s) => s.saerskilt === SAERSKILT && s.besvart) &&
          !feil.some(iSaerskiltPost)
        );
      const post = poster.find((p) => p.betegnelse === punkt);
      return (
        !!post &&
        lagene.standpunkter.some((s) => s.gjelder === post.id && s.besvart) &&
        !feil.some((s) => s.gjelder === post.id)
      );
    })
  );
  const skjemapunkter = $derived(
    stoppet
      ? []
      : [
          ...(grunnlagsbrev && grunnene.length
            ? [
                {
                  punkt: FORHOLDET,
                  navn: SKJEMA.forholdspunktet,
                  linjer: nyttSvar
                    ? linjer.filter((l) => l.punkt === FORHOLDET)
                    : grunnene.flatMap((f) =>
                        'grunn' in f
                          ? [{ tekst: grunntekst(f.grunn, true, grunnlagsbrev), lag: null }]
                          : []
                      ),
                },
              ]
            : []),
          ...begrunnelserISkjemaet
            .filter((p) => {
              if (p.punkt === '34.1.2') return hovedvarselet;
              return !nyttSvar || linjer.some((l) => l.punkt === p.punkt);
            })
            .map((p) => {
              const fraBrevet = linjer.filter((l) => l.punkt === p.punkt);
              const post = poster.find((q) => q.betegnelse === p.punkt);
              const status: Skjemalinje[] =
                p.punkt === SAERSKILT
                  ? saerskiltlinje()
                  : (p.punkt === '34.1.2'
                      ? valg.tausOmHovedvarselet
                        ? [LEGG_TIL.tausOmVarselet]
                        : hovedvarseletITide === null
                          ? []
                          : [
                              hovedvarseletITide
                                ? (oppgivelsen('34.1.2', true) ?? SKJEMA.komITide)
                                : SKJEMA.komForSent,
                            ]
                      : post
                        ? leselinje(post)
                        : []
                    ).map((tekst) => ({ tekst, lag: null }));
              const taus = post ? tausMedInnsigelsen(post) : null;
              return {
                ...p,
                aktiv: foerstePunkt === p.punkt,
                anker:
                  p.punkt === '34.1.2'
                    ? `${uid}-sp-varsel`
                    : p.punkt === SAERSKILT
                      ? `${uid}-sp-saerskilt`
                      : post
                        ? flere
                          ? `${uid}-post-${post.id}`
                          : `${uid}-sp-post`
                        : undefined,
                linjer: [
                  ...(taus ? [{ tekst: taus, lag: null }] : []),
                  ...(fraBrevet.length
                    ? fraBrevet
                    : status.length
                      ? status
                      : taus
                        ? []
                        : [{ tekst: SKJEMA.ikkeBesvart, lag: null }]),
                ],
              };
            }),
        ]
  );
  const iSaerskiltPosten = (felt: string, tekst: string | null) => ({
    felt: `saerskilt-${felt}`,
    post: null,
    tekst: tekst && SKJEMA.iPosten(SKJEMA.saerskiltPosten, tekst),
  });
  const mangler = $derived(
    manglene(uid, [
      {
        felt: 'itide',
        post: null,
        tekst:
          ubesvart(lagene, 'hovedkrav_varslet_i_tide') ||
          (!!lagtTil && hovedvarselet && valg.iTide === null && !valg.tausOmHovedvarselet)
            ? lagtTil
              ? LEGG_TIL.svaretOmVarseletMangler
              : SKJEMA.manglerUtenOpphold
            : null,
      },
      ...poster.flatMap((p) => {
        const i = (tekst: string | null) =>
          tekst ? SKJEMA.iPosten(navnet(p) ?? null, tekst) : null;
        return [
          {
            felt: `form-${p.betegnelse}`,
            post: p.id,
            tekst: i(
              ubesvart(lagene, 'aksepterer', p.id) ||
                ubesvart(lagene, 'oensket_oppgjoersform', p.id)
                ? SKJEMA.manglerForm
                : null
            ),
          },
          {
            // U-7 i BF-49: svaret lagt til sier noe eller ingenting om varselet der innsigelsen står.
            felt: `varsel-${p.betegnelse}`,
            post: p.id,
            tekst: i(
              ubesvart(lagene, 'varslet_i_tide', p.id)
                ? SKJEMA.uavklart.mangler(uavklarte.get(p.id)?.gjaldt)
                : lagtTil &&
                    stilt(lagene, 'varslet_i_tide', p.id) &&
                    (innsigelsenStaar(innsigelsene, p) || uavklarte.has(p.id)) &&
                    !postvalget(valg, p.betegnelse).tausOmVarselet &&
                    postvalget(valg, p.betegnelse).varsletITide === null
                  ? LEGG_TIL.svaretOmVarseletMangler
                  : null
            ),
          },
          {
            felt: `justering-${p.betegnelse}`,
            post: p.id,
            tekst: i(ubesvart(lagene, 'godtar_justering', p.id) ? SKJEMA.manglerJustering : null),
          },
          {
            felt: `beloep-${p.betegnelse}`,
            post: p.id,
            tekst: i(ubesvart(lagene, 'vurdering', p.id) ? SKJEMA.manglerBeloep : null),
          },
          { felt: `delbeloep-${p.betegnelse}`, post: p.id, tekst: i(delbeloepFeil(p)) },
        ];
      }),
      ...(saerskiltpost
        ? [
            iSaerskiltPosten(
              'itide',
              ubesvart(lagene, 'produktivitet_varslet_i_tide') ||
                (!!lagtTil &&
                  stilt(lagene, 'produktivitet_varslet_i_tide') &&
                  valg.saerskilt?.varsletITide == null &&
                  !valg.saerskilt?.tausOmVarselet)
                ? SKJEMA.manglerSaerskiltITide
                : null
            ),
            iSaerskiltPosten('begrenset', begrensetFeil),
            // #3016: varselet står før oppgjørsformen i skjemaet, og det som mangler, i samme rekkefølge.
            iSaerskiltPosten(
              'form',
              ubesvart(lagene, 'produktivitet_aksepterer') ||
                ubesvart(lagene, 'produktivitet_oensket_oppgjoersform')
                ? SKJEMA.manglerForm
                : null
            ),
            iSaerskiltPosten(
              'beloep',
              ubesvart(lagene, 'produktivitet_vurdering') ? SKJEMA.manglerBeloep : null
            ),
            iSaerskiltPosten('delbeloep', delbeloepISaerskilt),
          ]
        : []),
    ])
  );

  const virkninger = $derived([
    BREVSTEG.enigheten,
    ...(nyttSvar?.beslutningsgrunnlag.sammenfall
      ? [VIRKNING.sammenfall('vederlagsjustering')]
      : []),
    ...(kjernesak.forbehold ? [VIRKNING.forbehold] : []),
    // KA-U64: varselet etter § 34.4 har ingen virkning.
    ...(nyttSvar?.standpunkter.some(
      (s) => s.art === 'rettidighet' && !s.iTide && s.hjemmel !== '34.4'
    )
      ? [BREVKONTROLL.akseptOmfatter]
      : []),
  ]);
</script>

<!-- Forutsetningene i en kravpost gjelder den, også innsigelsen etter § 34.3.3 (`innenforKravposten`). -->
{#snippet forutsetning({ f, post }: IPosten)}
  {#if 'grunn' in f}
    <Forholdsgrunn grunn={f.grunn} brev={grunnlagsbrev!} {onforholdet} />
  {:else if 'oppgjoersform' in f}
    <a href={`#${uid}-form-${post!.betegnelse}`}>{SKJEMA.standpunktetTilFormen}</a>
  {:else if f.innsigelse === '34.3.3'}
    <!-- En innsigelse som står, er en setning, ikke et valg (`Varselstandpunkt`). -->
    <a
      href={`#${uid}-varsel-${post!.betegnelse}${!lagtTil && varseletFoer(u, post!)?.iTide === false ? '-standpunkt' : ''}`}
      >{innsigelsenOmVarselet('34.3.3')}</a
    >
  {:else if f.innsigelse === '34.1.3'}
    <a
      href={`#${uid}-saerskilt-itide${gjentarInnsigelsen(motSaerskiltVarsel, !!lagtTil) ? '-standpunkt' : ''}`}
      >{innsigelsenOmVarselet('34.1.3')}</a
    >
  {:else}
    <a href={`#${uid}-itide${gjentarInnsigelsen(motHovedvarselet, !!lagtTil) ? '-standpunkt' : ''}`}
      >{innsigelsenOmVarselet('34.1.2')}</a
    >
  {/if}
{/snippet}

{#snippet kunnskapsdatokortet()}
  <Stoettekort id={`${uid}-kunnskapsdato`} tittel={KUNNSKAPSDATO.stoettetittel}>
    <p class="kunnskapsdato">{KUNNSKAPSDATO.iSvaret(kunnskapsdato)}</p>
  </Stoettekort>
{/snippet}

<Svarskjema
  forbeholdFoldet
  {onforholdet}
  lagfeil={!stoppet && lagene === null}
  {kjernesak}
  {u}
  spor="vederlag"
  {utkast}
  medTekstene={(punktene) =>
    somNyttSvar(vederlagssvaret(valg, u, kjernesak.regler, punktene, sendt)!, valg.erstatter)}
  {lagtTil}
  {onavbrudd}
  svarerPaa={lagtTil ? brevMedElement(u, krav.id) : null}
  {onendre}
  {onlagttil}
  bind:tekster={valg}
  {alternativer}
  {virkninger}
  {mangler}
  {postliste}
  {begrunnelserISkjemaet}
  begrunnelserUtenTema={[innsigelsesnoekkel(SAERSKILT, '34.1.3')]}
  {skjemapunkter}
  stopp={hinder ? SKJEMA.ikkeStoettetHinder(hinder) : null}
  {onbrevkontroll}
  {onforkast}
  onvedsiden={(v) => {
    vedSiden = v;
  }}
  stoettekort={harPost ? kunnskapsdatokortet : undefined}
  skjemanavn
>
  {#snippet spoersmaal(feil, begrunnelse)}
    {#snippet metodevalgene(p: Kravpost)}
      {@const v = valg.poster[p.betegnelse]}
      {#if v}
        {@const forms = forutsetningene(p, 'oppgjoersform')}
        <Gjelderhvis
          id={`${uid}-form-${p.betegnelse}-forutsetninger`}
          liste={forms}
          punkt={forutsetning}
        />
        {@const regel = regelen(p)}
        {#if regel}
          {@render regelvalgene(p, regel, v, forms.length > 0)}
        {:else}
          {@render formvalget(
            `${uid}-form-${p.betegnelse}`,
            p.oppgjoersform,
            krevdI(p),
            v,
            forms.length ? `${uid}-form-${p.betegnelse}-forutsetninger` : undefined
          )}
          <Subsidiaersetning
            vis={avviserFormen(v) && formenRammer(iKravposten(p))}
            gjelder={navnet(p)}
          />
        {/if}
      {/if}
    {/snippet}

    <!-- Valget for oppgjørsformen for en kravpost og for posten etter punkt 34.1.3 annet ledd
       (KA-U57 (d), OV-U106, OV-U115 punkt 1 og 5). -->
    {#snippet formvalget(
      navn: string,
      oppgjoersform: Oppgjoersform,
      krevd: number,
      v: { form: Formvalg | null; kreverTilbud?: boolean },
      beskrevetAv: string | undefined,
      tilbud: { navn: string; posten: string } | null = null
    )}
      {@const regel = regelen({ oppgjoersform })}
      {@const annen = regel && denAndreRegelen(regel)}
      <!-- Formen totalentreprenøren har tilbudt eller krevd, er merket i knappen (#3016). -->
      <Knapperad
        {navn}
        spoersmaal={SKJEMA.formSpoersmaalKort}
        {beskrevetAv}
        valg={regel && annen
          ? [
              {
                verdi: 'godtar',
                tekst: SKJEMA.formKnapp(regel),
                merke: SKJEMA.krevd,
                lest: SKJEMA.krevdLest(regel),
              },
              { verdi: annen, tekst: SKJEMA.formKnapp(annen) },
            ]
          : [
              {
                verdi: 'godtar',
                tekst: SKJEMA.formKnapp(oppgjoersform),
                merke: kroner(krevd),
                lest: SKJEMA.tilbudtLest(krevd),
              },
              { verdi: 'enhetspriser', tekst: SKJEMA.formKnapp('enhetspriser') },
              { verdi: 'regningsarbeid', tekst: SKJEMA.formKnapp('regningsarbeid') },
            ]}
        bind:verdi={v.form}
        feil={feil(navn)}
      >
        <!-- Kravet om spesifisert tilbud (KA-U69, KA-U71) står rett under raden, uten egen
           overskrift, og skjermleseren får vite hvilken post det gjelder (#3016 punkt 5). -->
        {#if tilbud}
          <label class="tilbud">
            <input
              type="checkbox"
              id={tilbud.navn}
              checked={!!v.kreverTilbud}
              onchange={(e) => (v.kreverTilbud = e.currentTarget.checked)}
            />
            <!-- prettier-ignore -->
            <span>{SKJEMA.krevTilbud}&#32;<span class="visually-hidden">{SKJEMA.tilbudFor(tilbud.posten)}</span></span>
            <span class="hjemmel">{hjemmelsmerke('34.2.1')}</span>
          </label>
        {/if}
      </Knapperad>
    {/snippet}

    <!-- Beløpet for en post: kravposten med fast sum (KA-U72) eller posten etter punkt 34.1.3 annet
       ledd. `stilles` er om kjernen spør om beløpet, og `deler` om feltet for beløpet står. -->
    {#snippet beloepsvalgene(
      id: { beloep: string; delbeloep: string },
      v: { beloep: Beloepsvalg | null; delbeloep: string },
      krevd: number,
      stilles: boolean,
      deler: boolean,
      beskrevetAv: string | undefined
    )}
      {#if stilles}
        <Knapperad
          navn={id.beloep}
          spoersmaal={SKJEMA.beloepSpoersmaal}
          {beskrevetAv}
          valg={[
            { verdi: 'hele', tekst: SKJEMA.heleKnapp },
            { verdi: 'deler', tekst: SKJEMA.delerKnapp },
            { verdi: 'ingenting', tekst: SKJEMA.ingenting },
          ]}
          bind:verdi={v.beloep}
          feil={feil(id.beloep)}
        />
      {/if}
      {#if deler}
        <Linjefelt
          id={id.delbeloep}
          etikett={SKJEMA.belopEtikett}
          hjelp={SKJEMA.belopHjelp(krevd)}
          enhet="kr"
          bredde="tall"
          inputmode="decimal"
          bind:verdi={v.delbeloep}
          feil={feil(id.delbeloep)}
        />
      {/if}
    {/snippet}

    <!-- En kravpost etter en beregningsregel har ikke et krevd beløp (KA-U66). BH tar stilling til
       regelen, kan kreve tilbud (KA-U69, KA-U71) og svarer på varselet og justeringen for posten
       (KA-U64, KA-U68, VS-U56, VS-U63). Prototype v3 og v4, `#svar`. -->
    {#snippet regelvalgene(p: Kravpost, regel: Regel, v: Postvalg, forutsatt: boolean)}
      {@render formvalget(
        `${uid}-form-${p.betegnelse}`,
        regel,
        krevdI(p),
        v,
        forutsatt ? `${uid}-form-${p.betegnelse}-forutsetninger` : undefined,
        stilt(lagene, 'krever_tilbud', p.id)
          ? { navn: `${uid}-tilbud-${p.betegnelse}`, posten: navnet(p) ?? SKJEMA.kravposten }
          : null
      )}
      <Subsidiaersetning
        vis={avviserFormen(v) && formenRammer(iKravposten(p))}
        gjelder={navnet(p)}
      />
      {#if stilt(lagene, 'varslet_i_tide', p.id)}
        {@const foer = varseletFoer(u, p)}
        {@const varselet = forutsetningene(p, 'rettidighet')}
        {@const justeringen = forutsetningene(p, 'justering')}
        {#snippet foranVarselet()}
          {@const eldre = varseletIEldreKrav(p)}
          {#if eldre}<Datoer linjer={[{ tekst: eldre }]} />{/if}
          <Gjelderhvis
            id={`${uid}-varsel-${p.betegnelse}-forutsetninger`}
            liste={varselet}
            punkt={forutsetning}
          />
        {/snippet}
        {#snippet foranJusteringen()}
          <Gjelderhvis
            id={`${uid}-justering-${p.betegnelse}-forutsetninger`}
            liste={justeringen}
            punkt={forutsetning}
          />
        {/snippet}
        {#snippet etterVarselet()}
          <Subsidiaersetning
            vis={(varseletIValgene(u, p, v, sendt, innsigelsene, uavklarte) === false ||
              !!v.tausOmVarselet) &&
              innsigelsenRammer('34.3.3', iKravposten(p))}
            gjelder={navnet(p)}
          />
        {/snippet}
        <Varseldatoer {u} gjelder={varseletForPosten(p)} svaretSendt={sendt} rader />
        <Varselstandpunkt
          varselId={`${uid}-varsel-${p.betegnelse}`}
          justeringId={`${uid}-justering-${p.betegnelse}`}
          overskrift={flere ? `${uid}-postnavn-${p.id}` : `${uid}-sp-post`}
          hjemmel={regel === 'regningsarbeid' ? '34.4' : '34.3.3'}
          foer={foer && {
            ...standpunktetMedBrevet(u, foer)!,
            gjaldtIkke: innsigelsenGjaldtIkke(u, foer.dokument, p),
          }}
          innsigelsene={innsigelseneVed(innsigelseneVist, varselhjemmelFor(p), p.id)}
          post={p.betegnelse}
          bind:varsletITide={v.varsletITide}
          bind:taus={v.tausOmVarselet}
          lagtTil={!!lagtTil}
          varselFeil={feil(`${uid}-varsel-${p.betegnelse}`)}
          bind:godtarJustering={v.godtarJustering}
          justeringValgfri={v.form !== 'godtar'}
          justeringFeil={feil(`${uid}-justering-${p.betegnelse}`)}
          {foranVarselet}
          {foranJusteringen}
          {etterVarselet}
          beskrevetAvVarselet={varselet.length
            ? `${uid}-varsel-${p.betegnelse}-forutsetninger`
            : undefined}
          beskrevetAvJusteringen={justeringen.length
            ? `${uid}-justering-${p.betegnelse}-forutsetninger`
            : undefined}
        />
      {/if}
    {/snippet}

    {#if hovedvarselet}
      {@const h = medHenvisningen(temanavn(svartemaene, '34.1.2'))}
      <Spoersmaal
        id={`${uid}-sp-varsel`}
        aktiv={foerstePunkt === '34.1.2'}
        tittel={h.tittel}
        hjemmel={h.hjemmel}
      >
        <Varseldatoer
          {u}
          spor="vederlag"
          krav={krav.id}
          sendt={SKJEMA.kravSendt}
          svaretSendt={sendt}
          rader
        />
        <Gjelderhvis
          id={`${uid}-itide-forutsetninger`}
          liste={iPosten(grunnene)}
          punkt={forutsetning}
        />
        <Kortsvar
          navn={`${uid}-itide`}
          spoersmaal={SKJEMA.varsletUtenOpphold}
          beskrevetAv={grunnene.length ? `${uid}-itide-forutsetninger` : undefined}
          valg={SVAR_OM_VARSELET}
          bind:verdi={valg.iTide}
          bind:taus={() => valg.tausOmHovedvarselet ?? false, (x) => (valg.tausOmHovedvarselet = x)}
          lagtTil={!!lagtTil}
          innsigelsene={motHovedvarselet}
          overskrift={`${uid}-sp-varsel`}
          feil={feil(`${uid}-itide`)}
        />
        <Subsidiaersetning
          vis={(hovedvarseletITide === false || !!valg.tausOmHovedvarselet) &&
            innsigelsenRammer('34.1.2')}
        />
        {@render begrunnelse('34.1.2')}
      </Spoersmaal>
    {/if}

    <!-- Punktet for posten i brevet (LV-U78). -->
    {#snippet postvalgene(p: Kravpost)}
      {@render metodevalgene(p)}
      {@const v = valg.poster[p.betegnelse]}
      {#if v && stilt(lagene, 'vurdering', p.id)}
        {@render beloepsvalgene(
          {
            beloep: `${uid}-beloep-${p.betegnelse}`,
            delbeloep: `${uid}-delbeloep-${p.betegnelse}`,
          },
          v,
          krevdI(p),
          stilt(lagene, 'vurdering', p.id),
          beloepsvalget(v, p) === 'deler',
          forutsetningene(p, 'oppgjoersform').length
            ? `${uid}-form-${p.betegnelse}-forutsetninger`
            : undefined
        )}
      {/if}
      {@render begrunnelse(p.betegnelse)}
    {/snippet}

    {#if flere}
      <!-- Overskriften gir gruppen et navn og postene i lista et nivå under (WCAG 1.3.1). -->
      <Spoersmaal
        id={`${uid}-sp-poster`}
        tittel={SKJEMA.kravpostene}
        aktiv={poster.some((p) => foerstePunkt === p.betegnelse)}
      >
        <p class="dempet">{SKJEMA.ettSvarPerPost}</p>
        <div class="snarveier">
          <Knapp variant="lenke" iFlukt onclick={godkjennAlleFormer}
            >{godkjennAlleFormerTekst}</Knapp
          >
          <Knapp variant="lenke" iFlukt onclick={godkjennAlle}
            >{harRegel ? SKJEMA.godkjennAlleFaste : SKJEMA.godkjennAlle}</Knapp
          >
        </div>
        <Postliste
          bind:this={postliste}
          bind:valgt={valgtPost}
          {poster}
          prefiks={uid}
          kolonne={SVARSKJEMA.postKolonne}
          navn={(p) => p.betegnelse}
          beskrivelse={(p) => p.beskrivelse}
          krever={(p) => kravetUtoverKnappen(p, krevdI(p))}
          kravet={kravetIKortform}
          {leselinje}
          foersteFelt={(p) => `${uid}-form-${p.betegnelse}`}
          valgene={postvalgene}
        />
      </Spoersmaal>
    {:else if poster[0]}
      {@const p = poster[0]}
      {@const h = medHenvisningen(temanavn(svartemaene, p.betegnelse))}
      {@const utover = kravetUtoverKnappen(p, krevdI(p))}
      <Spoersmaal
        id={`${uid}-sp-post`}
        aktiv={foerstePunkt === p.betegnelse}
        tittel={h.tittel}
        hjemmel={h.hjemmel}
      >
        {#if utover}<p class="dempet">{utover}</p>{/if}
        {@render postvalgene(p)}
      </Spoersmaal>
    {/if}

    <!-- Punktet for posten etter § 34.1.3 annet ledd i brevet (VS-U5). Datoen totalentreprenøren
       oppgir, står i kortet ved siden av (U-9 i BF-48). -->
    {#if saerskiltpost && valg.saerskilt}
      {@const s = valg.saerskilt}
      {@const h = medHenvisningen(temanavn(svartemaene, SAERSKILT))}
      {@const utover = kravetUtoverKnappen(saerskiltpost, krevdISaerskilt)}
      <!-- U-9 i BF-48: datoen totalentreprenøren oppgir, står i raden når støttekortet står under
         skjemaet (smal skjerm) eller ikke vises (brevet ved siden av). -->
      {@const kunnskapsraden: Datorad = {
        navn: SKJEMA.datorader.klarOverUtgiftene,
        verdi: kunnskapsdato ? dato(kunnskapsdato.dato) : SKJEMA.datorader.ikkeOppgitt,
        kilde: kunnskapsdato ? SKJEMA.datorader.oppgittI(kunnskapsdato.brev) : undefined,
        bareSmal: !vedSiden,
      }}
      <Spoersmaal
        id={`${uid}-sp-saerskilt`}
        aktiv={foerstePunkt === SAERSKILT}
        tittel={h.tittel}
        hjemmel={h.hjemmel}
      >
        {#if utover}<p class="dempet">{utover}</p>{/if}
        <!-- #3016: varselet står før oppgjørsformen og beløpet. -->
        <Varseldatoer
          {u}
          gjelder={varseletFoerBrevet(paaDagen, '34.1.3')}
          svaretSendt={sendt}
          rader
          medDatoen
          foerst={[kunnskapsraden]}
          id={`${uid}-kunnskapsdato-ved-valget`}
        />
        <Gjelderhvis
          id={`${uid}-saerskilt-itide-forutsetninger`}
          liste={forutsetningeneForVarselet}
          punkt={forutsetning}
        />
        {@const varselBeskrevetAv = [
          ...(forutsetningeneForVarselet.length ? [`${uid}-saerskilt-itide-forutsetninger`] : []),
          `${uid}-kunnskapsdato-ved-valget`,
        ].join(' ')}
        <Kortsvar
          navn={`${uid}-saerskilt-itide`}
          spoersmaal={SKJEMA.varsletUtenOpphold}
          beskrevetAv={varselBeskrevetAv}
          valg={svarOmSaerskiltVarsel}
          bind:verdi={s.varsletITide}
          bind:taus={() => s.tausOmVarselet ?? false, (x) => (s.tausOmVarselet = x)}
          lagtTil={!!lagtTil}
          innsigelsene={motSaerskiltVarsel}
          overskrift={`${uid}-sp-saerskilt`}
          feil={feil(`${uid}-saerskilt-itide`)}
        />
        {#if fastSumISaerskilt && saerskiltITide === false}
          <Linjefelt
            id={`${uid}-saerskilt-begrenset`}
            etikett={SKJEMA.begrensetEtikett}
            hjelp={SKJEMA.begrensetHjelp}
            enhet="kr"
            bredde="tall"
            inputmode="decimal"
            bind:verdi={s.begrenset}
            feil={feil(`${uid}-saerskilt-begrenset`)}
          />
        {/if}
        {@render begrunnelse(innsigelsesnoekkel(SAERSKILT, '34.1.3'))}
        <!-- Innsigelsen etter punkt 34.1.3 rammer bare den særskilte posten (VS-U119, VS-U120), som er
           det siste punktet, så setningen nevner den ikke. -->
        <Subsidiaersetning
          vis={(saerskiltITide === false || !!s.tausOmVarselet) && innsigelsenRammer('34.1.3')}
        />
        <Gjelderhvis
          id={`${uid}-saerskilt-form-forutsetninger`}
          liste={formforutsetningeneISaerskilt}
          punkt={forutsetning}
        />
        {@render formvalget(
          `${uid}-saerskilt-form`,
          saerskiltpost.oppgjoersform,
          krevdISaerskilt,
          s,
          formforutsetningeneISaerskilt.length ? `${uid}-saerskilt-form-forutsetninger` : undefined,
          stilt(lagene, 'produktivitet_krever_tilbud')
            ? { navn: `${uid}-saerskilt-tilbud`, posten: SKJEMA.denSaerskiltePosten }
            : null
        )}
        <Subsidiaersetning
          vis={avviserFormen(s) && formenRammer((x) => x.saerskilt === SAERSKILT)}
        />
        <!-- Har beløpet samme vilkår som oppgjørsformen, står de én gang, og beløpet viser til dem,
           som for kravpostene (KA-U72, #3016). -->
        {#if !sammeVilkaarISaerskilt}
          <Gjelderhvis
            id={`${uid}-saerskilt-forutsetninger`}
            liste={forutsetningeneISaerskilt}
            punkt={forutsetning}
          />
        {/if}
        {@render beloepsvalgene(
          { beloep: `${uid}-saerskilt-beloep`, delbeloep: `${uid}-saerskilt-delbeloep` },
          s,
          krevdISaerskilt,
          fastSumISaerskilt,
          fastSumISaerskilt && s.beloep === 'deler',
          !forutsetningeneISaerskilt.length
            ? undefined
            : sammeVilkaarISaerskilt
              ? `${uid}-saerskilt-form-forutsetninger`
              : `${uid}-saerskilt-forutsetninger`
        )}
        {@render begrunnelse(SAERSKILT)}
      </Spoersmaal>
    {/if}
  {/snippet}
</Svarskjema>

<style>
  .kunnskapsdato {
    font-size: 14px;
    color: var(--ink-2);
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  .tilbud {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-1) var(--spacing-3);
    min-height: 44px;
    margin-top: var(--spacing-1);
    cursor: pointer;
  }
  .tilbud .hjemmel {
    font-size: 14px;
    color: var(--ink-3);
  }
  .snarveier {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-2) var(--spacing-5);
  }
</style>
