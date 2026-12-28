<!--
  BH skriver svar på krav om vederlag (Varden, skjerm B), i skallet for svarskjemaene
  (`Svarskjema.svelte`): innsigelsen mot varselet etter punkt 34.1.2, og for hver kravpost innsigelsene,
  oppgjørsformen og beløpet, også hvis hver innsigelse fører frem (VS-U165). En særskilt kravpost og rigg og
  drift er kravposter som de andre (OV-U152). Ingenting er forhåndsvalgt. Rekkefølgen er fast i skjemaet, og
  panelet har brevets. Kommandoen bygges i `kommandoer.ts`, og kjernen regner resultatet, lager brevet og
  avviser det den ikke godtar.
-->
<script lang="ts">
  import { varsleneForVederlagskravet } from '#kjerne/utledning/varslene.ts';
  import {
    kravposterI,
    stedetForVarselet,
    svarenePaaKravpostene,
  } from '#kjerne/spor/vederlag/format.ts';
  import { innsigelsesnoekkel } from '#kjerne/innganger/blankett.ts';
  import { svarpunktet, svarpunkteneIVederlaget } from '#kjerne/spor/vederlag/tekst.ts';
  import { FORHOLDET, kroner, medHardeMellomrom } from '#kjerne/frosset/tekst.ts';
  import { svaretPaaForholdet, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { grupperKroner, lesKroner } from '#lib/utils/belop.ts';
  import type { Forutsetning, Vederlagsspoersmaal } from '#kjerne/spor/vederlag/kommando.ts';
  import { varseletFoer } from '#lib/kjernesak/vederlagskrav.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kravpost, Kravpostvarsel, Standpunkt } from '#kjerne/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datorader, { type Datorad } from './Datorader.svelte';
  import Forholdsgrunn from './Forholdsgrunn.svelte';
  import Gjelderhvis from './Gjelderhvis.svelte';
  import Knapp from './Knapp.svelte';
  import Endretkrav from './Endretkrav.svelte';
  import { endretSidenSvaret } from './oppdatertsvar';
  import Knapperad from './Knapperad.svelte';
  import Postliste from './Postliste.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Svarskjema from './Svarskjema.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Varseldatoer from './Varseldatoer.svelte';
  import Varselspoersmaal from './Varselspoersmaal.svelte';
  import { innsigelsenSomHindrer, uavklarteForPostene } from '#lib/kjernesak/innsigelser.ts';
  import {
    innsigelsenSomGisOpp,
    innsigelseneISkjemaet,
    innsigelseneVed,
    innsigelsespoersmaalet,
  } from './innsigelser';
  import {
    avslaarJusteringen,
    beloepet,
    beloepsvalget,
    etterRegel,
    foelgVarselspoersmaalet,
    harBeloep,
    hjemmelenVedFormen,
    innsigelsenI,
    kanKreveTilbud,
    kanSiOmJusteringen,
    kravetIKortform,
    krevdForm,
    postvalget,
    somNyttSvar,
    tomPost,
    tomtSvar,
    varsleneEtter,
    vederlagssvaret,
    type Beloepsvalg,
    type Form,
    type Formvalg,
    type Postvalg,
    type Svarvalg,
  } from './kommandoer';
  import { fokuser } from './mangler';
  import { innsigelsenGjaldtIkke } from './varsellinjene';
  import { brevet, nyttSvarIUtkastet, sisteKunnskapsdatoen, standpunktene } from './lesing';
  import {
    type Skjemalinje,
    begrunnelserForTemaene,
    medHenvisningen,
    temanavn,
    manglene,
    stilt,
    ubesvart,
    ugyldig,
    utenforBrevet,
    valgfri,
  } from './svarskjema';
  import {
    BREVKONTROLL,
    VIRKNING,
    BREVSTEG,
    FORHOLDSSVAR,
    HOVEDLINJER,
    SKJEMA,
    SVARSKJEMA,
    brevref,
    grunntekst,
    innsigelsenOmVarselet,
    leselinjeneMedVilkaar,
    gjelderIkkeTekst,
    oppgivelsestekst,
    VEDERLAGET,
    standpunkttekst,
    dato,
    hjemmelsmerke,
    type Leselinje,
  } from './tekster';

  let {
    kjernesak,
    u,
    valg = $bindable(tomtSvar()),
    onbrevkontroll,
    onforkast,
    onforholdet,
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
  } = $props();
  const uid = $props.id();

  const krav = $derived(u.spor.vederlag.gjeldendeKrav!);
  const endret = $derived(endretSidenSvaret(u, 'vederlag', valg, krav));
  const innsigelseneVist = $derived(innsigelseneISkjemaet(u, 'vederlag'));
  const uavklarte = $derived(uavklarteForPostene(innsigelseneVist));
  const poster = $derived(kravposterI(krav));
  const flere = $derived(poster.length > 1);
  const navnet = (p: Kravpost) => (flere ? p.betegnelse : undefined);
  const krevdI = (p: Kravpost) => p.beloep ?? 0;
  // Linjen om kravet står bare når den sier mer enn knappen for oppgjørsformen: justerte
  // enhetspriser, PNS, anslaget eller kostnadsoverslaget (#3016), og at kravposten er særskilt.
  const kravetUtoverKnappen = (p: Kravpost): string | null =>
    [
      p.saerskilt && SKJEMA.saerskiltPost[p.saerskilt],
      !p.oppgjoersform
        ? SKJEMA.teKreverBeloep(krevdI(p))
        : etterRegel(p)
          ? p.justert || p.anslag !== undefined || p.kostnadsoverslag !== undefined || p.pns
            ? SKJEMA.teKreverRegel(p)
            : null
          : p.pns
            ? SKJEMA.teTilbyr(krevdI(p), p.pns)
            : null,
    ]
      .filter(Boolean)
      .join('. ') || null;
  const medForm = $derived(poster.filter((p) => p.oppgjoersform));
  const harRegel = $derived(poster.some(etterRegel));
  const godkjennAlleFormerTekst = $derived(
    !harRegel
      ? SKJEMA.godkjennAlleFormer
      : medForm.every(etterRegel)
        ? SKJEMA.godkjennAlleFormerRegel
        : SKJEMA.godkjennAlleFormerBlandet
  );

  let aapneUnntak = $state<string[]>([]);
  let valgtPost = $state<string | null>(null);
  let postliste = $state<Postliste<Kravpost> | null>(null);
  /** Innsigelsene byggherren har hatt mot varslene etter `hjemmel`, for hele kravet eller kravposten. */
  const tidligere = (hjemmel: '34.1.2' | Kravpostvarsel['hjemmel'] | null, p?: Kravpost) =>
    innsigelseneVed(innsigelseneVist, hjemmel, p?.id);
  const spoersmaaletOm = (p: Kravpost, hjemmel: Kravpostvarsel['hjemmel'] | null) =>
    `${hjemmel} ${innsigelsespoersmaalet(
      varsleneEtter(p, hjemmel)
        .map((v) => v.id + ' ' + v.henvisning.dato)
        .join(' '),
      tidligere(hjemmel, p)
    )}`;
  // Valgene for hver kravpost i gjeldende krav finnes før skjemaet tegnes, også når kravet er nytt.
  $effect.pre(() => {
    for (const p of poster) {
      const v = (valg.poster[p.betegnelse] ??= tomPost());
      foelgVarselspoersmaalet(v, spoersmaaletOm(p, hjemmelenVedFormen(p)), {
        omVarselet: null,
        motVarslene: [],
      });
      foelgVarselspoersmaalet(
        v,
        spoersmaaletOm(p, '34.1.3'),
        { omSaerskiltVarsel: null, motSaerskilteVarsler: [] },
        'saerskiltspoersmaal'
      );
    }
    foelgVarselspoersmaalet(
      valg,
      innsigelsespoersmaalet(
        varsleneForVederlagskravet(u, krav)
          .map((v) => v.id + ' ' + v.dato)
          .join(' '),
        tidligere('34.1.2')
      ),
      { omVarselet: null }
    );
  });
  function godkjennAlleFormer() {
    for (const p of medForm) (valg.poster[p.betegnelse] ??= tomPost()).form = 'godtar';
  }
  function godkjennAlle() {
    for (const p of poster)
      if (!etterRegel(p)) (valg.poster[p.betegnelse] ??= tomPost()).beloep = 'hele';
  }

  // Svaret uten begrunnelsene og forbeholdet, så det ikke regnes på nytt for hvert tegn i et
  // tekstfelt (#1925).
  const brevutkast = $derived(
    vederlagssvaret(
      { omVarselet: valg.omVarselet, poster: valg.poster, begrunnelser: {}, forbehold: '' },
      u,
      kjernesak.regler,
      []
    )!
  );
  // Revisjonen av det gjeldende svaret når kravversjonen har et (HF-U29).
  const utkast = $derived(somNyttSvar(brevutkast, valg.erstatter));
  const etter = $derived(kjernesak.forhaandsvist(utkast));
  // OV-U33: lagene står også før spørsmålene er besvart (`lagIVederlaget`).
  const lagene = $derived(kjernesak.lagForUtkastet(brevutkast.svar[0], 'vederlag'));
  const innsigelsen = $derived(innsigelsenI(valg.omVarselet));
  // VS-U167: der løsningen ikke venter varselet, kan byggherren likevel legge til innsigelsen.
  const varseletVentes = $derived(!valgfri(lagene, 'hovedkrav_varslet_i_tide'));
  const foerstePunkt = $derived.by(() => {
    const sporsmaalene = lagene?.ubesvart ?? [];
    if (ubesvart(lagene, 'hovedkrav_varslet_i_tide')) return '34.1.2';
    return poster.find((p) => sporsmaalene.some((s) => s.gjelder === p.id))?.betegnelse;
  });
  type IPosten = { f: Forutsetning; post?: Kravpost };
  const forutsetningene = (
    p: Kravpost,
    art: 'beloep' | 'oppgjoersform' | 'rettidighet',
    hjemmel?: string | null
  ): IPosten[] =>
    (
      lagene?.standpunkter.find(
        (x) => x.art === art && x.gjelder === p.id && (!hjemmel || x.hjemmel === hjemmel)
      )?.forutsetninger ?? []
    ).map((f) => ({ f, post: p }));
  // Grunnene fra grunnlaget står først i hver liste kjernen gir, og gjelder også varselet
  // (oppdragsgiver 30.10, 1A i #1411).
  const grunnene = $derived(
    poster[0] ? forutsetningene(poster[0], 'beloep').filter(({ f }) => 'grunn' in f) : []
  );
  const grunnlagsbrev = $derived.by(() => {
    const g = svaretPaaForholdet(u);
    return g ? brevet(u, g.dokument) : null;
  });
  const nyttSvar = $derived(nyttSvarIUtkastet(u, etter, 'vederlag'));
  // Standpunktene i svaret slik kjernen forhåndsviser det, med laget brevet gir dem.
  const nyeStandpunkter = $derived(nyttSvar ? standpunktene(nyttSvar, etter!) : []);
  const postenFor = (s: Standpunkt) =>
    'gjelder' in s && s.gjelder !== undefined ? poster.find((p) => p.id === s.gjelder) : undefined;
  /** VS-U137 punkt 12: svaret sier at innsigelsen for en annen kravpost ikke gjelder denne. */
  const gjelderIkke = (post: Kravpost): string | null => {
    const x = uavklarte.get(post.id);
    return x
      ? gjelderIkkeTekst(brevet(u, x.dokument)!, post.betegnelse, x.gjaldt === 'annet_varsel')
      : null;
  };
  /** Linjen når svaret frafaller innsigelsen fra et tidligere brev (VS-U146 punkt 12). */
  const frafallet = (
    hjemmel: '34.1.2' | Kravpostvarsel['hjemmel'],
    p?: Kravpost
  ): string | null => {
    const x = innsigelsenSomGisOpp(true, tidligere(hjemmel, p));
    return (
      x && oppgivelsestekst(hjemmel, x.sist?.brev ?? x.brev, true, p && navnet(p), x.sist?.mener)
    );
  };
  const standpunktteksten = (s: Standpunkt): string => {
    const post = postenFor(s);
    if (s.art === 'rettidighet' && s.iTide) {
      const frafalt = !post
        ? frafallet('34.1.2')
        : s.hjemmel === '34.1.3' || s.hjemmel === '34.3.3' || s.hjemmel === '34.4'
          ? s.hjemmel !== '34.1.3' && gjelderIkke(post)
            ? gjelderIkke(post)
            : frafallet(s.hjemmel, post)
          : null;
      if (frafalt) return frafalt;
    }
    const krevd = s.art === 'beloep' && post ? krevdI(post) : undefined;
    return standpunkttekst(s, true, krevd, post && navnet(post));
  };
  /** Det svaret sier om kravposten hvis innsigelsen etter § 34.1.2 fører frem (VS-U164, VS-U165). */
  const postutfall = $derived(nyttSvar ? svarenePaaKravpostene(nyttSvar) : []);
  const hvisForSent = (x: (typeof postutfall)[number], post: Kravpost): string => {
    const foerste = x.ledd[0]!;
    return SKJEMA.linjeHvisForSent(
      !foerste.foererFram.includes('34.1.2')
        ? 'gjelder_ikke'
        : x.tapt
          ? 'tapt'
          : foerste.oppgjoer?.staar_igjen !== undefined
            ? { staarIgjen: foerste.oppgjoer.staar_igjen }
            : { beloep: foerste.beloep! },
      navnet(post) ?? null
    );
  };
  const linjer = $derived(
    nyeStandpunkter.flatMap((l) => {
      const { lag, vilkaar, heller } = l;
      if ('grunn' in l)
        return [
          { punkt: FORHOLDET, tekst: grunntekst(l.grunn, true, l.brev), lag, vilkaar, heller },
        ];
      const s = l.standpunkt;
      const punkt = svarpunktet(s, krav) ?? (s.art === 'rettidighet' ? s.hjemmel : undefined);
      const linjen = { punkt, tekst: standpunktteksten(s), lag, vilkaar, heller };
      if (s.art !== 'rettidighet' || s.hjemmel !== '34.1.2' || s.iTide) return [linjen];
      return [
        linjen,
        ...postutfall.flatMap((b) => {
          const post = poster.find((p) => p.id === b.gjelder);
          return post
            ? [{ punkt, tekst: hvisForSent(b, post), lag: null, vilkaar: undefined, heller: false }]
            : [];
        }),
      ];
    })
  );
  // Leselinjen for en lukket kravpost: standpunktene slik kjernen skriver dem, eller valgene
  // til svaret er fullstendig.
  const leselinje = (p: Kravpost): Leselinje[] => {
    const fra = leselinjeneMedVilkaar(
      nyeStandpunkter,
      p,
      VEDERLAGET.lagetVilkaar,
      innsigelsenSomHindrer(tidligere(hjemmelenVedFormen(p), p))?.sist?.mener ??
        varseletFoer(u, p)?.iTide === false,
      gjelderIkke(p)
    );
    if (fra.length) return fra;
    const v = postvalget(valg, p.betegnelse);
    const innsigelseslinje = (
      hjemmel: Kravpostvarsel['hjemmel'] | null,
      svaret: Postvalg['omVarselet'],
      beloep?: number
    ) => {
      const mener = innsigelsenI(svaret);
      return hjemmel && mener && SKJEMA.linjeInnsigelsen(hjemmel, mener, beloep);
    };
    return [
      innsigelseslinje(
        '34.1.3',
        v.omSaerskiltVarsel,
        harBeloep(v, p) ? beloepet(v.begrenset) : undefined
      ),
      formlinje(v, p),
      innsigelseslinje(hjemmelenVedFormen(p), v.omVarselet),
      beloepslinje(beloepsvalget(v, p), v.delbeloep),
    ].flatMap((tekst) => (tekst ? [{ tekst }] : []));
  };
  const formlinje = (v: Postvalg, p: Kravpost): string | null => {
    const krevd = krevdForm(p);
    if (!krevd) return null;
    const tilbud = kanKreveTilbud(v, p) && v.kreverTilbud;
    const form =
      v.form === 'godtar'
        ? SKJEMA.godkjenner(krevd)
        : v.form === 'avslaar' && krevd !== 'tilbud'
          ? SKJEMA.godkjennerIkkeRegel(krevd)
          : v.form !== null && v.form !== 'avslaar'
            ? SKJEMA.menerForm(v.form)
            : tilbud && krevd !== 'tilbud'
              ? SKJEMA.godkjennerIkkeRegel(krevd)
              : null;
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
  // Beløp i mer enn ett lag er alternativer, ikke tillegg (Varden, skjerm B).
  const alternativer = $derived(
    !!innsigelsen ||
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
    gjelder: string,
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
  const begrensetFeil = (p: Kravpost): string | null => {
    const v = postvalget(valg, p.betegnelse);
    if (!innsigelsenI(v.omSaerskiltVarsel) || !harBeloep(v, p)) return null;
    return beloepsfeil(
      v.begrenset,
      'begrenset_beloep',
      p.id,
      SKJEMA.begrensetOver,
      SKJEMA.manglerBegrenset
    );
  };
  // Beløpet prøves mot det neste beløpet, så feilen ved det kommer først.
  const hvisForSentFeil = (p: Kravpost): string | null => {
    const v = postvalget(valg, p.betegnelse);
    if (!innsigelsen || v.gjelderIkke || !harBeloep(v, p)) return null;
    const lest = lesKroner(v.hvisForSent);
    if ('feil' in lest) return lest.feil;
    const nesteMangler =
      ubesvart(lagene, 'vurdering', p.id) || !!delbeloepFeil(p) || !!begrensetFeil(p);
    return !nesteMangler && ugyldig(lagene, 'hvis_for_sent', p.id) ? SKJEMA.hvisForSentOver : null;
  };
  // Punktene i brevet skjemaet har spørsmål for: varselet etter § 34.1.2 og ett per kravpost
  // (LV-U78).
  const svartemaene = $derived(
    svarpunkteneIVederlaget(krav, u.spor.forhold.gjeldendeKrav, kjernesak.regler).flatMap((t) =>
      t.punkt === FORHOLDET
        ? []
        : // Med harde mellomrom, som overskriften i brevet (sprak.md).
          [{ ...t, overskrift: t.overskrift && medHardeMellomrom(t.overskrift) }]
    )
  );
  const begrunnelserISkjemaet = $derived(
    begrunnelserForTemaene(svartemaene, (punkt) => {
      if (!lagene || utenforBrevet(lagene, punkt)) return false;
      if (punkt === '34.1.2') return valg.omVarselet !== null;
      const post = poster.find((p) => p.betegnelse === punkt);
      return !!post && lagene.standpunkter.some((s) => s.gjelder === post.id && s.besvart);
    })
  );
  // Innsigelsen etter § 34.1.3 har sin egen begrunnelse når kravposten har et beløp (BL-20).
  const innsigelsesbegrunnelsene = $derived(
    poster.map((p) => {
      const v = postvalget(valg, p.betegnelse);
      return {
        punkt: innsigelsesnoekkel(p.betegnelse, '34.1.3'),
        navn: [navnet(p), SKJEMA.datoeneSaerskilt(false)].filter(Boolean).join(': '),
        besvart: !!innsigelsenI(v.omSaerskiltVarsel) && harBeloep(v, p),
      };
    })
  );
  const varsellinje = $derived(
    valg.omVarselet === 'ingen' || (valg.omVarselet === null && !varseletVentes)
      ? (frafallet('34.1.2') ??
          (valg.omVarselet && FORHOLDSSVAR.varselSvar(false)[valg.omVarselet]))
      : valg.omVarselet && FORHOLDSSVAR.varselSvar(false)[valg.omVarselet]
  );
  const skjemapunkter = $derived([
    ...(grunnlagsbrev && grunnene.length
      ? [
          {
            punkt: FORHOLDET,
            navn: SKJEMA.forholdspunktet,
            linjer: nyttSvar
              ? linjer.filter((l) => l.punkt === FORHOLDET)
              : grunnene.flatMap(({ f }) =>
                  'grunn' in f
                    ? [{ tekst: grunntekst(f.grunn, true, grunnlagsbrev), lag: null }]
                    : []
                ),
          },
        ]
      : []),
    ...begrunnelserISkjemaet
      .filter((p) =>
        p.punkt === '34.1.2'
          ? varseletVentes || varsellinje !== null
          : !nyttSvar || linjer.some((l) => l.punkt === p.punkt)
      )
      .map((p) => {
        const fraBrevet = linjer.filter((l) => l.punkt === p.punkt);
        const post = poster.find((q) => q.betegnelse === p.punkt);
        const status: Skjemalinje[] = (
          post ? leselinje(post).map((l) => l.tekst) : varsellinje ? [varsellinje] : []
        ).map((tekst) => ({ tekst, lag: null }));
        return {
          ...p,
          aktiv: foerstePunkt === p.punkt,
          anker: !post ? `${uid}-sp-varsel` : flere ? `${uid}-post-${post.id}` : `${uid}-sp-post`,
          linjer: fraBrevet.length
            ? fraBrevet
            : status.length
              ? status
              : [{ tekst: SKJEMA.ikkeBesvart, lag: null }],
        };
      }),
  ]);
  const mangler = $derived(
    manglene(uid, [
      {
        felt: 'itide',
        post: null,
        tekst: ubesvart(lagene, 'hovedkrav_varslet_i_tide')
          ? FORHOLDSSVAR.manglerVarsel
          : ugyldig(lagene, 'hovedkrav_varslet_i_tide')
            ? SKJEMA.innsigelsenMaaGjelde
            : null,
      },
      ...poster.flatMap((p) => {
        const naar = (feil: boolean, tekst: string) => (feil ? tekst : null);
        const felt: [string, string | null][] = [
          ['hvisforsent', hvisForSentFeil(p)],
          [
            'saerskilt',
            naar(
              ubesvart(lagene, 'saerskilt_varslet_i_tide', p.id),
              SKJEMA.manglerInnsigelsen('34.1.3')
            ),
          ],
          ['begrenset', begrensetFeil(p)],
          [
            'form',
            naar(
              ubesvart(lagene, 'aksepterer', p.id) ||
                ubesvart(lagene, 'oensket_oppgjoersform', p.id),
              SKJEMA.manglerForm
            ),
          ],
          [
            'varsel',
            naar(
              ubesvart(lagene, 'varslet_i_tide', p.id),
              SKJEMA.manglerInnsigelsen(hjemmelenVedFormen(p) ?? '')
            ),
          ],
          [
            'justering',
            naar(ubesvart(lagene, 'hvis_kravets_form', p.id), SKJEMA.manglerHvisJustert),
          ],
          ['beloep', naar(ubesvart(lagene, 'vurdering', p.id), SKJEMA.manglerBeloep)],
          ['delbeloep', delbeloepFeil(p)],
        ];
        return felt.map(([navn, tekst]) => ({
          felt: `${navn}-${p.betegnelse}`,
          post: p.id,
          tekst: tekst && SKJEMA.iPosten(navnet(p) ?? null, tekst),
        }));
      }),
    ])
  );

  const virkninger = $derived([
    BREVSTEG.enigheten,
    ...postutfall.flatMap((x) => {
      const post = poster.find((p) => p.id === x.gjelder)!;
      if (x.tapt) return [SKJEMA.tapIPosten(post.betegnelse)];
      return x.venter ? [SKJEMA.venterPaaTilbud(post.betegnelse)] : [];
    }),
    ...(nyttSvar?.beslutningsgrunnlag.sammenfall
      ? [VIRKNING.sammenfall('vederlagsjustering')]
      : []),
    ...(kjernesak.forbehold ? [VIRKNING.forbehold] : []),
    // KA-U64: varselet etter § 34.4 har ingen virkning.
    ...(nyttSvar?.standpunkter.some(
      (s) => s.art === 'rettidighet' && !s.iTide && s.hjemmel !== '34.4'
    )
      ? [BREVKONTROLL.akseptOmfatterInnsigelsene]
      : []),
  ]);

  /** Oppgjørsformene byggherren kan mene, uten den totalentreprenøren krever (OV-U115 punkt 1 og 5). */
  const FORMENE: Form[] = ['enhetspriser', 'justerte_enhetspriser', 'regningsarbeid'];
  const formene = (
    p: Kravpost
  ): { verdi: Formvalg; tekst: string; merke?: string; lest?: string }[] => {
    const krevd = krevdForm(p)!;
    return [
      {
        verdi: 'godtar',
        tekst: SKJEMA.formKnapp(krevd),
        // Formen totalentreprenøren har tilbudt eller krevd, er merket i knappen (#3016).
        ...(krevd === 'tilbud'
          ? { merke: kroner(krevdI(p)), lest: SKJEMA.tilbudtLest(krevdI(p)) }
          : { merke: SKJEMA.krevd, lest: SKJEMA.krevdLest(krevd) }),
      },
      ...(etterRegel(p) ? [{ verdi: 'avslaar' as const, tekst: FORHOLDSSVAR.avslaar }] : []),
      ...FORMENE.filter((f) => f !== krevd).map((f) => ({ verdi: f, tekst: SKJEMA.formKnapp(f) })),
    ];
  };
  /** Brevet varselet står i. */
  const varselbrevet = (v: Kravpostvarsel) => brevet(u, stedetForVarselet(v))!;
  const varselvalgene = (p: Kravpost, hjemmel: Kravpostvarsel['hjemmel']) =>
    varsleneEtter(p, hjemmel).map((v) => ({
      id: v.id,
      tekst: SKJEMA.varseletGjelder(v.gjelder, varselbrevet(v), v.henvisning.dato),
    }));
  /** Datoene for varslene, og når totalentreprenøren ble klar over utgiftene (VS-U146 punkt 17). */
  const datoene = (p: Kravpost, hjemmel: Kravpostvarsel['hjemmel']): Datorad[] =>
    varsleneEtter(p, hjemmel).flatMap((v) => {
      const R = SKJEMA.datorader;
      const klarOver = hjemmel === '34.1.3' ? sisteKunnskapsdatoen(u, v.id) : null;
      return [
        ...(hjemmel === '34.1.3'
          ? [
              {
                navn: R.klarOverUtgiftene,
                verdi: klarOver ? dato(klarOver.dato) : R.ikkeOppgitt,
                kilde: klarOver ? R.oppgittI(klarOver.brev) : undefined,
              },
            ]
          : []),
        {
          navn: R.varslet,
          verdi: dato(v.henvisning.dato),
          kilde: brevref(varselbrevet(v)),
        },
      ];
    });
  // Skjemaet har punktet for varselet når innsigelsen er ventet, lagt til eller gjort gjeldende før.
  let lagtTil = $state(false);
  const varseletStaar = $derived(
    lagtTil || valg.omVarselet !== null || !!innsigelsenSomHindrer(tidligere('34.1.2'))
  );
  async function leggTilInnsigelsen() {
    lagtTil = true;
    await fokuser(() => document.getElementById(`${uid}-itide`));
  }
  /** Byggherrens svar på varselet etter § 34.3.3 i et tidligere brev, når de ikke hadde en innsigelse. */
  const sagtFoer = (p: Kravpost): string | null => {
    const foer = varseletFoer(u, p);
    if (!foer?.iTide || hjemmelenVedFormen(p) !== '34.3.3') return null;
    const brev = brevet(u, foer.dokument)!;
    const annet = innsigelsenGjaldtIkke(u, foer.dokument, p);
    return annet ? SKJEMA.uavklart.gjaldtIkke(brev, annet) : SKJEMA.varseletITideFoer(brev);
  };
  const overskriften = (p: Kravpost) => (flere ? `${uid}-postnavn-${p.id}` : `${uid}-sp-post`);
  /** Det første feltet i kravposten. */
  const foersteFeltet = (p: Kravpost) => {
    const felt = innsigelsen
      ? 'gjelderikke'
      : p.saerskilt
        ? 'saerskilt'
        : p.oppgjoersform
          ? 'form'
          : 'beloep';
    return `${uid}-${felt}-${p.betegnelse}`;
  };
</script>

<!-- Forutsetningene i en kravpost gjelder den, også innsigelsen etter § 34.3.3 (`innenforKravposten`). -->
{#snippet forutsetning({ f, post }: IPosten)}
  {#if 'grunn' in f}
    <Forholdsgrunn grunn={f.grunn} brev={grunnlagsbrev!} {onforholdet} />
  {:else if 'justering' in f && !avslaarJusteringen(postvalget(valg, post!.betegnelse), post!)}
    <a href={`#${uid}-justering-${post!.betegnelse}`}>{SKJEMA.svaretOmJusteringen}</a>
  {:else if 'oppgjoersform' in f || 'justering' in f}
    <a href={`#${uid}-form-${post!.betegnelse}`}>{SKJEMA.standpunktetTilFormen}</a>
  {:else if f.innsigelse === '34.1.2'}
    <a href={`#${uid}-itide`}>{innsigelsenOmVarselet('34.1.2', innsigelsen ?? undefined)}</a>
  {:else}
    {@const v = postvalget(valg, post!.betegnelse)}
    {@const saerskilt = f.innsigelse === '34.1.3'}
    <a href={`#${uid}-${saerskilt ? 'saerskilt' : 'varsel'}-${post!.betegnelse}`}
      >{innsigelsenOmVarselet(
        f.innsigelse,
        innsigelsenI(saerskilt ? v.omSaerskiltVarsel : v.omVarselet) ?? undefined
      )}</a
    >
  {/if}
{/snippet}

<Svarskjema
  forbeholdFoldet
  {onforholdet}
  lagfeil={lagene === null}
  {kjernesak}
  {u}
  spor="vederlag"
  {utkast}
  medTekstene={(punktene) =>
    somNyttSvar(vederlagssvaret(valg, u, kjernesak.regler, punktene)!, valg.erstatter)}
  bind:tekster={valg}
  {alternativer}
  {virkninger}
  {mangler}
  {postliste}
  {begrunnelserISkjemaet}
  begrunnelserUtenTema={innsigelsesbegrunnelsene}
  {skjemapunkter}
  {onbrevkontroll}
  {onforkast}
  skjemanavn
>
  {#snippet spoersmaal(feil, begrunnelse)}
    <!-- Det byggherren godkjenner for kravposten hvis innsigelsen etter punkt 34.1.2 fører frem. -->
    {#snippet hvisForSentfeltet(p: Kravpost, v: Postvalg)}
      {#if v.gjelderIkke || (harBeloep(v, p) ? v.hvisForSent : v.staarIgjen) || aapneUnntak.includes(p.id)}
        <div class="felt">
          <label class="avkrysning">
            <input
              type="checkbox"
              id={`${uid}-gjelderikke-${p.betegnelse}`}
              bind:checked={v.gjelderIkke}
            />
            <span>{SKJEMA.gjelderIkkePosten}</span>
          </label>
          {#if v.gjelderIkke}
            <!-- Kravposten har ikke noe tall for innsigelsen (VS-U165). -->
          {:else if harBeloep(v, p)}
            <Linjefelt
              id={`${uid}-hvisforsent-${p.betegnelse}`}
              etikett={SKJEMA.hvisForSentEtikett}
              hjelp={SKJEMA.hvisForSentHjelp(!!innsigelsenI(v.omSaerskiltVarsel))}
              enhet="kr"
              bredde="tall"
              inputmode="decimal"
              valgfri
              bind:verdi={v.hvisForSent}
              feil={feil(`${uid}-hvisforsent-${p.betegnelse}`)}
            />
          {:else}
            <Tekstomraade
              id={`${uid}-hvisforsent-${p.betegnelse}`}
              etikett={SKJEMA.staarIgjenEtikett}
              hjelp={SKJEMA.staarIgjenHjelp}
              rader={2}
              valgfri
              bind:verdi={v.staarIgjen}
            />
          {/if}
        </div>
      {:else}
        <div class="unntak">
          <span>{SKJEMA.linjeHvisForSent('tapt', null)}.</span>
          <Knapp
            variant="lenke"
            iFlukt
            onclick={async () => {
              aapneUnntak = [...aapneUnntak, p.id];
              await fokuser(() => document.getElementById(`${uid}-hvisforsent-${p.betegnelse}`));
            }}>{SKJEMA.endre}</Knapp
          >
        </div>
      {/if}
    {/snippet}

    <!-- Innsigelsen etter punkt 34.1.3 for kravposten, med beløpet når den fører frem (VS-U5, VS-U165). -->
    {#snippet saerskiltinnsigelsen(p: Kravpost, v: Postvalg)}
      {@const id = `${uid}-saerskilt-${p.betegnelse}`}
      {@const forutsatt = forutsetningene(p, 'rettidighet', '34.1.3')}
      {@const rader = datoene(p, '34.1.3')}
      {@const flereVarsler = varsleneEtter(p, '34.1.3').length > 1}
      <Varselspoersmaal
        kompakt
        navn={id}
        hjemmel="34.1.3"
        spoersmaal={SKJEMA.innsigelsenMot('34.1.3', flereVarsler)}
        tittel={SKJEMA.varselSaerskilt}
        bind:svaret={v.omSaerskiltVarsel}
        valgfri={valgfri(lagene, 'saerskilt_varslet_i_tide', p.id)}
        innsigelsene={tidligere('34.1.3', p)}
        varslene={varselvalgene(p, '34.1.3')}
        bind:mot={v.motSaerskilteVarsler}
        lett
        feil={feil(id)}
        overskrift={overskriften(p)}
        beskrevetAv={[
          rader.length ? `${id}-datoer` : undefined,
          forutsatt.length ? `${id}-forutsetninger` : undefined,
        ]
          .filter(Boolean)
          .join(' ') || undefined}
      >
        {#snippet foran()}
          {#if rader.length}
            <div class="felt" id={`${id}-datoer`}>
              <p class="datotittel">{SKJEMA.datoeneSaerskilt(flereVarsler)}</p>
              <Datorader {rader} />
            </div>
          {/if}
          <Gjelderhvis
            tekst={SKJEMA.gjelderHvis}
            id={`${id}-forutsetninger`}
            liste={forutsatt}
            punkt={forutsetning}
          />
        {/snippet}
        {#if innsigelsenI(v.omSaerskiltVarsel)}
          {#if harBeloep(v, p)}
            <Linjefelt
              id={`${uid}-begrenset-${p.betegnelse}`}
              etikett={SKJEMA.begrensetEtikett}
              hjelp={SKJEMA.begrensetHjelp}
              enhet="kr"
              bredde="tall"
              inputmode="decimal"
              bind:verdi={v.begrenset}
              feil={feil(`${uid}-begrenset-${p.betegnelse}`)}
            />
          {:else}
            <p class="dempet">{SKJEMA.paaloepteUtgifter}</p>
          {/if}
          {@render begrunnelse(innsigelsesnoekkel(p.betegnelse, '34.1.3'))}
        {/if}
      </Varselspoersmaal>
    {/snippet}

    <!-- Oppgjørsformen (KA-U57 (d), OV-U106, OV-U115 punkt 1 og 5), og kravet om tilbud (KA-U69, KA-U71). -->
    {#snippet formvalget(p: Kravpost, v: Postvalg)}
      {@const id = `${uid}-form-${p.betegnelse}`}
      {@const forutsatt = forutsetningene(p, 'oppgjoersform')}
      <Gjelderhvis
        tekst={SKJEMA.gjelderHvis}
        id={`${id}-forutsetninger`}
        liste={forutsatt}
        punkt={forutsetning}
      />
      <Knapperad
        navn={id}
        spoersmaal={SKJEMA.formSpoersmaalKort}
        beskrevetAv={forutsatt.length ? `${id}-forutsetninger` : undefined}
        valg={formene(p)}
        bind:verdi={v.form}
        feil={feil(id)}
      >
        <!-- Kravet om spesifisert tilbud står rett under raden, uten egen overskrift, og skjermleseren
           får vite hvilken post det gjelder (#3016 punkt 5). -->
        {#if kanKreveTilbud(v, p)}
          <label class="avkrysning">
            <input
              type="checkbox"
              id={`${uid}-tilbud-${p.betegnelse}`}
              bind:checked={v.kreverTilbud}
            />
            <!-- prettier-ignore -->
            <span>{SKJEMA.krevTilbud}&#32;<span class="visually-hidden">{SKJEMA.tilbudFor(navnet(p) ?? SKJEMA.kravposten)}</span></span>
            <span class="hjemmel">{hjemmelsmerke('34.2.1')}</span>
          </label>
        {/if}
      </Knapperad>
    {/snippet}

    <!-- Innsigelsen etter punkt 34.3.3 eller 34.4, og justeringen hvis enhetspriser likevel gjelder (VS-U160). -->
    {#snippet varseletVedFormen(p: Kravpost, v: Postvalg, hjemmel: '34.3.3' | '34.4')}
      {@const id = `${uid}-varsel-${p.betegnelse}`}
      {@const forutsatt = forutsetningene(p, 'rettidighet', hjemmel)}
      {@const varslene = varselvalgene(p, hjemmel)}
      <Varselspoersmaal
        kompakt
        navn={id}
        {hjemmel}
        spoersmaal={SKJEMA.innsigelsenMot(hjemmel, varslene.length > 1)}
        tittel={hjemmel === '34.4' ? SKJEMA.varselRegning : SKJEMA.varselJustering}
        bind:svaret={v.omVarselet}
        valgfri={valgfri(lagene, 'varslet_i_tide', p.id)}
        innsigelsene={tidligere(hjemmel, p)}
        {varslene}
        bind:mot={v.motVarslene}
        sagtFoer={sagtFoer(p)}
        lett
        feil={feil(id)}
        overskrift={overskriften(p)}
        beskrevetAv={forutsatt.length ? `${id}-forutsetninger` : undefined}
      >
        {#snippet foran()}
          <Gjelderhvis
            tekst={SKJEMA.gjelderHvis}
            id={`${id}-forutsetninger`}
            liste={forutsatt}
            punkt={forutsetning}
          />
        {/snippet}
        {#if hjemmel === '34.3.3' && innsigelsenI(v.omVarselet)}
          <p class="dempet">{SKJEMA.beskrivJusteringen}</p>
        {/if}
      </Varselspoersmaal>
      {#if kanSiOmJusteringen(v, p)}
        <Knapperad
          navn={`${uid}-justering-${p.betegnelse}`}
          spoersmaal={SKJEMA.hvisJustertSpoersmaal}
          valgfri={valgfri(lagene, 'hvis_kravets_form', p.id)}
          valg={[
            { verdi: true, tekst: SKJEMA.ja },
            { verdi: false, tekst: SKJEMA.nei },
          ]}
          bind:verdi={v.godtarJustering}
          feil={feil(`${uid}-justering-${p.betegnelse}`)}
        />
      {/if}
    {/snippet}

    {#snippet beloepsvalgene(p: Kravpost, v: Postvalg)}
      {@const forutsatt = forutsetningene(p, 'beloep')}
      {@const formen = forutsetningene(p, 'oppgjoersform')}
      <!-- Har beløpet samme vilkår som oppgjørsformen, står de én gang, og beløpet viser til dem (#3016). -->
      {@const somFormen = JSON.stringify(forutsatt) === JSON.stringify(formen)}
      {#if !somFormen}
        <Gjelderhvis
          tekst={SKJEMA.gjelderHvis}
          id={`${uid}-beloep-${p.betegnelse}-forutsetninger`}
          liste={forutsatt}
          punkt={forutsetning}
        />
      {/if}
      <Knapperad
        navn={`${uid}-beloep-${p.betegnelse}`}
        spoersmaal={SKJEMA.beloepSpoersmaal}
        beskrevetAv={forutsatt.length
          ? `${uid}-${somFormen ? 'form' : 'beloep'}-${p.betegnelse}-forutsetninger`
          : undefined}
        valg={[
          { verdi: 'hele', tekst: SKJEMA.heleKnapp },
          { verdi: 'deler', tekst: SKJEMA.delerKnapp },
          { verdi: 'ingenting', tekst: SKJEMA.ingenting },
        ]}
        bind:verdi={v.beloep}
        feil={feil(`${uid}-beloep-${p.betegnelse}`)}
      />
      {#if v.beloep === 'deler'}
        <Linjefelt
          id={`${uid}-delbeloep-${p.betegnelse}`}
          etikett={SKJEMA.belopEtikett}
          hjelp={SKJEMA.belopHjelp(krevdI(p))}
          enhet="kr"
          bredde="tall"
          inputmode="decimal"
          bind:verdi={v.delbeloep}
          feil={feil(`${uid}-delbeloep-${p.betegnelse}`)}
        />
      {/if}
    {/snippet}

    {#snippet varseletIKravet()}
      <Varselspoersmaal
        kompakt
        navn={`${uid}-itide`}
        hjemmel="34.1.2"
        spoersmaal={FORHOLDSSVAR.varselSpoersmaal(false)}
        bind:svaret={valg.omVarselet}
        valgfri={!varseletVentes}
        aapen
        innsigelsene={tidligere('34.1.2')}
        feil={feil(`${uid}-itide`)}
        overskrift={`${uid}-sp-varsel`}
        beskrevetAv={grunnene.length ? `${uid}-itide-forutsetninger` : undefined}
      >
        {#snippet foran()}
          <Varseldatoer {u} spor="vederlag" krav={krav.id} />
          <Gjelderhvis
            tekst={SKJEMA.gjelderHvis}
            id={`${uid}-itide-forutsetninger`}
            liste={grunnene}
            punkt={forutsetning}
          />
        {/snippet}
        {@render begrunnelse('34.1.2')}
      </Varselspoersmaal>
    {/snippet}
    {#if varseletVentes || varseletStaar}
      {@const h = medHenvisningen(temanavn(svartemaene, '34.1.2'))}
      <Spoersmaal
        id={`${uid}-sp-varsel`}
        aktiv={foerstePunkt === '34.1.2'}
        tittel={h.tittel}
        hjemmel={h.hjemmel}
      >
        {@render varseletIKravet()}
      </Spoersmaal>
    {:else}
      <Knapp variant="lenke" iFlukt onclick={leggTilInnsigelsen}
        >{SKJEMA.leggTilInnsigelse('34.1.2')}</Knapp
      >
    {/if}

    <!-- Punktet for kravposten i brevet (LV-U78). -->
    {#snippet postvalgene(p: Kravpost)}
      {@const v = valg.poster[p.betegnelse]}
      {@const hjemmel = hjemmelenVedFormen(p)}
      <Endretkrav endringene={endret} post={p.betegnelse} />
      {#if v}
        {#if innsigelsen}{@render hvisForSentfeltet(p, v)}{/if}
        {@render saerskiltinnsigelsen(p, v)}
        {#if p.oppgjoersform}{@render formvalget(p, v)}{/if}
        {#if hjemmel}{@render varseletVedFormen(p, v, hjemmel)}{/if}
        {#if stilt(lagene, 'vurdering', p.id)}{@render beloepsvalgene(p, v)}{/if}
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
          {#if medForm.length}
            <Knapp variant="lenke" iFlukt onclick={godkjennAlleFormer}
              >{godkjennAlleFormerTekst}</Knapp
            >
          {/if}
          {#if poster.some((p) => !etterRegel(p))}
            <Knapp variant="lenke" iFlukt onclick={godkjennAlle}
              >{harRegel ? SKJEMA.godkjennAlleFaste : SKJEMA.godkjennAlle}</Knapp
            >
          {/if}
        </div>
        <Postliste
          bind:this={postliste}
          bind:valgt={valgtPost}
          {poster}
          prefiks={uid}
          kolonne={SVARSKJEMA.postKolonne}
          navn={(p) => p.betegnelse}
          beskrivelse={(p) => p.beskrivelse}
          krever={kravetUtoverKnappen}
          kravet={kravetIKortform}
          {leselinje}
          foersteFelt={foersteFeltet}
          valgene={postvalgene}
        />
      </Spoersmaal>
    {:else if poster[0]}
      {@const p = poster[0]}
      {@const h = medHenvisningen(temanavn(svartemaene, p.betegnelse))}
      {@const utover = kravetUtoverKnappen(p)}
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
  {/snippet}
</Svarskjema>

<style>
  .unntak {
    display: flex;
    align-items: baseline;
    gap: var(--spacing-2);
    flex-wrap: wrap;
  }

  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  .felt {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
  }
  .datotittel {
    font-weight: 600;
    color: var(--ink);
  }
  .avkrysning {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-1) var(--spacing-3);
    min-height: 44px;
    cursor: pointer;
  }
  /* Teksten brytes ved siden av ruta, ikke under den. */
  .avkrysning > span {
    max-width: calc(100% - var(--spacing-8));
  }
  .avkrysning .hjemmel {
    font-size: 14px;
    color: var(--ink-3);
  }
  .snarveier {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-2) var(--spacing-5);
  }
</style>
