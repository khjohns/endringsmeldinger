<!--
  TEs krav om vederlagsjustering (BF-14, prototype v4, økt 3 i #1663). Skjemaet har kravpostene,
  den særskilte vederlagsjusteringen, «Varslene» som følger av postene, og forbeholdet. Panelet
  til høyre har punktene og summene, uten brevets numre (U-15, U-16), og tidslinja står under
  (U-17). Det første kravet i sporet sier det under brevtittelen (U-3 i BF-51).

  Kravpostene står som leselinjer, og én er åpen om gangen (`system.md`, «Én leselinje til du
  åpner»). Et nytt krav begynner med én åpen post, og en ny versjon har alle postene som ikke er
  trukket (KA-U56, D-4). Kjernen gir betegnelsen på en ny post (KA-U53), sier om kravet er
  varselet for en post (VS-U49) og lager brevet. «Se brevet før sending» er alltid aktiv, og det
  som mangler, står ved feltet og øverst (MM-U32).
-->
<script lang="ts">
  import { KRAVTITTEL } from '#kjerne/frosset/brevtittel.ts';
  import { Plus } from 'lucide-svelte';
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { kroner } from '#kjerne/frosset/tekst.ts';
  import {
    harProduktivitetspost,
    kravposterI,
    produktivitetspostI,
  } from '#kjerne/spor/vederlag/format.ts';
  import type { Kravpost } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import {
    nesteKravErDetFoerste,
    sakenNaa,
    varselEtter3412KrevesIkke,
    varsleneISporet,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import {
    arbeidetI,
    kravetErDetFoersteVarselet,
    varseletFoerKravet,
    varslenePerKravpost,
    varsleneISaken,
    varsleneKravetKanViseTil,
    varslerUtenKravpost,
    type Kravpostvarsel,
    type Varselet,
  } from '#lib/kjernesak/vederlagskrav.ts';
  import Datorader from './Datorader.svelte';
  import { kravetOgSvaret } from './vederlagsoversikt';
  import Brevskjema from './Brevskjema.svelte';
  import { kanVarsle, type Vederlagsvarselhjemmel } from './vederlagsvarsel';
  import Knapp from './Knapp.svelte';
  import Datofelt from './Datofelt.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import Kravsummer from './Kravsummer.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Korrespondansen from './Korrespondansen.svelte';
  import Sammekorrespondanse from './Sammekorrespondanse.svelte';
  import { feltfeil, fokuser, type Mangel } from './mangler';
  import type { Snippet } from 'svelte';
  import { sendeflyt } from './sendeflyt.svelte';
  import { punktetISyne } from './punktetisyne.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Oppgjoersfelt from './Oppgjoersfelt.svelte';
  import Tidslinje from './Tidslinje.svelte';
  import Valg from './Valg.svelte';
  import { beloepet } from './kommandoer';
  import { vedleggsgrense, vedleggskart } from './nysak';
  import {
    korrespondansenoekkel,
    lagtTil as kommandoenLagtTil,
    type Korrespondansevalg,
  } from './korrespondansen';
  import Fold from './Fold.svelte';
  import Forbehold from './Forbehold.svelte';
  import Lagttilmerknader from './Lagttilmerknader.svelte';
  import { eldreKrav, utgangspunktet } from '#lib/kjernesak/eldrekrav.ts';
  import {
    brevene,
    datoerISporet,
    forholdetISaken,
    klarOverForholdet,
    kunnskapsdatoTilbudt,
    rettetDato,
    sisteKunnskapsdatoen,
    type Brevet,
    type Brevref,
  } from './lesing';
  import {
    HODET,
    dagensDato,
    dato,
    kalenderdager,
    KRAVSKJEMA,
    KUNNSKAPSDATO,
    LEGG_TIL,
    OPPGITT,
    RETTING,
  } from './tekster';
  import {
    PNS_GRENSE,
    fordelingenPaaPns,
    byttVarselvalget,
    dokumentetPaaRaden,
    fjernVarselvalget,
    flyttDokumentet,
    fraKravpost,
    gjeldendeVarselvalg,
    kravetsVarselvalg,
    kravposteneISporet,
    manglerIKravet,
    manglerIVarslene,
    nyKravpost,
    postene,
    startvalg,
    summene,
    trukneKravposter,
    vederlagskravet,
    vedleggIKravet,
    SAERSKILT,
    fraOppgjoer,
    tomtOppgjoer,
    tomtVarselvalg,
    varselvalgetGittFoer,
    varsleneFoerKravet,
    KRAVETS_VARSLER,
    type Kravetsvarsel,
    type Kravpostvalg,
    type Kravvalg,
    type Oppgjoersvalg,
    type Varselvalg,
  } from './vederlagskrav';

  let {
    kjernesak,
    u,
    valg = $bindable(null),
    onbrevkontroll,
    onforkast,
    lagtTil = null,
    onavbrudd,
    onendre = () => {},
    onlagttil = () => {},
    onkunnskapsdato,
    onvarsle,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Valgene står når TE går til brevkontrollen og tilbake. `null` fyller skjemaet fra saken. */
    valg?: Kravvalg | null;
    onbrevkontroll: (k: TilBrevkontrollen & { vedlegg: ReturnType<typeof vedleggIKravet> }) => void;
    onforkast: () => void;
    /**
     * Korrespondansen kravet legges til fra (OV-U80, OV-U98), eller `null` for et krav sendt fra
     * løsningen. Kravet har da ikke noe forbehold (OV-U80).
     */
    lagtTil?: Korrespondansevalg | null;
    /** U-9 i BF-49: korrespondansen lagt til som dokumentasjon uten skjemaet, og det som hindret. */
    onavbrudd?: () => Promise<string | null>;
    /** Tilbake til korrespondansen. */
    onendre?: () => void;
    /** Kravet er lagt til. */
    onlagttil?: () => void;
    /** TE oppgir eller endrer datoen etter § 34.1.3 i et eget brev, og utkastet står (U-10 i BF-48). */
    onkunnskapsdato?: (varselet: string) => void;
    /**
     * Registreringen av varselet etter `hjemmel`, fra raden for varselet i «Varslene» i det første
     * kravet (U-3 i BF-51).
     */
    onvarsle?: (registrer: boolean, hjemmel?: Vederlagsvarselhjemmel) => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  // OV-U118: et krav lagt til, sendt før det siste i sporet, tar utgangspunkt i kravversjonen før det.
  const eldre = $derived(eldreKrav(u, 'vederlag', lagtTil?.dato));
  // Et eget utkast for det, så TEs utkast til neste krav står (`eldrekrav.ts`).
  const eldreValg = $state(untrack(() => (eldre ? startvalg(u, eldre) : null)));
  // svelte-ignore state_referenced_locally
  if (!eldreValg && valg === null) valg = startvalg(u);
  const v = $derived(eldreValg ?? valg!);

  // Varselet kan bare legges til når det ikke kan sendes (VS-U16).
  const { kanRegistrere: kanRegistrereVarsel } = $derived(kanVarsle(kjernesak.handlinger));
  // U-3 i BF-51: det første kravet i sporet sier det i linjene under brevtittelen.
  const foerste = $derived(!lagtTil && nesteKravErDetFoerste(u, 'vederlag'));

  const forrige = $derived(utgangspunktet(u, 'vederlag', eldre));
  const forrigePoster = $derived(
    new Map((forrige ? kravposterI(forrige) : []).map((p) => [p.id, p]))
  );
  const alleBrev = $derived(brevene(u));
  const brevMed = (dokument: string | null | undefined): Brevet | null =>
    dokument ? (alleBrev.find((b) => b.id === dokument) ?? null) : null;
  const kravbrevet = $derived(brevMed(forrige?.dokument));
  const svarbrevet = $derived(eldre ? null : brevMed(u.spor.vederlag.gjeldendeSvar?.dokument));
  const paaberopelsen = $derived(brevMed(u.spor.forhold.gjeldendeKrav?.dokument));
  const forholdet = $derived(forholdetISaken(u));
  const sporbrev = $derived(alleBrev.filter((b) => b.spor.includes('vederlag')));

  const med = $derived(postene(v));
  const varslene = $derived(
    varslenePerKravpost(
      u,
      eldre?.tidligere ?? u.spor.vederlag.krav,
      med.map((p) => ({
        id: p.id ?? undefined,
        oppgjoersform: p.form ?? 'tilbud',
        justert: p.justert ?? undefined,
      })),
      lagtTil?.dato ?? null
    )
  );
  const varselPerPost = $derived(new Map(med.map((p, i) => [p.noekkel, varslene[i] ?? null])));
  const varselFor = (p: Kravpostvalg): Varselet | null => varselPerPost.get(p.noekkel) ?? null;
  // VS-U86 punkt 12: datoen etter § 34.1.3 står i kravet når kravet gir det særskilte varselet.
  const saerskiltvarselet = $derived(varseletFoerKravet(u, '34.1.3'));
  // #2425: et krav lagt til, sendt før det registrerte varselet, gir varselet og kan ha datoen.
  const girSaerskilt = $derived(kravetErDetFoersteVarselet(u, lagtTil?.dato ?? null));
  // U-10 og D-7 i BF-48: datoen fra et annet brev står fast, med veien til det egne brevet. Kjernen
  // avviser datoen i kravet når den er oppgitt (`kunnskapsdatoISperren`).
  const sisteKunnskapsdato = $derived(sisteKunnskapsdatoen(u));
  const kanOppgiDatoen = $derived(girSaerskilt && !sisteKunnskapsdato);
  const saerskiltI = $derived(girSaerskilt ? null : saerskiltvarselet);
  const iDag = dagensDato();
  // #2699: et krav lagt til fra korrespondanse er sendt den dagen dokumentet ble sendt.
  const sendesDato = $derived(lagtTil?.dato || iDag);
  const gisNaa = $derived(lagtTil ? KRAVSKJEMA.gittIDokumentetLagtTil : KRAVSKJEMA.gisIBrevet);
  // #3224: alle varslene i kravet kan være gitt før. Bare i demoruta til kjernen tar imot dem.
  const varsleneIKravet = $derived(kjernesak.varsleneIKravet && !lagtTil);
  /** Varslene etter punkt 34.1.2 og 34.1.3 kravet ellers gir, og som TE kan si er gitt før. */
  const kanVaereGittFoer = $derived(
    varsleneIKravet
      ? KRAVETS_VARSLER.filter((h) =>
          h === '34.1.2' ? vederlagsvarselet === null : !!v.saerskilt && girSaerskilt
        )
      : []
  );
  const foerKravet = $derived(varsleneFoerKravet(v, kanVaereGittFoer));
  const saerskiltFoerKravet = $derived(
    kanVaereGittFoer.includes('34.1.3') && kravetsVarselvalg(v, '34.1.3').art === 'dokument'
  );
  const kravkommandoen = $derived(
    vederlagskravet(v, varslene, kanOppgiDatoen && !saerskiltFoerKravet)
  );
  const kommando = $derived(
    foerKravet.length ? { ...kravkommandoen, varsler: foerKravet } : kravkommandoen
  );
  const vedlegg = $derived(
    new Map([
      ...vedleggIKravet(v, varslene),
      ...vedleggskart(kanVaereGittFoer.flatMap((h) => kravetsVarselvalg(v, h).vedlegg)),
    ])
  );
  const varselkolonner = $derived(
    lagtTil ? KRAVSKJEMA.varselkolonnerLagtTil : KRAVSKJEMA.varselkolonner
  );
  const kommandoLagtTil = $derived(lagtTil ? kommandoenLagtTil(kommando, lagtTil) : null);
  const vedleggLagtTil = $derived(new Map([...vedlegg, ...vedleggskart(lagtTil?.vedlegg ?? [])]));

  // Betegnelsen kjernen gir en ny post (KA-U53), lest av et utkast med de samme postene. Den
  // følger bare postenes id, rekkefølgen og trekket, så utkastet lages ikke ved hvert tastetrykk.
  // Et krav sendt før det siste blir ikke gjeldende og leses blant kravene utenfor rekken (OV-U118).
  const postrekka = $derived(
    JSON.stringify([
      med.map((p) => p.id),
      v.poster.filter((p) => p.trukket).map((p) => p.id),
      eldre ? lagtTil : null,
      v.saerskilt ? 'med' : v.trekkerSaerskilt ? 'trekker' : null,
    ])
  );
  const betegnelsene = $derived.by(() => {
    const [ider, trekker, eldreKravet, saerskilt] = JSON.parse(postrekka) as [
      (string | null)[],
      string[],
      Korrespondansevalg | null,
      'med' | 'trekker' | null,
    ];
    const skisse = {
      type: 'krav' as const,
      spor: 'vederlag',
      innhold: {
        ...(trekker.length ? { trekker } : {}),
        kravposter: ider.map((id) => ({
          ...(id ? { id } : {}),
          beskrivelse: 'x',
          oppgjoersform: 'tilbud',
          beloep: 1,
        })),
        // Med den særskilte eller trekket av den, som kravet; ellers avviser kjernen en ny versjon (#2698).
        ...(saerskilt === 'med'
          ? { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 1 } } }
          : saerskilt === 'trekker'
            ? { trekker_saerskilt: ['produktivitet'] }
            : {}),
      },
    };
    const etter = !ider.length
      ? null
      : eldreKravet
        ? kjernesak.forhaandsvist(
            kommandoenLagtTil(skisse, eldreKravet),
            vedleggskart(eldreKravet.vedlegg)
          )
        : kjernesak.forhaandsvist(skisse);
    const foer = new Set(u.spor.vederlag.kravUtenforRekken.map((k) => k.id));
    const nye = eldreKravet
      ? etter?.spor.vederlag.kravUtenforRekken.find((k) => !foer.has(k.id))
      : etter?.spor.vederlag.gjeldendeKrav;
    const lest = nye ? kravposterI(nye) : [];
    return new Map(med.map((p, i) => [p.noekkel, lest[i]?.betegnelse ?? null]));
  });
  const navnet = (p: Kravpostvalg) =>
    p.betegnelse ?? betegnelsene.get(p.noekkel) ?? KRAVSKJEMA.nyBetegnelse;

  // Én kravpost er åpen om gangen; en ny, tom post står åpen.
  let aapen = $state<string | null>(
    untrack(() => v.poster.find((p) => p.id === null && !p.beskrivelse)?.noekkel ?? null)
  );
  let aapentVarsel = $state<string | null>(null);

  async function aapne(p: Kravpostvalg, felt = 'beskrivelse') {
    aapen = p.noekkel;
    await fokuser(() => document.getElementById(id(`${felt}-${p.noekkel}`)));
  }
  async function lukk(p: Kravpostvalg) {
    aapen = null;
    await fokuser(() => document.getElementById(id(`endre-${p.noekkel}`)));
  }
  async function leggTil() {
    const p = nyKravpost(v);
    v.poster.push(p);
    await aapne(p);
  }
  async function taMedIgjen(q: Kravpost) {
    const p = fraKravpost(q);
    v.poster.push(p);
    await aapne(p);
  }
  async function fjernNy(p: Kravpostvalg) {
    if (varsleneIKravet) fjernVarselvalget(v, p.noekkel);
    v.poster = v.poster.filter((q) => q !== p);
    aapen = null;
    await fokuser(() => document.getElementById(id('legg-til')));
  }
  async function trekk(p: Kravpostvalg) {
    p.trukket = true;
    aapen = null;
    await fokuser(() => document.getElementById(id(`endre-${p.noekkel}`)));
  }
  // Den særskilte vederlagsjusteringen har en leselinje som kravpostene, og står åpen når den er ny (#1827).
  let saerskiltAapen = $state(untrack(() => v.saerskilt !== null && v.saerskilt.form === null));
  async function aapneSaerskilt(felt = id('saerskilt-form')) {
    saerskiltAapen = true;
    await fokuser(() => document.getElementById(felt));
  }
  async function lukkSaerskilt() {
    saerskiltAapen = false;
    await fokuser(() => document.getElementById(id('endre-saerskilt')));
  }
  async function leggTilSaerskilt() {
    v.saerskilt = tomtOppgjoer();
    await aapneSaerskilt();
  }
  // KA-U83: posten fra forrige versjon trekkes, og trekket kan angres med beløpet den hadde.
  async function trekkSaerskilt() {
    v.saerskilt = null;
    v.trekkerSaerskilt = true;
    saerskiltAapen = false;
    await fokuser(() => document.getElementById(id('angre-saerskilt')));
  }
  async function angreSaerskilt() {
    v.trekkerSaerskilt = false;
    v.saerskilt = startvalg(u, eldre).saerskilt;
    await fokuser(() => document.getElementById(id('endre-saerskilt')));
  }
  async function fjernSaerskilt() {
    if (varsleneIKravet) fjernVarselvalget(v, '34.1.3');
    v.saerskilt = null;
    saerskiltAapen = false;
    await fokuser(() => document.getElementById(id('legg-til-saerskilt')));
  }
  // Et krav sendt før det siste oppgir samme kravpost i posten selv (OV-U119, `sammeKravpost`).
  const trukne = $derived(
    eldre ? [] : trukneKravposter(u).filter((q) => !v.poster.some((p) => p.id === q.id))
  );
  /** Kravpostene i sporet posten kan være den samme som: ikke en annen post i skjemaet har valgt. */
  const iSporet = $derived(eldre ? kravposteneISporet(eldre) : []);
  const sammeSom = (p: Kravpostvalg) =>
    iSporet.filter((q) => !v.poster.some((x) => x !== p && x.id === q.id));

  // Det som mangler vises først når TE har prøvd å se brevet (MM-U32).
  const mangler = $derived([
    ...manglerIKravet(
      v,
      varslene,
      uid,
      navnet,
      kanOppgiDatoen
        ? (saerskiltFoerKravet && kravetsVarselvalg(v, '34.1.3').dato) || sendesDato
        : null,
      saerskiltFoerKravet && !!kravetsVarselvalg(v, '34.1.3').dato
    ),
    ...manglerIVarslene(v, kanVaereGittFoer, uid),
  ]);
  const iVarselseksjonen = (m: Mangel) =>
    /-(varsel|type|dato|dokument)-/.test(m.felt) || m.felt === id('klar-over');
  const iSaerskilt = (m: Mangel) => m.post === SAERSKILT;
  /** En lukket post med noe som mangler, har «Fyll ut» i stedet for «Endre» (#3143). */
  const fylt = (post: string) => !mangler.some((m) => m.post === post && !iVarselseksjonen(m));
  const ventendePunkt = $derived.by(() => {
    if (mangler.some((m) => !iSaerskilt(m) && !iVarselseksjonen(m))) return id('postene');
    if (mangler.some(iSaerskilt)) return id('saerskilt-seksjon');
    return mangler.length ? id('varslene') : null;
  });
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  /** Varslene TE har prøvd å lukke med «Ferdig» mens noe manglet. */
  const proevdLukket = new SvelteSet<string>();
  const manglerPaaRaden = (rad: string) =>
    mangler.filter(
      (m) =>
        iVarselseksjonen(m) &&
        (m.felt.endsWith(`-${rad}`) || (rad === '34.1.3' && m.felt === id('klar-over')))
    );
  const feil = (felt: string): string | null => {
    const m = mangler.find((x) => x.felt === id(felt));
    const proevd = m && [...proevdLukket].some((rad) => manglerPaaRaden(rad).includes(m));
    return proevd ? feltfeil(m) : flyt.feil(m);
  };
  let oppsummering = $state<HTMLElement | null>(null);

  async function gaaTil(m: Mangel, e: Event) {
    if (iVarselseksjonen(m)) aapneVarslene();
    if (iSaerskilt(m)) {
      e.preventDefault();
      await aapneSaerskilt(m.felt);
      return;
    }
    const rad = varsleneIKravet && gittFoerRadene.find((x) => manglerPaaRaden(x).includes(m));
    if (rad) {
      e.preventDefault();
      aapneRaden(rad);
      await fokuser(() => document.getElementById(m.felt));
      return;
    }
    if (m.post === null) return;
    const p = v.poster.find((q) => q.noekkel === m.post)!;
    const iVarselet = iVarselseksjonen(m);
    e.preventDefault();
    if (iVarselet) aapentVarsel = p.noekkel;
    else aapen = p.noekkel;
    await fokuser(() => document.getElementById(m.felt));
  }

  // Leselinja: hva posten krever, og hva som er endret fra forrige krav.
  const beloepTekst = (t: string) => {
    const b = beloepet(t);
    return b === undefined ? null : kroner(b);
  };
  type Postvalg = Oppgjoersvalg & Partial<Pick<Kravpostvalg, 'justert' | 'trukket'>>;
  const formlinje = (p: Oppgjoersvalg) => (p.form === null ? '–' : KRAVSKJEMA.formnavn[p.form]);
  function formdetalj(p: Postvalg): string | null {
    if (p.form === 'enhetspriser') {
      const a = beloepTekst(p.anslag);
      return (
        [p.justert ? KRAVSKJEMA.justerte : null, a ? KRAVSKJEMA.anslaatt(a) : null]
          .filter(Boolean)
          .join(' · ') || null
      );
    }
    if (p.form === 'regningsarbeid') {
      const o = beloepTekst(p.overslag);
      return o ? KRAVSKJEMA.overslaget(o) : null;
    }
    return null;
  }
  const utenBeloep = (p: Postvalg) => !p.trukket && p.form !== null && p.form !== 'tilbud';
  function beloeplinje(p: Postvalg): string {
    if (p.trukket) return KRAVSKJEMA.trekkes;
    if (p.form === 'tilbud') return beloepTekst(p.beloep) ?? '–';
    return p.form === null ? '–' : KRAVSKJEMA.utenBeloep;
  }
  // Panelet viser beløpet eller oppgjørsformen (U-15).
  const fyltUt = (p: Postvalg) =>
    p.form !== null && (p.form !== 'tilbud' || beloepTekst(p.beloep) !== null);
  function panelverdi(p: Postvalg) {
    if (p.trukket || !p.form || p.form === 'tilbud') return beloeplinje(p);
    const detalj = formdetalj(p);
    return detalj ? `${KRAVSKJEMA.formnavn[p.form]} · ${detalj}` : KRAVSKJEMA.formnavn[p.form];
  }
  // Det endringslinja sammenligner: beløpet ved fast sum, ellers oppgjørsformen med detaljen.
  const kravetIPosten = (q: Postvalg) =>
    q.form === 'tilbud'
      ? (beloepTekst(q.beloep) ?? '–')
      : [q.form ? KRAVSKJEMA.formnavn[q.form] : '–', formdetalj(q)].filter(Boolean).join(', ');
  function endringen(p: Kravpostvalg): string | null {
    if (!kravbrevet) return null;
    if (!p.id || !forrigePoster.has(p.id)) return p.id ? null : KRAVSKJEMA.ny;
    const foer = fraKravpost(forrigePoster.get(p.id)!);
    return endretFra(kravbrevet, kravetIPosten(foer), kravetIPosten(p));
  }
  const endretFra = (brev: Brevref, foer: string, naa: string) =>
    foer === naa ? null : KRAVSKJEMA.endretFra(brev, foer, naa);
  const saerskiltFoer = $derived.by(() => {
    const post = forrige ? produktivitetspostI(forrige) : undefined;
    return post ? fraOppgjoer(post) : null;
  });

  const saerskiltEndret = $derived.by(() => {
    if (!kravbrevet || !v.saerskilt) return null;
    if (saerskiltFoer === null) return KRAVSKJEMA.ny;
    return endretFra(kravbrevet, kravetIPosten(saerskiltFoer), kravetIPosten(v.saerskilt));
  });

  // Varslene: § 34.1.2 for hele kravet, § 34.1.3 med den særskilte posten, én rad per kravpost
  // som trenger et varsel, og varslene i saken som ingen kravpost viser til (prototype v4, U-12).
  /** `iKravet`: dokumentet er `null` fordi kravet gir varselet. */
  const varselI = (dokument: string | null, iKravet = false) => {
    const b = brevMed(dokument);
    if (!b) return iKravet ? gisNaa : KRAVSKJEMA.gisIBrevet;
    return b.art === 'krav' ? KRAVSKJEMA.gittMedKravet(b) : KRAVSKJEMA.gittI(b);
  };
  const klarOver = $derived(klarOverForholdet(u));
  const vederlagsvarselet = $derived(varseletFoerKravet(u, '34.1.2'));
  const kunnskapsdatoVarselet = $derived(kunnskapsdatoTilbudt(kjernesak.tilbudte));
  // Et varsel TE velger for en post i skjemaet, står ved posten og ikke som et varsel uten post.
  const utenKravpost = $derived(
    varslerUtenKravpost(u, lagtTil?.dato ?? null).filter(
      (x) =>
        !med.some((p) => {
          const vs = varselFor(p);
          if (vs?.art !== 'kravet') return false;
          const valgt = gjeldendeVarselvalg(v, p, vs);
          return valgt.art === 'saken' && valgt.varsel === x.id;
        })
    )
  );
  const iSaken = $derived(varsleneISaken(u));
  // VS-U114: et krav lagt til kan bare vise til et varsel sendt samme dag eller før.
  const kanViseTil = $derived(varsleneKravetKanViseTil(u, lagtTil?.dato ?? null));
  function postvarseltekst(p: Kravpostvalg, vs: Varselet): string {
    if (vs.art === 'gitt') return varselI(vs.dokument);
    if (vs.art === 'foer')
      return vs.varsel
        ? varselI(iSaken.find((x) => x.id === vs.varsel)?.dokument ?? null)
        : varselI(vs.krav);
    const valgt = gjeldendeVarselvalg(v, p, vs);
    if (valgt.art === 'saken' && valgt.varsel)
      return varselI(iSaken.find((x) => x.id === valgt.varsel)?.dokument ?? null);
    if (valgt.art === 'saken') return KRAVSKJEMA.ikkeValgt;
    if (varsleneIKravet && p.varsel.art !== 'kravet') return gittFoerTekst(valgt);
    if (p.varsel.art !== 'kravet' && valgt.art === 'dokument' && valgt.dato)
      return KRAVSKJEMA.gittIDokumentet(valgt.type, valgt.dato);
    return gisNaa;
  }
  const gittFoerTekst = (valgt: Varselvalg) =>
    valgt.art === 'dokument' && valgt.dato && valgt.type
      ? KRAVSKJEMA.gittIDokumentetKort(valgt.type, valgt.dato)
      : KRAVSKJEMA.gittFoerRad;
  /**
   * VS-U98: det tidligste dokumentet i skjemaet som også regnes som varsel etter punkt 34.1.2.
   * Skjemaet sier det fordi brevet, som kjernen lager, gjør det.
   */
  const regnesOgsaa = $derived.by(() => {
    if (!kanVaereGittFoer.includes('34.1.2') || varselEtter3412KrevesIkke(sakenNaa(u))) return null;
    const eget = kravetsVarselvalg(v, '34.1.2').dato;
    return (
      [
        ...(saerskiltFoerKravet
          ? [{ hva: KRAVSKJEMA.denSaerskilte, valgt: kravetsVarselvalg(v, '34.1.3') }]
          : []),
        ...med.flatMap((p) => {
          const vs = varselFor(p);
          const valgt = gjeldendeVarselvalg(v, p, vs);
          return vs?.art === 'kravet' && valgt.art === 'dokument'
            ? [{ hva: navnet(p), valgt }]
            : [];
        }),
      ]
        .filter(({ valgt }) => valgt.dato && valgt.type && (!eget || valgt.dato < eget))
        .sort((a, b) => a.valgt.dato.localeCompare(b.valgt.dato))[0] ?? null
    );
  });
  const vederlagsvarselGittFoer = $derived(
    kanVaereGittFoer.includes('34.1.2') && (v.varsler?.['34.1.2']?.art ?? 'kravet') !== 'kravet'
  );
  /** Datoen varselet etter punkt 34.1.2 er gitt: dokumentet i skjemaet, ellers dagen kravet sendes. */
  const vederlagsvarselDato = $derived(
    regnesOgsaa?.valgt.dato ??
      (vederlagsvarselGittFoer ? kravetsVarselvalg(v, '34.1.2').dato : sendesDato)
  );
  const postGittFoer = (p: Kravpostvalg) => !['kravet', 'ingen'].includes(p.varsel.art);
  const smaa = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  const medDokument = (p: Kravpostvalg) =>
    med.filter((q) => q !== p && q.varsel.art === 'dokument' && varselFor(q)?.art === 'kravet');
  const grense = vedleggsgrense((fil) => kjernesak.lastOppVedlegg(fil));

  const summer = $derived(summene(v));
  // Beløpene byggherren godkjente i svaret, per lag, for varselet i brevkontrollen (KA-U90, U-20).
  const godkjentBeloep = $derived(
    svarbrevet
      ? (kravetOgSvaret(u, alleBrev)?.lagene ?? [])
          .map((l) => l.beloep)
          .filter((b): b is number => b !== null && b > 0)
      : []
  );
  const pns = $derived(fordelingenPaaPns(v));
  const pnsOver = $derived(pns.filter((r) => r.faste + r.anslag > PNS_GRENSE).map((r) => r.pns));
  const tilbud = $derived([
    ...med.filter((p) => p.form === 'tilbud').map(navnet),
    ...(v.saerskilt?.form === 'tilbud' ? [KRAVSKJEMA.denSaerskilte] : []),
  ]);
  const trekkes = $derived([
    ...v.poster.filter((p) => p.trukket).map(navnet),
    ...(v.trekkerSaerskilt && !v.saerskilt ? [KRAVSKJEMA.denSaerskilte] : []),
  ]);
  const forklaringer = $derived({
    tilbud: tilbud.length ? KRAVSKJEMA.tilbudet(tilbud) : null,
    trekk: trekkes.length ? KRAVSKJEMA.trekkesListe(trekkes) : null,
  });
  const postvarsler = $derived(
    med.flatMap((p) => {
      const vs = varselFor(p);
      return vs ? [{ p, vs }] : [];
    })
  );
  // U-3 i BF-51: i det første kravet står varselet etter punkt 34.1.3 fra før som egen rad.
  const saerskiltFraFoer = $derived(!v.saerskilt && foerste && !!saerskiltvarselet);
  /** Varselet etter punkt 34.1.2 eller 34.1.3 er oppgitt som gitt før (#3224). */
  const gittFoer = (h: Kravetsvarsel) =>
    kanVaereGittFoer.includes(h) && (v.varsler?.[h]?.art ?? 'kravet') !== 'kravet';
  /** De andre varslene i skjemaet med et dokument, for «Samme dokument som for …». */
  const andreMedDokument = (rad: string) => [
    ...kanVaereGittFoer
      .filter((h) => h !== rad && v.varsler?.[h]?.art === 'dokument')
      .map((h) => ({
        som: h as string,
        navn: h === '34.1.2' ? KRAVSKJEMA.varseletOmVederlag : KRAVSKJEMA.denSaerskilte,
      })),
    ...med
      .filter(
        (q) => q.noekkel !== rad && q.varsel.art === 'dokument' && varselFor(q)?.art === 'kravet'
      )
      .map((q) => ({ som: q.noekkel, navn: navnet(q) })),
  ];
  /** Radene der TE har sagt at varselet er gitt før. */
  const gittFoerRadene = $derived<string[]>([
    ...kanVaereGittFoer.filter(gittFoer),
    ...postvarsler
      .filter(
        ({ p, vs }) =>
          varsleneIKravet && vs.art === 'kravet' && !vs.velges?.length && postGittFoer(p)
      )
      .map(({ p }) => p.noekkel),
  ]);
  // Raden står åpen til TE lukker den med «Ferdig». Et utkast åpnes med radene som ikke er ferdige.
  const aapneRader = new SvelteSet<string>(
    untrack(() => gittFoerRadene.filter((rad) => manglerPaaRaden(rad).length))
  );
  /** Åpner raden, og lukker de andre som er ferdige. */
  function aapneRaden(rad: string) {
    for (const x of [...aapneRader]) if (!manglerPaaRaden(x).length) aapneRader.delete(x);
    aapneRader.add(rad);
  }
  const tilRaden = (rad: string) =>
    fokuser(() => {
      const gruppe = `#${CSS.escape(id(`gittfoer-${rad}`))}`;
      return (
        document.querySelector<HTMLInputElement>(`${gruppe} input:checked`) ??
        document.querySelector<HTMLInputElement>(`${gruppe} input`)
      );
    });
  async function endreVarselet(rad: string) {
    aapneRaden(rad);
    await tilRaden(rad);
  }
  async function siGittFoer(rad: string) {
    byttVarselvalget(v, rad, varselvalgetGittFoer(v, rad));
    await endreVarselet(rad);
  }
  async function lukkVarselet(rad: string) {
    const foerste = manglerPaaRaden(rad)[0];
    if (foerste) {
      proevdLukket.add(rad);
      await fokuser(() => document.getElementById(foerste.felt));
      return;
    }
    proevdLukket.delete(rad);
    aapneRader.delete(rad);
    await fokuser(() => document.getElementById(id(`endre-varsel-${rad}`)));
  }
  async function giIBrevet(rad: string) {
    byttVarselvalget(v, rad, tomtVarselvalg());
    proevdLukket.delete(rad);
    aapneRader.delete(rad);
    await fokuser(() => document.getElementById(id(`erGittFoer-${rad}`)));
  }
  // En post som trekkes eller ikke lenger trenger varselet, har ikke dokumentet andre viser til.
  $effect(() => {
    if (!varsleneIKravet) return;
    const med = new Set(gittFoerRadene);
    const uten = [...KRAVETS_VARSLER, ...v.poster.map((p) => p.noekkel)].filter((x) => !med.has(x));
    untrack(() => uten.forEach((rad) => flyttDokumentet(v, rad)));
  });
  const settKravetsVarsel = (h: Kravetsvarsel) => (x: Varselvalg) =>
    (v.varsler = { ...v.varsler, [h]: x });
  const antallVarsler = $derived(
    1 + (v.saerskilt || saerskiltFraFoer ? 1 : 0) + postvarsler.length + utenKravpost.length
  );
  // U-3 i BF-51: i det første kravet står datoen hvert varsel ble sendt, oppgitt eller rettet.
  const sporvarslene = $derived(foerste ? varsleneISporet(u, 'vederlag') : []);
  const sendtLinje = (x: (typeof sporvarslene)[number] | undefined): string | null => {
    if (!x) return null;
    const rettet = rettetDato(u, x.id);
    if (rettet) return RETTING.iSvaret(rettet, 'varselet');
    return x.sendt ? KRAVSKJEMA.sendtDato(x.sendt, x.oppgitt) : null;
  };
  const sendtLinjeFor = (hjemmel: '34.1.2' | '34.1.3') =>
    sendtLinje(sporvarslene.find((x) => x.hjemmel === hjemmel));
  const iBrevet = $derived(
    (vederlagsvarselet === null && !vederlagsvarselGittFoer && !regnesOgsaa ? 1 : 0) +
      (v.saerskilt && girSaerskilt && !gittFoer('34.1.3') ? 1 : 0) +
      postvarsler.filter(
        ({ p, vs }) =>
          vs.art === 'kravet' && ['kravet', 'ingen'].includes(gjeldendeVarselvalg(v, p, vs).art)
      ).length
  );
  // Postene står før varslene, som følger av dem, og brevet har varslene først. Seksjonene og
  // panelet har derfor skjemaets titler og ikke brevets numre (U-15 i BF-14).
  const varselstatus = $derived(KRAVSKJEMA.antallVarsler(antallVarsler, iBrevet, !!lagtTil));
  const visVarsler = $derived(
    foerste ||
      !!v.saerskilt ||
      postvarsler.length > 0 ||
      iBrevet > 0 ||
      (flyt.forsoekt && mangler.some(iVarselseksjonen))
  );
  // Varslene er åpne når skjemaet har noe å vise der, til TE selv åpner eller lukker dem.
  let varsleneValgt = $state<boolean | null>(null);
  const varsleneAapne = $derived(varsleneValgt ?? visVarsler);
  const aapneVarslene = () => (varsleneValgt = true);
  let forbeholdAapent = $state(untrack(() => !!v.forbehold.trim()));
  function visPunkt(anker: string) {
    if (anker === id('varslene')) aapneVarslene();
    if (anker === id('forbehold')) forbeholdAapent = true;
  }
  // En post i panelet (#2944).
  async function visPost(noekkel: string, e: MouseEvent) {
    const p = v.poster.find((q) => q.noekkel === noekkel);
    if (!p) return;
    e.preventDefault();
    if (p.trukket) await fokuser(() => document.getElementById(id(`endre-${p.noekkel}`)));
    else await aapne(p);
  }
  const punkter = $derived([
    {
      id: id('postene'),
      tittel: KRAVSKJEMA.postene,
      status: KRAVSKJEMA.antallPoster(med.length),
      poster: v.poster.map((p) => ({
        noekkel: p.noekkel,
        anker: id(`post-${p.noekkel}`),
        betegnelse: navnet(p),
        beskrivelse: p.beskrivelse || KRAVSKJEMA.nyPost,
        verdi: panelverdi(p),
        trukket: p.trukket,
      })),
    },
    ...(v.saerskilt
      ? [
          {
            id: id('saerskilt-seksjon'),
            tittel: KRAVSKJEMA.saerskilt,
            status: fyltUt(v.saerskilt) ? panelverdi(v.saerskilt) : KRAVSKJEMA.postenIkkeFerdig,
          },
        ]
      : []),
    {
      id: id('varslene'),
      tittel: KRAVSKJEMA.varslene,
      status: varselstatus,
    },
    // OV-U80: et krav lagt til har ikke noe forbehold.
    ...(lagtTil
      ? []
      : [
          {
            id: id('forbehold'),
            tittel: KRAVSKJEMA.forbeholdPunkt,
            status: v.forbehold.trim() ? KRAVSKJEMA.skrevet : KRAVSKJEMA.ikkeSkrevet,
          },
        ]),
  ]);

  // U-15 i BF-14: punktet i panelet for avsnittet du står i.
  const aktivt = punktetISyne(() => punkter.map((p) => p.id));

  // Datoene TE fyller ut, i tidslinja (U-17).
  const utfylt = $derived([
    ...med.flatMap((p) => {
      const valgt = gjeldendeVarselvalg(v, p, varselFor(p));
      return varselFor(p)?.art === 'kravet' && valgt.art === 'dokument' && valgt.dato
        ? [
            {
              naar: valgt.dato,
              hva: KRAVSKJEMA.tidslinjeVarselet(navnet(p)),
              kilde: KRAVSKJEMA.oppgisIKravet,
            },
          ]
        : [];
    }),
    ...foerKravet.flatMap(({ hjemmel, dokument }) =>
      dokument.sendt
        ? [
            {
              naar: dokument.sendt,
              hva: KRAVSKJEMA.varselnavn[hjemmel],
              kilde: KRAVSKJEMA.oppgisIKravet,
            },
          ]
        : []
    ),
    // U-2 i BF-48: datoen i posten etter § 34.1.3, når kravet gir varselet.
    ...(kanOppgiDatoen && v.saerskilt?.klarOver
      ? [
          {
            naar: v.saerskilt.klarOver,
            hva: OPPGITT.klar_over_utgiftene,
            kilde: KRAVSKJEMA.oppgisIKravet,
          },
        ]
      : []),
    lagtTil
      ? { naar: sendesDato, hva: KRAVSKJEMA.tidslinjeSendt, kilde: KRAVSKJEMA.iDokumentetLagtTil }
      : { naar: iDag, hva: KRAVSKJEMA.tidslinjeSendes, kilde: KRAVSKJEMA.naarDuSender },
  ]);

  function seBrevet() {
    return flyt.send({
      mangler: mangler.length ? () => oppsummering : null,
      lagtTil: kommandoLagtTil
        ? { kommando: kommandoLagtTil, vedlegg: vedleggLagtTil, ferdig: onlagttil }
        : null,
      kommando,
      vedlegg,
      kanIkkeLages: KRAVSKJEMA.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({
          kommando,
          ...brevet,
          virkninger: svarbrevet
            ? [
                ...(godkjentBeloep.includes(summer.faste)
                  ? [KRAVSKJEMA.sammeBeloep(svarbrevet)]
                  : []),
                KRAVSKJEMA.virkningNyttBrev(svarbrevet),
              ]
            : [],
          vedlegg,
        }),
    });
  }
</script>

<!-- Oppgjørsformen med feltet den tar, i en kravpost og i den særskilte posten (OV-U106).
     `post` gir valget av enhetsprisene og PNS, som bare kravposten har ennå. -->
{#snippet oppgjoersfelt(
  p: Oppgjoersvalg,
  felt: (navn: string) => string,
  post: Kravpostvalg | null
)}
  <Oppgjoersfelt
    valg={p}
    id={(f) => id(felt(f))}
    feil={(f) => feil(felt(f))}
    justering={post !== null}
    tekster={KRAVSKJEMA}
  >
    {#if post}
      <Linjefelt
        id={id(felt('pns'))}
        etikett={KRAVSKJEMA.pns}
        hjelp={KRAVSKJEMA.pnsHjelp}
        bredde="kort"
        valgfri
        bind:verdi={post.pns}
      />
    {/if}
  </Oppgjoersfelt>
  <!-- Den særskilte posten har ikke varselet etter punkt 34.4 i skjemaet ennå (OV-U106). -->
  {#if !post && p.form === 'regningsarbeid'}
    <p class="varsellinje">{KRAVSKJEMA.regningsarbeidVarsles}</p>
  {/if}
{/snippet}

{#snippet aapenPost(p: Kravpostvalg)}
  {@const n = p.noekkel}
  {@const vs = varselFor(p)}
  {@const kandidater = p.id && forrigePoster.has(p.id) ? [] : sammeSom(p)}
  <div class="aapen">
    <h4 class="postnavn"><span class="betegnelse">{navnet(p)}</span> {p.beskrivelse}</h4>
    {#if kandidater.length}
      <Valg
        navn={id(`samme-${n}`)}
        spoersmaal={KRAVSKJEMA.sammeKravpost}
        hjelp={KRAVSKJEMA.sammeKravpostHjelp}
        stablet
        lett
        valg={[
          { verdi: 'ny', tekst: KRAVSKJEMA.sammeNy },
          ...kandidater.map((q) => ({
            verdi: q.id,
            tekst: KRAVSKJEMA.sammeSom(q.betegnelse, q.beskrivelse),
          })),
        ]}
        bind:verdi={
          () => p.id ?? 'ny',
          (x) => {
            const q = kandidater.find((k) => k.id === x);
            const foer = kandidater.find((k) => k.id === p.id);
            if (!q && foer && p.beskrivelse === foer.beskrivelse) p.beskrivelse = '';
            p.id = q?.id ?? null;
            p.betegnelse = q?.betegnelse ?? null;
            if (q && !p.beskrivelse.trim()) p.beskrivelse = q.beskrivelse;
          }
        }
      />
    {/if}
    <Linjefelt
      id={id(`beskrivelse-${n}`)}
      etikett={KRAVSKJEMA.beskrivelse}
      hjelp={KRAVSKJEMA.beskrivelseHjelp}
      bredde="tekst"
      bind:verdi={p.beskrivelse}
      paakrevd
      feil={feil(`beskrivelse-${n}`)}
    />
    {@render oppgjoersfelt(p, (felt) => `${felt}-${n}`, p)}
    {#if vs}
      <p class="varsellinje">
        {KRAVSKJEMA.varsellinje(vs.hjemmel, smaa(postvarseltekst(p, vs)))}
        <a onclick={aapneVarslene} href={`#${id(`varselrad-${n}`)}`}>{KRAVSKJEMA.tilVarslene}</a>
      </p>
    {/if}
    <div class="postfot">
      <Knapp variant="primaer" onclick={() => lukk(p)}>{KRAVSKJEMA.ferdig}</Knapp>
      {#if p.id && forrigePoster.has(p.id)}
        <Knapp variant="lenke" iFlukt dempet onclick={() => trekk(p)}
          >{KRAVSKJEMA.trekk(navnet(p))}</Knapp
        >
      {:else}
        <Knapp variant="lenke" iFlukt dempet onclick={() => fjernNy(p)}>{KRAVSKJEMA.fjernNy}</Knapp>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet postbeloep(p: Postvalg)}
  {@const anslag =
    p.form === 'enhetspriser'
      ? beloepTekst(p.anslag)
      : p.form === 'regningsarbeid'
        ? beloepTekst(p.overslag)
        : null}
  <p class="beloep-celle" class:uten-beloep={utenBeloep(p)}>
    {#if anslag && !p.trukket}
      {anslag}<span class="detalj"
        >{p.form === 'enhetspriser' ? KRAVSKJEMA.anslag : KRAVSKJEMA.overslagKort}</span
      >
    {:else}
      <span class="visually-hidden">{KRAVSKJEMA.kolonner[3]}:</span>{beloeplinje(p)}
    {/if}
  </p>
{/snippet}

{#snippet postlinje(p: Kravpostvalg)}
  {@const vs = varselFor(p)}
  {@const endret = endringen(p)}
  <div class="linje" class:trukket={p.trukket}>
    <h4 class="navn">
      <span class="betegnelse">{navnet(p)}</span>
      <span class="beskrivelse">{p.beskrivelse || KRAVSKJEMA.nyPost}</span>
    </h4>
    <p class="form">
      <span class="visually-hidden">{KRAVSKJEMA.kolonner[1]}:</span>
      {formlinje(p)}
      {#if p.form === 'enhetspriser' && p.justert}<span class="detalj">{KRAVSKJEMA.justerte}</span
        >{/if}
    </p>
    <!-- Under 640 px står PNS med etiketten, og cellen står ikke når PNS er tom (#1827). -->
    <p class="pns-celle" class:tom={!p.pns}>
      <span class="visually-hidden">{KRAVSKJEMA.kolonner[2]}:</span><span
        class="smal-etikett"
        aria-hidden="true">{KRAVSKJEMA.kolonner[2]}</span
      >{p.pns || '–'}
    </p>
    {@render postbeloep(p)}
    {#if p.trukket}
      <Knapp
        variant="lenke"
        kompakt
        dempet
        id={id(`endre-${p.noekkel}`)}
        aria-label={KRAVSKJEMA.angreTrekk(navnet(p))}
        onclick={() => (p.trukket = false)}>{KRAVSKJEMA.angre}</Knapp
      >
    {:else}
      <Knapp
        variant="lenke"
        kompakt
        dempet={fylt(p.noekkel)}
        id={id(`endre-${p.noekkel}`)}
        aria-label={(fylt(p.noekkel) ? KRAVSKJEMA.endrePost : KRAVSKJEMA.fyllUtPost)(navnet(p))}
        onclick={() => aapne(p)}>{fylt(p.noekkel) ? KRAVSKJEMA.endre : KRAVSKJEMA.fyllUt}</Knapp
      >
    {/if}
    <div class="under">
      {#if p.trukket}
        <p class="virkning">{KRAVSKJEMA.trekket(navnet(p))}</p>
      {:else}
        {#if endret}<p>{endret}</p>{/if}
        {#if vs && vs.art === 'kravet' && utenKravpost.some((x) => x.hjemmel === vs.hjemmel) && gjeldendeVarselvalg(v, p, vs).art === 'kravet'}
          <p>
            {KRAVSKJEMA.utenKravpost(vs.hjemmel)}
            <a onclick={aapneVarslene} href={`#${id(`varselrad-${p.noekkel}`)}`}
              >{KRAVSKJEMA.seVarselet(navnet(p))}</a
            >
          </p>
        {/if}
      {/if}
    </div>
  </div>
{/snippet}

{#snippet hvilketAvVarslene(p: Kravpostvalg, hjemmel: string, velges: Kravpostvarsel[])}
  {@const n = p.noekkel}
  {@const valgt = gjeldendeVarselvalg(v, p, varselFor(p))}
  {@const brevet = brevMed(velges.find((x) => x.id === valgt.varsel)?.dokument ?? null)}
  {@const sier =
    valgt.art === 'ingen'
      ? KRAVSKJEMA.brevetSierKravet(navnet(p), velges.length)
      : brevet
        ? KRAVSKJEMA.brevetSierGitt(navnet(p), brevet)
        : null}
  <div class="varselvalg" id={id(`varselvalg-${n}`)}>
    <Valg
      navn={id(`varsel-${n}`)}
      spoersmaal={KRAVSKJEMA.hvilketAvVarslene(hjemmel, navnet(p))}
      hjelp={KRAVSKJEMA.ubrukteVarsler(hjemmel, velges.length, navnet(p))}
      stablet
      lett
      valg={[
        ...velges.map((x) => {
          const b = brevMed(x.dokument);
          const tekst = b ? KRAVSKJEMA.varseletMedArbeid(b, x.arbeid) : x.id;
          // To varsler i samme brev uten arbeidet skilles med rekkefølgen i brevet.
          const like = iSaken.filter((y) => y.dokument === x.dokument && y.hjemmel === hjemmel);
          return {
            verdi: x.id,
            tekst:
              x.arbeid || like.length < 2
                ? tekst
                : KRAVSKJEMA.nrIBrevet(tekst, like.findIndex((y) => y.id === x.id) + 1, hjemmel),
          };
        }),
        { verdi: 'ingen', tekst: KRAVSKJEMA.ingenAvDem(hjemmel, velges.length, navnet(p)) },
      ]}
      bind:verdi={
        () => (valgt.art === 'ingen' ? 'ingen' : valgt.varsel),
        (x) => {
          if (x === null) return;
          p.varsel =
            x === 'ingen'
              ? { ...tomtVarselvalg(), art: 'ingen' }
              : { ...tomtVarselvalg(), art: 'saken', varsel: x };
        }
      }
      feil={feil(`varsel-${n}`)}
    />
    <p class="brevet-sier" class:fylt={sier} aria-live="polite">{sier ?? ''}</p>
  </div>
{/snippet}

{#snippet varselvalgene(p: Kravpostvalg, hjemmel: string)}
  {@const n = p.noekkel}
  {@const valgt = gjeldendeVarselvalg(v, p)}
  {@const andre = medDokument(p)}
  {@const varsler = kanViseTil.filter((x) => x.hjemmel === hjemmel)}
  <div class="varselvalg" id={id(`varselvalg-${n}`)}>
    <Valg
      navn={id(`varsel-${n}`)}
      spoersmaal={KRAVSKJEMA.hvorGitt(navnet(p))}
      stablet
      lett
      valg={[
        { verdi: 'kravet', tekst: KRAVSKJEMA.varselvalg.kravet },
        ...(varsler.length ? [{ verdi: 'saken', tekst: KRAVSKJEMA.varselvalg.saken }] : []),
        { verdi: 'dokument', tekst: KRAVSKJEMA.varselvalg.dokument },
        ...andre.map((q) => ({
          verdi: `samme:${q.noekkel}`,
          tekst: KRAVSKJEMA.varselvalg.samme(navnet(q)),
        })),
      ]}
      bind:verdi={
        () => (p.varsel.art === 'samme' ? `samme:${p.varsel.som}` : p.varsel.art),
        (x) => {
          if (x === null) return;
          if (x.startsWith('samme:'))
            p.varsel = { ...tomtVarselvalg(), art: 'samme', som: x.slice(6) };
          else p.varsel = { ...p.varsel, art: x as 'kravet' | 'saken' | 'dokument', som: null };
        }
      }
      feil={p.varsel.art === 'samme' ? feil(`varsel-${n}`) : null}
    />
    {#if p.varsel.art === 'saken'}
      <div class="innrykk">
        <Valg
          navn={id(`varselet-${n}`)}
          spoersmaal={KRAVSKJEMA.hvilketVarsel}
          stablet
          lett
          valg={varsler.map((x) => {
            const b = brevMed(x.dokument);
            return { verdi: x.id, tekst: b ? KRAVSKJEMA.varseletMedArbeid(b, x.arbeid) : x.id };
          })}
          bind:verdi={p.varsel.varsel}
          feil={feil(`varsel-${n}`)}
        />
      </div>
    {:else if p.varsel.art === 'dokument'}
      <div class="innrykk">
        <Korrespondansen
          id={(felt) => id(korrespondansenoekkel('varsel', felt, n))}
          bind:valg={p.varsel}
          feil={(felt) => feil(korrespondansenoekkel('varsel', felt, n))}
          {grense}
          kapittelB
        >
          {#snippet etterTypen()}
            <Sammekorrespondanse
              navn={id(`varsel-samme-${n}`)}
              hva="varsel"
              {u}
              part={kjernesak.part}
              bind:valg={p.varsel}
            />
          {/snippet}
        </Korrespondansen>
      </div>
    {/if}
    {#if valgt.art === 'dokument' && p.varsel.art === 'samme'}
      <p class="hjelp">{KRAVSKJEMA.sammeDokument(valgt.dato)}</p>
    {/if}
    <div class="postfot">
      <Knapp onclick={() => (aapentVarsel = null)}>{KRAVSKJEMA.ferdig}</Knapp>
    </div>
  </div>
{/snippet}

<!-- #3224: lenken til unntaket, lik for alle varslene i kravet. -->
{#snippet erGittFoer(rad: string, navn: string, tekst: string = KRAVSKJEMA.gittFoerNavn)}
  <Knapp
    variant="lenke"
    iFlukt
    id={id(`erGittFoer-${rad}`)}
    aria-describedby={navn}
    onclick={() => siGittFoer(rad)}>{tekst}</Knapp
  >
{/snippet}

<!-- Det som er registrert på en lukket rad, under setningen om dokumentet. -->
{#snippet registrertPaaRaden(rad: string, valg: Varselvalg, gjelder: Varselvalg)}
  {#if !aapneRader.has(rad)}
    {#if valg.art === 'samme'}
      <p class="dempet">
        {KRAVSKJEMA.sammeDokumentSom(
          andreMedDokument(rad).find((x) => x.som === valg.som)?.navn ?? ''
        )}
      </p>
    {/if}
    {#each gjelder.art === 'dokument' ? gjelder.vedlegg : [] as fil (fil.vedlegg_id)}
      <p class="dempet filnavn">{fil.filnavn}</p>
    {/each}
  {/if}
{/snippet}

{#snippet endreRaden(rad: string, navn: string)}
  {#if !aapneRader.has(rad)}
    <span class="endre-varselet"
      ><Knapp
        variant="lenke"
        dempet
        id={id(`endre-varsel-${rad}`)}
        aria-describedby={navn}
        onclick={() => endreVarselet(rad)}>{KRAVSKJEMA.endre}</Knapp
      ></span
    >
  {/if}
{/snippet}

<!-- #3224: unntaket åpnet på raden, med spørsmålene om dokumentet og veien tilbake. -->
{#snippet varseletGittFoer(
  rad: string,
  navn: string,
  valg: Varselvalg,
  sett: (x: Varselvalg) => void,
  iSporet: Kravpostvarsel[],
  datofelt?: Snippet
)}
  {@const andre = andreMedDokument(rad)}
  <div
    class="varselvalg gittfoer"
    id={id(`gittfoer-${rad}`)}
    role="group"
    aria-label={KRAVSKJEMA.gittFoerNavn}
    aria-describedby={navn}
  >
    {#if iSporet.length || andre.length}
      <Valg
        navn={id(`varsel-${rad}`)}
        spoersmaal={KRAVSKJEMA.gittFoerSpoersmaal}
        stablet
        lett
        valg={[
          ...iSporet.map((x) => {
            const b = brevMed(x.dokument);
            return {
              verdi: `saken:${x.id}`,
              tekst: b ? KRAVSKJEMA.varseletMedArbeid(b, x.arbeid) : x.id,
            };
          }),
          ...andre.map((x) => ({
            verdi: `samme:${x.som}`,
            tekst: KRAVSKJEMA.varselvalg.samme(x.navn),
          })),
          { verdi: 'dokument', tekst: KRAVSKJEMA.annetDokument },
        ]}
        bind:verdi={
          () =>
            valg.art === 'samme'
              ? `samme:${valg.som}`
              : valg.art === 'saken'
                ? `saken:${valg.varsel}`
                : valg.art,
          (x) => {
            if (!x) return;
            const [art, hva] = [x.split(':')[0], x.slice(x.indexOf(':') + 1)];
            if (art === 'samme') byttVarselvalget(v, rad, { ...tomtVarselvalg(), art, som: hva });
            else if (art === 'saken')
              byttVarselvalget(v, rad, { ...tomtVarselvalg(), art, varsel: hva });
            else if (valg.art !== 'dokument') byttVarselvalget(v, rad, dokumentetPaaRaden(v, rad));
          }
        }
        feil={feil(`varsel-${rad}`)}
      />
    {/if}
    {#if valg.art === 'dokument'}
      <Korrespondansen
        id={(felt) => id(korrespondansenoekkel('varsel', felt, rad))}
        bind:valg={() => valg, sett}
        feil={(felt) => feil(korrespondansenoekkel('varsel', felt, rad))}
        {grense}
        dokumentetNaar={KRAVSKJEMA.dokumentetNaar}
        kapittelB
      >
        {#snippet etterTypen()}
          <Sammekorrespondanse
            navn={id(`varsel-samme-${rad}`)}
            hva="varsel"
            {u}
            part={kjernesak.part}
            bind:valg={() => valg, sett}
          />
        {/snippet}
      </Korrespondansen>
    {/if}
    {@render datofelt?.()}
    <div class="postfot">
      <Knapp variant="primaer" onclick={() => lukkVarselet(rad)}>{KRAVSKJEMA.ferdig}</Knapp>
      <Knapp variant="lenke" iFlukt onclick={() => giIBrevet(rad)}>{KRAVSKJEMA.giIBrevet}</Knapp>
    </div>
  </div>
{/snippet}

{#snippet klarOverFelt()}
  <Datofelt
    id={id('klar-over')}
    etikett={KUNNSKAPSDATO.etikett}
    hjelp={KUNNSKAPSDATO.hjelp}
    maks={sendesDato}
    valgfri
    bind:verdi={
      () => v.saerskilt?.klarOver ?? '',
      (x) => {
        if (v.saerskilt) v.saerskilt.klarOver = x;
      }
    }
    feil={feil('klar-over')}
  />
{/snippet}

<Brevskjema
  id={id('tittel')}
  tittel={KRAVTITTEL.vederlag}
  {kjernesak}
  {u}
  avsender="TE"
  spor={['vederlag']}
  oppfolging={eldre
    ? {
        linje: paaberopelsen ? HODET.forholdet(forholdet?.navn ?? null, paaberopelsen) : null,
        brev: paaberopelsen,
      }
    : kravbrevet
      ? { linje: HODET.erstatter(kravbrevet), brev: kravbrevet }
      : paaberopelsen
        ? { linje: HODET.forholdet(forholdet?.navn ?? null, paaberopelsen), brev: paaberopelsen }
        : null}
  {lagtTil}
  avbrudd={onavbrudd ? { hva: 'krav', leggTil: onavbrudd } : null}
  part={kjernesak.part}
  {onendre}
  {flyt}
  {mangler}
  manglerTittel={KRAVSKJEMA.mangler}
  ongaa={gaaTil}
  bind:oppsummering
  forkastTekst={KRAVSKJEMA.forkastTekst}
  {onforkast}
  knapp={{
    tekst: lagtTil ? LEGG_TIL.leggTilKravet : KRAVSKJEMA.seBrevet,
    onclick: seBrevet,
    opptatt: !!lagtTil && kjernesak.sender,
  }}
>
  {#snippet panel()}
    <Kravpunkter
      {punkter}
      onpunkt={visPunkt}
      onpost={visPost}
      hjelp={KRAVSKJEMA.punkteneHjelp}
      aktiv={aktivt.punkt}
      venter={ventendePunkt}
    >
      {#snippet etterPunktene()}
        <Kravsummer
          faste={tilbud.length ? summer.faste : null}
          anslag={summer.anslag}
          {pns}
          {pnsOver}
          {forklaringer}
        />
      {/snippet}
    </Kravpunkter>
  {/snippet}
  {#snippet tidslinje()}
    <Tidslinje brev={sporbrev} datoer={datoerISporet(u, 'vederlag')} {utfylt} />
  {/snippet}

  <Spoersmaal
    anker={id('postene')}
    id={id('postene-tittel')}
    tittel={KRAVSKJEMA.postene}
    hjemmel={KRAVSKJEMA.posteneHjemmel}
    aktiv={ventendePunkt === id('postene')}
  >
    <p class="intro">{KRAVSKJEMA.posteneIntro}</p>
    <!-- Ved postene, ikke i hodet: trekket gjelder dem (oppdragsgiver 17.12 i #3064). -->
    {#if eldre}<p class="intro">{KRAVSKJEMA.eldre(kravbrevet, lagtTil!.dato)}</p>{/if}
    {#if v.poster.length}
      {#if v.poster.some((p) => p.noekkel !== aapen || p.trukket)}
        <div class="kolonner" aria-hidden="true">
          {#each KRAVSKJEMA.kolonner as k (k)}<span>{k}</span>{/each}
          <span></span>
        </div>
      {/if}
      <ul class="poster">
        {#each v.poster as p (p.noekkel)}
          <li
            class="post"
            id={id(`post-${p.noekkel}`)}
            class:aapen-post={aapen === p.noekkel && !p.trukket}
          >
            {#if aapen === p.noekkel && !p.trukket}
              {@render aapenPost(p)}
            {:else}
              {@render postlinje(p)}
            {/if}
          </li>
        {/each}
      </ul>
      {#if med.some((p) => p.form === 'tilbud')}
        <p class="sum">
          <span>{KRAVSKJEMA.sumFaste}</span>
          <span class="num">{kroner(summer.iKravpostene)}</span>
        </p>
      {/if}
    {/if}
    <div class="leggtil">
      <Knapp variant="lenke" kompakt id={id('legg-til')} onclick={leggTil}
        ><Plus size={16} aria-hidden="true" />{KRAVSKJEMA.leggTil}</Knapp
      >
      {#each trukne as q (q.id)}
        <Knapp variant="lenke" onclick={() => taMedIgjen(q)}
          >{KRAVSKJEMA.taMedIgjen(q.betegnelse, q.beskrivelse)}</Knapp
        >
      {/each}
    </div>
    {#if feil('legg-til')}<p class="feilmelding">{feil('legg-til')}</p>{/if}
  </Spoersmaal>

  {#if v.saerskilt}
    {@const saerskilt = v.saerskilt}
    <Spoersmaal
      anker={id('saerskilt-seksjon')}
      id={id('saerskilt-tittel')}
      tittel={KRAVSKJEMA.saerskilt}
      hjemmel={KRAVSKJEMA.saerskiltHjemmel}
      aktiv={ventendePunkt === id('saerskilt-seksjon')}
    >
      <p class="intro">{KRAVSKJEMA.saerskiltIntro}</p>
      {#if saerskiltAapen}
        <div class="aapen aapen-post">
          <!-- OV-U106: justerte enhetspriser og varslene etter 34.3.3 og 34.4 for posten bygges i del 2 av K-2 (#1294). -->
          {@render oppgjoersfelt(saerskilt, (felt) => `saerskilt-${felt}`, null)}
          <div class="postfot saerskilt-fot">
            <Knapp variant="primaer" onclick={lukkSaerskilt}>{KRAVSKJEMA.ferdig}</Knapp>
          </div>
        </div>
      {:else}
        <div class="linje saerskilt-linje">
          <h4 class="navn"><span class="betegnelse">{KRAVSKJEMA.saerskiltKort}</span></h4>
          <p class="form">
            <span class="visually-hidden">{KRAVSKJEMA.kolonner[1]}:</span>
            {formlinje(saerskilt)}
          </p>
          <p class="pns-celle tom"></p>
          {@render postbeloep(saerskilt)}
          <Knapp
            variant="lenke"
            kompakt
            dempet={fylt(SAERSKILT)}
            id={id('endre-saerskilt')}
            aria-label={(fylt(SAERSKILT) ? KRAVSKJEMA.endrePost : KRAVSKJEMA.fyllUtPost)(
              KRAVSKJEMA.saerskilt.toLowerCase()
            )}
            onclick={aapneSaerskilt}>{fylt(SAERSKILT) ? KRAVSKJEMA.endre : KRAVSKJEMA.fyllUt}</Knapp
          >
          {#if saerskiltEndret}<div class="under"><p>{saerskiltEndret}</p></div>{/if}
        </div>
      {/if}
      {#if !saerskiltAapen}
        {@const f = flyt.feil(mangler.find(iSaerskilt))}
        {#if f}<p class="feilmelding">{f}</p>{/if}
      {/if}
      <!-- Under posten, som i prototype v4. En post fra forrige krav trekkes (KA-U83). Er den
           den eneste posten, avviser kjernen trekket, og kravet trekkes i stedet. -->
      {#if !forrige || !harProduktivitetspost(forrige)}
        <div class="saerskilt-fjern">
          <Knapp variant="lenke" iFlukt dempet onclick={fjernSaerskilt}
            >{KRAVSKJEMA.fjernSaerskilt}</Knapp
          >
        </div>
      {:else if med.length}
        <div class="saerskilt-fjern">
          <Knapp variant="lenke" iFlukt dempet onclick={trekkSaerskilt}
            >{KRAVSKJEMA.trekkSaerskilt}</Knapp
          >
        </div>
      {:else}
        <p class="intro">{KRAVSKJEMA.saerskiltEneste}</p>
      {/if}
    </Spoersmaal>
  {:else if v.trekkerSaerskilt}
    <section class="seksjon kompakt">
      <p>{KRAVSKJEMA.trekket(KRAVSKJEMA.denSaerskilte)}</p>
      <div>
        <Knapp variant="lenke" iFlukt id={id('angre-saerskilt')} onclick={angreSaerskilt}
          >{KRAVSKJEMA.angreTrekk(KRAVSKJEMA.denSaerskilte)}</Knapp
        >
      </div>
    </section>
  {:else}
    <section class="seksjon kompakt">
      <div class="leggtil">
        <Knapp variant="lenke" kompakt id={id('legg-til-saerskilt')} onclick={leggTilSaerskilt}
          ><Plus size={16} aria-hidden="true" />{KRAVSKJEMA.leggTilSaerskilt}</Knapp
        >
      </div>
    </section>
  {/if}

  <section
    id={id('varslene')}
    class="seksjon fold"
    class:venter={ventendePunkt === id('varslene')}
    aria-labelledby={id('varslene-tittel')}
  >
    <Fold
      id={id('varslene-tittel')}
      status={varselstatus}
      bind:aapen={() => varsleneAapne, (x) => (varsleneValgt = x)}
    >
      {#snippet tittel()}{KRAVSKJEMA.varslene}{/snippet}
      <div class="varselinnhold">
        <div class="kolonner varselkolonner" aria-hidden="true">
          {#each varselkolonner as k (k)}<span>{k}</span>{/each}
          <span></span>
        </div>
        <ul class="varsler">
          <li class="varselrad" id={id('varsel-34.1.2')}>
            <span class="punkt">34.1.2</span>
            <div class="hva">
              <h4 id={id('varselnavn-34.1.2')}>{KRAVSKJEMA.varselnavn['34.1.2']}</h4>
              <p class="dempet">{KRAVSKJEMA.gjelderHele}</p>
            </div>
            <div class="brevet">
              <span class="visually-hidden">{varselkolonner[2]}:</span>
              {#if vederlagsvarselGittFoer || regnesOgsaa}
                <p>
                  {gittFoerTekst(regnesOgsaa?.valgt ?? kravetsVarselvalg(v, '34.1.2'))}
                </p>
                {#if regnesOgsaa}
                  <p class="dempet">{KRAVSKJEMA.regnesOgsaa(regnesOgsaa.hva)}</p>
                {/if}
                {#if vederlagsvarselGittFoer}
                  {@const eget = kravetsVarselvalg(v, '34.1.2')}
                  {#if regnesOgsaa && eget.type && eget.dato}
                    <p>{KRAVSKJEMA.ogsaaGittI(eget.type, eget.dato)}</p>
                  {/if}
                  {@render registrertPaaRaden('34.1.2', v.varsler!['34.1.2']!, eget)}
                {/if}
              {:else}
                <p>{varselI(vederlagsvarselet, vederlagsvarselet === null)}</p>
              {/if}
              {#if vederlagsvarselet !== null && sendtLinjeFor('34.1.2')}
                <p class="dempet">{sendtLinjeFor('34.1.2')}</p>
              {/if}
              <!-- Et dokument datert før datoen TE ble klar over forholdet, gir ingen dager. -->
              {#if vederlagsvarselet === null && klarOver && vederlagsvarselDato && klarOver.dato <= vederlagsvarselDato}
                <Datorader
                  rader={[
                    {
                      navn: KRAVSKJEMA.datorader.klarOverForholdet,
                      verdi: dato(klarOver.dato),
                    },
                    {
                      navn:
                        lagtTil || vederlagsvarselGittFoer || regnesOgsaa
                          ? KRAVSKJEMA.datorader.varslet
                          : KRAVSKJEMA.datorader.varsles,
                      verdi: dato(vederlagsvarselDato),
                    },
                    {
                      navn: KRAVSKJEMA.datorader.tidBrukt,
                      verdi: KRAVSKJEMA.datorader.kalenderdager(
                        kalenderdager(klarOver.dato, vederlagsvarselDato)
                      ),
                      sum: true,
                    },
                  ]}
                />
              {/if}
              {#if vederlagsvarselet === null && !lagtTil && !vederlagsvarselGittFoer && !regnesOgsaa}
                <p class="virkning">{KRAVSKJEMA.virkningVarselet}</p>
              {/if}
              {#if kanVaereGittFoer.includes('34.1.2')}
                {#if !vederlagsvarselGittFoer}
                  {@render erGittFoer(
                    '34.1.2',
                    id('varselnavn-34.1.2'),
                    regnesOgsaa ? KRAVSKJEMA.gittIAnnet : undefined
                  )}
                {/if}
              {:else if foerste && vederlagsvarselet === null && kanRegistrereVarsel && onvarsle}
                <Knapp
                  variant="lenke"
                  iFlukt
                  aria-describedby={id('varselnavn-34.1.2')}
                  onclick={() => onvarsle(true, '34.1.2')}>{KRAVSKJEMA.leggTilVarselet}</Knapp
                >
              {/if}
            </div>
            {#if vederlagsvarselGittFoer}
              {@render endreRaden('34.1.2', id('varselnavn-34.1.2'))}
            {/if}
            {#if vederlagsvarselGittFoer && aapneRader.has('34.1.2')}
              <div class="varselvalgene">
                {@render varseletGittFoer(
                  '34.1.2',
                  id('varselnavn-34.1.2'),
                  v.varsler!['34.1.2']!,
                  settKravetsVarsel('34.1.2'),
                  []
                )}
              </div>
            {/if}
          </li>
          {#if saerskiltFraFoer && saerskiltvarselet}
            <li class="varselrad" id={id('varsel-34.1.3')}>
              <span class="punkt">34.1.3</span>
              <div class="hva">
                <h4>{KRAVSKJEMA.varselnavn['34.1.3']}</h4>
                <p class="dempet">{KRAVSKJEMA.ingenPostViserTil}</p>
              </div>
              <div class="brevet">
                <span class="visually-hidden">{varselkolonner[2]}:</span>
                <p>{varselI(saerskiltvarselet)}</p>
                {#if sendtLinjeFor('34.1.3')}<p class="dempet">{sendtLinjeFor('34.1.3')}</p>{/if}
              </div>
            </li>
          {:else if v.saerskilt}
            <li class="varselrad" id={id('varsel-34.1.3')}>
              <span class="punkt">34.1.3</span>
              <div class="hva">
                <h4 id={id('varselnavn-34.1.3')}>{KRAVSKJEMA.varselnavn['34.1.3']}</h4>
                <p class="dempet">{KRAVSKJEMA.gjelderSaerskilt}</p>
              </div>
              <div class="brevet">
                <span class="visually-hidden">{varselkolonner[2]}:</span>
                {#if gittFoer('34.1.3')}
                  <p>{gittFoerTekst(kravetsVarselvalg(v, '34.1.3'))}</p>
                  {@render registrertPaaRaden(
                    '34.1.3',
                    v.varsler!['34.1.3']!,
                    kravetsVarselvalg(v, '34.1.3')
                  )}
                  {#if kanOppgiDatoen && v.saerskilt?.klarOver && !aapneRader.has('34.1.3')}
                    <p class="dempet">{KRAVSKJEMA.klarOverUtgiftene(v.saerskilt.klarOver)}</p>
                  {/if}
                {:else}
                  <p>{varselI(saerskiltI, saerskiltI === null)}</p>
                  {#if kanVaereGittFoer.includes('34.1.3')}
                    {@render erGittFoer('34.1.3', id('varselnavn-34.1.3'))}
                  {/if}
                {/if}
                {#if !kanOppgiDatoen}
                  <p class={sisteKunnskapsdato ? 'dempet' : 'virkning'}>
                    {KUNNSKAPSDATO.fast(sisteKunnskapsdato)}
                  </p>
                  {#if kunnskapsdatoVarselet && onkunnskapsdato}
                    <Knapp
                      variant="lenke"
                      iFlukt
                      onclick={() => onkunnskapsdato(kunnskapsdatoVarselet)}
                      >{KUNNSKAPSDATO.egetBrevLenke(sisteKunnskapsdato !== null)}</Knapp
                    >
                  {/if}
                {/if}
              </div>
              {#if gittFoer('34.1.3')}
                {@render endreRaden('34.1.3', id('varselnavn-34.1.3'))}
              {/if}
              {#if gittFoer('34.1.3') && aapneRader.has('34.1.3')}
                <div class="varselvalgene">
                  {@render varseletGittFoer(
                    '34.1.3',
                    id('varselnavn-34.1.3'),
                    v.varsler!['34.1.3']!,
                    settKravetsVarsel('34.1.3'),
                    [],
                    kanOppgiDatoen ? klarOverFelt : undefined
                  )}
                </div>
              {:else if !gittFoer('34.1.3') && kanOppgiDatoen && v.saerskilt}
                <div class="varselvalgene">
                  {@render klarOverFelt()}
                </div>
              {/if}
            </li>
          {/if}
          {#each postvarsler as { p, vs } (p.noekkel)}
            <li class="varselrad" id={id(`varselrad-${p.noekkel}`)}>
              <span class="punkt">{vs.hjemmel}</span>
              <div class="hva">
                <h4 id={id(`varselnavn-${p.noekkel}`)}>{KRAVSKJEMA.varselnavn[vs.hjemmel]}</h4>
                <p class="dempet" id={id(`gjelder-${p.noekkel}`)}>
                  {KRAVSKJEMA.gjelderPost(navnet(p))}
                </p>
              </div>
              <div class="brevet">
                <span class="visually-hidden">{varselkolonner[2]}:</span>
                <p>{postvarseltekst(p, vs)}</p>
                {#if vs.art === 'kravet' && gjeldendeVarselvalg(v, p, vs).art === 'kravet' && utenKravpost.some((x) => x.hjemmel === vs.hjemmel)}
                  <p class="dempet">{KRAVSKJEMA.utenKravpost(vs.hjemmel)}</p>
                {/if}
                {#if gittFoerRadene.includes(p.noekkel)}
                  {@render registrertPaaRaden(p.noekkel, p.varsel, gjeldendeVarselvalg(v, p, vs))}
                {:else if varsleneIKravet && vs.art === 'kravet' && !vs.velges?.length}
                  {@render erGittFoer(
                    p.noekkel,
                    `${id(`varselnavn-${p.noekkel}`)} ${id(`gjelder-${p.noekkel}`)}`
                  )}
                {/if}
              </div>
              {#if vs.art === 'kravet' && vs.velges?.length}
                <div class="varselvalgene">
                  {@render hvilketAvVarslene(p, vs.hjemmel, vs.velges)}
                </div>
              {:else if varsleneIKravet}
                {#if gittFoerRadene.includes(p.noekkel)}
                  {@render endreRaden(
                    p.noekkel,
                    `${id(`varselnavn-${p.noekkel}`)} ${id(`gjelder-${p.noekkel}`)}`
                  )}
                {/if}
                {#if gittFoerRadene.includes(p.noekkel) && aapneRader.has(p.noekkel)}
                  <div class="varselvalgene">
                    {@render varseletGittFoer(
                      p.noekkel,
                      `${id(`varselnavn-${p.noekkel}`)} ${id(`gjelder-${p.noekkel}`)}`,
                      p.varsel,
                      (x) => (p.varsel = x),
                      kanViseTil.filter((x) => x.hjemmel === vs.hjemmel)
                    )}
                  </div>
                {/if}
              {:else if vs.art === 'kravet' && aapentVarsel !== p.noekkel}
                <Knapp
                  variant="lenke"
                  dempet
                  aria-label={KRAVSKJEMA.endreVarselet(navnet(p))}
                  onclick={async () => {
                    aapentVarsel = p.noekkel;
                    await fokuser(() =>
                      document.querySelector<HTMLInputElement>(
                        `#${CSS.escape(id(`varsel-${p.noekkel}`))} input`
                      )
                    );
                  }}>{KRAVSKJEMA.endre}</Knapp
                >
              {/if}
              {#if !varsleneIKravet && vs.art === 'kravet' && !vs.velges?.length && aapentVarsel === p.noekkel}
                <div class="varselvalgene">{@render varselvalgene(p, vs.hjemmel)}</div>
              {/if}
            </li>
          {/each}
          {#each utenKravpost as x (x.id)}
            <li class="varselrad">
              <span class="punkt">{x.hjemmel}</span>
              <div class="hva">
                <h4>{KRAVSKJEMA.varselnavn[x.hjemmel]}</h4>
                {#if arbeidetI(u, x.id)}<p class="dempet">{arbeidetI(u, x.id)}</p>{/if}
                <p class="dempet">{KRAVSKJEMA.ingenPostViserTil}</p>
              </div>
              <div class="brevet">
                <p>{varselI(x.dokument)}</p>
                {#if sendtLinje(sporvarslene.find((y) => y.id === x.id))}
                  <p class="dempet">{sendtLinje(sporvarslene.find((y) => y.id === x.id))}</p>
                {/if}
              </div>
            </li>
          {/each}
        </ul>
      </div>
    </Fold>
  </section>

  {#if kommandoLagtTil}
    <Lagttilmerknader
      {kjernesak}
      {u}
      spor="vederlag"
      kommando={kommandoLagtTil}
      vedlegg={vedleggLagtTil}
      innfelt
    />
  {:else}
    <Forbehold
      foldet
      id={id('forbehold')}
      tittel={KRAVSKJEMA.forbeholdPunkt}
      hjelp={KRAVSKJEMA.forbeholdHjelp}
      skrevet={KRAVSKJEMA.skrevet}
      ikkeSkrevet={KRAVSKJEMA.ikkeSkrevet}
      bind:aapen={forbeholdAapent}
      bind:verdi={v.forbehold}
    />
  {/if}
</Brevskjema>

<style>
  .seksjon {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
    padding: var(--spacing-2) 0;
    border-bottom: var(--rule);
  }
  /* Streken står i margen, så seksjonen ikke flytter seg når den kommer. */
  .seksjon.venter::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 calc(-1 * var(--spacing-3));
    width: 3px;
    background: var(--ink);
  }
  .intro {
    color: var(--ink-3);
    font-size: 14px;
  }
  .kolonner,
  .linje,
  .sum {
    display: grid;
    grid-template-columns: minmax(0, 2.4fr) minmax(115px, 1.3fr) 42px minmax(96px, 1fr) 56px;
    column-gap: var(--spacing-3);
  }
  .kolonner {
    padding-bottom: var(--spacing-2);
    border-bottom: var(--rule-strong);
    color: var(--ink-3);
    font-size: 12px;
  }
  .pns-celle {
    overflow-wrap: anywhere;
  }
  .kolonner span:nth-child(4) {
    text-align: right;
  }
  .varselkolonner {
    grid-template-columns: 56px minmax(0, 1.4fr) minmax(0, 1.6fr) 56px;
  }
  .poster,
  .varsler {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .post,
  .varselrad {
    border-bottom: var(--rule);
  }
  /* Midtstilt, så «Endre» med 44 px trykkflate står på linja den hører til. */
  .linje {
    align-items: center;
    row-gap: var(--spacing-1);
    padding: var(--spacing-4) 0;
  }
  .linje > p {
    font-size: 14px;
  }
  h4 {
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
  }
  .navn {
    overflow-wrap: anywhere;
    display: flex;
    gap: var(--spacing-3);
  }
  .betegnelse {
    color: var(--brand);
  }
  .betegnelse,
  .num,
  .beloep-celle,
  .pns-celle,
  .punkt {
    font-variant-numeric: tabular-nums;
  }
  .beloep-celle {
    text-align: right;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .beloep-celle.uten-beloep {
    color: var(--ink-2);
    font-weight: 400;
  }
  .detalj {
    display: block;
    color: var(--ink-3);
    font-size: 12px;
  }
  .linje.trukket .beskrivelse {
    text-decoration: line-through;
    color: var(--ink-3);
  }
  .under {
    grid-column: 1 / -1;
    padding-left: var(--spacing-8);
    color: var(--ink-3);
    font-size: 12px;
  }
  .under:empty {
    display: none;
  }
  .under a,
  .varsellinje a {
    color: var(--brand);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .saerskilt-linje {
    border-top: var(--rule);
    border-bottom: var(--rule);
  }
  .aapen,
  .varselvalg {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
  }
  .aapen h4 {
    font-size: 16px;
  }
  .postnavn {
    display: flex;
    gap: var(--spacing-3);
    overflow-wrap: anywhere;
  }
  .postnavn .betegnelse {
    flex: none;
  }

  /* Mellom kravpostene og varslene, med en linje på 24 px (#3142). */
  .seksjon.kompakt {
    padding-block: var(--spacing-3);
  }
  .kompakt :global(.knapp:has(svg):not(:hover, :focus-visible)) {
    text-decoration: none;
  }
  .kompakt :global(svg) {
    flex: none;
  }
  .seksjon.fold {
    padding-block: 0;
  }
  .fold > :global(.foldhode) {
    padding: var(--spacing-4) 0;
  }
  .fold :global(.foldtittel) {
    font-weight: 700;
  }
  .varselinnhold {
    display: grid;
    gap: var(--spacing-3);
    padding-bottom: var(--spacing-4);
  }
  .varselinnhold .varselrad:last-child {
    border-bottom: 0;
  }
  /* U-7 i BF-37: det brevet vil si, innfelt som i skissen `#kravpost`. */
  .brevet-sier {
    margin: 0;
    color: var(--ink-2);
  }
  .brevet-sier.fylt {
    padding: var(--spacing-3) var(--spacing-4);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
  }
  .hjelp,
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  .feilmelding {
    color: var(--danger);
    font-size: 14px;
    font-weight: 500;
  }
  .varsellinje {
    font-size: 14px;
    color: var(--ink-2);
  }
  /* Summen står i kolonnen for beløpene, med tomrommet for «Endre» til høyre (#2703). */
  .sum {
    font-size: 14px;
    font-weight: 600;
  }
  .sum > :first-child {
    grid-column: 1 / 4;
  }
  .sum > .num {
    text-align: right;
    overflow-wrap: anywhere;
  }
  .leggtil {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-3) var(--spacing-5);
  }
  .varselrad {
    display: grid;
    align-items: first baseline;
    grid-template-columns: 56px minmax(0, 1.4fr) minmax(0, 1.6fr) 56px;
    column-gap: var(--spacing-3);
    row-gap: var(--spacing-3);
    align-items: start;
    padding: var(--spacing-3) 0;
    font-size: 14px;
  }
  .punkt {
    font-weight: 600;
  }
  .brevet {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
  }
  .brevet .dempet {
    font-size: 12px;
  }
  /* Trykkflaten på 44 px strekker seg over linja, så «Endre» står på linja med setningen. */
  .endre-varselet {
    margin-block: -12px;
  }
  .filnavn {
    overflow-wrap: anywhere;
  }
  /* En virkning eller en opplysning som mangler, er ikke metadata (system.md, «Fire nivåer blekk»). */
  .virkning {
    color: var(--ink-2);
    font-size: 14px;
  }
  /* Lenken til det egne brevet står ved teksten, ikke strukket over kolonnen (U-10 i BF-48). */
  .brevet :global(.knapp) {
    align-self: flex-start;
  }
  /* Det åpne varselet har radens fulle bredde, uten innrykk, og spørsmålene har brødtekstens
     størrelse som i resten av skjemaet (#2698). */
  .varselvalgene {
    grid-column: 1 / -1;
    font-size: 16px;
  }
  .innrykk {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
  }
  .smal-etikett {
    display: none;
  }
  @media (max-width: 640px) {
    .kolonner {
      display: none;
    }
    .pns-celle.tom {
      display: none;
    }
    .smal-etikett {
      display: inline;
      margin-right: var(--spacing-1);
      color: var(--ink-3);
    }
    .linje,
    .varselrad,
    .sum {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .sum > :first-child {
      grid-column: 1;
    }
    .linje > p,
    .brevet,
    .hva {
      grid-column: 1;
    }
  }
</style>
