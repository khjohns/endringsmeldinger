<!--
  Siden for sporet i oppsett B (U-16 i BF-44, U-6 og U-14 i BF-45, #1898): brevtråden med
  hver handling ved brevet den gjelder, brevet slik det ble sendt i høyre kolonne, og bare trekket
  nederst (#2477). Sidene for forholdet, vederlaget og fristen har samme props (#1997).
  «Godta svaret» går rett til brevet med aksepten, der virkningen kjernen regner ut, står før
  sendingen. Trekket går rett til brevet på samme måte, med det som trekkes (#2013),
  og byggherrens forespørsel etter punkt 33.6.2, med det totalentreprenøren skal svare (BF-47).
-->
<script lang="ts">
  import {
    avsluttetAvTe,
    enighetenErBetinget,
    forserbareDager,
    innholdIFristen,
    bortfalletISporet,
    nesteKravErDetFoerste,
    slikDenVises,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { ArrowRight } from 'lucide-svelte';
  import { untrack, type Component, type Snippet } from 'svelte';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import {
    erVederlagsvarselhjemmel,
    KRAVSPOR,
    type Kravspor,
    type Part,
    type Spor,
  } from '#kjerne/typer.ts';
  import type { TilbudtHandling } from '#kjerne/kommandoer/handlinger.ts';
  import {
    hjemmelenForVarselet,
    skjemahandling,
    varseletSvaretPaa,
    varsleneIBrevet,
    kjentKravvarsel,
    kravposteneMedVarselet,
  } from '#lib/kjernesak/vederlagskrav.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brevpanel from './Brevpanel.svelte';
  import Registreringene from './Registreringene.svelte';
  import Brevtyper from './Brevtyper.svelte';
  import Forholdsoversikt from './Forholdsoversikt.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import { vedSvaret as omForesporslene } from './foresporsler';
  import { svarEtter, svarISkjemaet } from './innsigelser';
  import Svarhistorikk from './Svarhistorikk.svelte';
  import { foresporselsvalg, FRISTEN_I_BLANKETTEN } from '#lib/kjernesak/fristsvar.ts';
  import { haerdet } from './tekster';
  import Fristoversikt from './Fristoversikt.svelte';
  import Knapp from './Knapp.svelte';
  import Melding from './Melding.svelte';
  import Tomtspor from './Tomtspor.svelte';
  import Varselblokk from './Varselblokk.svelte';
  import Vederlagsoversikt from './Vederlagsoversikt.svelte';
  import { vederlagetIAksepten } from './akseptvirkning';
  import { aksepten, foresporselen, trekket as trekkingen } from './kommandoer';
  import { fokuser } from './mangler';
  import { sendeflyt, type Sendesteg } from './sendeflyt.svelte';
  import { medietreff, SMAL } from './medie.svelte';
  import {
    betegnelsene,
    brevMedUtsagn,
    brevene,
    brevITraaden,
    ulesteBrev,
    fristtabellen,
    handlingerISporet,
    innleggSomViserTil,
    paaberopteVarsler,
    kunnskapsdatoerTilbudt,
    leveringene,
    vedleggsleveringene,
    type Brevet,
    type Sideprops,
  } from './lesing';
  import {
    BREVTYPER,
    VARSELBREVET,
    VARSELHENVISNING,
    FRISTEN,
    HANDLINGENE,
    FORESPORSELEN,
    FORHOLDET,
    INNLEGGET,
    LEGG_TIL,
    STILLING,
    TOMT_SPOR,
    TRAADEN,
    TIDLIGERE_SVAR,
    TREKKET,
    VARSELSVARET,
    VARSLENE,
    ukjentHandling,
    varselet,
  } from './tekster';
  import { enighetslinjer } from './tidligeresvar';

  /** Siden for hvert spor, med samme props (#1997). */
  const SIDENE: Record<Spor, Component<Sideprops>> = {
    forhold: Forholdsoversikt,
    vederlag: Vederlagsoversikt,
    frist: Fristoversikt,
  };
  /** Raden for forsering etter punkt 33.8, som ikke er en handling i kjernen (U-6 i BF-45, OV-U2). */
  const FORSERING = 'forsering:frist';
  import { varseletIBrevet } from './varselbrevet';

  let {
    kjernesak,
    u,
    spor,
    skjemaene,
    onvelg,
    oninnlegg,
    onspor,
    utkast,
    godkjenning,
    venterISpor = [],
    historikk,
    onkorriger,
    onkunnskapsdato,
    onakseptbrev,
    ontrekkbrev,
    onforesporselbrev,
    foresporselsutkast = $bindable(null),
    onpaanytt,
    onikkeisaken,
    nySak,
    sakslenke,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    spor: Spor;
    /** Nøklene kalleren åpner et skjema for med `onvelg`, som `svare:vederlag`. */
    skjemaene: string[];
    /** Brukeren valgte en brevtype i menyen, som `svare:vederlag`. */
    onvelg: (noekkel: string) => void;
    oninnlegg?: (brev: string) => void;
    /** Brukeren valgte et annet spor på siden for forholdet. */
    onspor?: (spor: Spor) => void;
    /** Utkastene som kan fortsettes fra oversikten. */
    utkast?: Snippet;
    /** Kortene om brev til godkjenning, øverst (U-15 i BF-56). */
    godkjenning?: Snippet;
    /** Sporene med et svar som venter på godkjenning. Nye svar i dem tilbys ikke så lenge (U-15 i BF-56). */
    venterISpor?: readonly Spor[];
    /** Historikken for godkjenningen, under brevene (U-26 i BF-56). */
    historikk?: Snippet;
    /** Lenken til skjemaet for ny sak, når TE kan sende en ny versjon av påberopelsen (BF-10 U-2). */
    nySak?: string;
    /** TE velger «Korriger datoen» ved opplysningen (U-1 i BF-02A). */
    onkorriger?: (opplysning: string) => void;
    /** TE oppgir eller endrer kunnskapsdatoen for varselet etter § 34.1.3 (BF-48). */
    onkunnskapsdato?: (varselet: string) => void;
    /** Aksepten til brevkontrollen, med virkningen slik kjernen regner den. */
    onakseptbrev: (k: TilBrevkontrollen) => void;
    /** Trekket til brevkontrollen, med det som trekkes (KA-U51, KA-U97, #2013). */
    ontrekkbrev: (k: TilBrevkontrollen & { kanIkkeGjoeresOm: true }) => void;
    /** Byggherrens forespørsel etter punkt 33.6.2 til brevkontrollen (U-2 i BF-47). */
    onforesporselbrev: (k: TilBrevkontrollen) => void;
    /** Forespørselen om dager mens byggherren skriver den, ellers `null`. */
    foresporselsutkast?: { gjelder: string; begrunnelse: string } | null;
    /** Parten legger dokumentasjonen fra egen side til på nytt med valget (U-12 i BF-49). */
    onpaanytt?: (b: Brevet) => void;
    /** Parten retter bort et dokument fra egen side som ikke hører til saken (OV-U150 punkt 2). */
    onikkeisaken?: (b: Brevet) => void;
    /** Lenken til en annen sak i prosjektet, som en forlengelse av en frist står i (BF-45 U-5). */
    sakslenke?: (sakId: string) => string;
  } = $props();
  /** Med det som er falt bort (OV-U144). Handlingene leser `u`. */
  const saken = $derived(slikDenVises(u));
  const uid = $props.id();

  const part = $derived(kjernesak.part as Part);
  const alleBrev = $derived(brevene(u));
  const sporbrev = $derived(alleBrev.filter((b) => b.spor.includes(spor)));
  // Et dokument kan velges før noen har vist til det i et brev. Da har handlingen
  // ennå ikke noe spor i utledningen. Finn raden via samme kilde som skjemaet.
  const foresporselsbrev = $derived(
    new Map(foresporselsvalg(u).map(({ valg }) => [valg.element, valg.hendelse]))
  );
  const tilbudte = $derived(
    kjernesak.tilbudte
      .map(skjemahandling)
      .map((h) =>
        h.type === 'svare_paa_foresporsel' && h.gjelder && foresporselsbrev.has(h.gjelder)
          ? { ...h, spor: 'frist' as const }
          : h
      )
  );
  const iSporet = $derived(
    handlingerISporet(
      tilbudte.filter(
        (h) => !(venterISpor.includes(spor) && ['svare', 'revidere'].includes(h.type))
      ),
      spor
    )
  );
  const noekler = $derived(iSporet.map((h) => h.noekkel));
  const handlingen = (n: string) => iSporet.find((h) => h.noekkel === n);
  const svaret = $derived(saken.spor[spor].gjeldendeSvar);
  const kanGodta = $derived(svaret !== null && noekler.includes(`godta:${spor}`));
  const svarbrevet = $derived(svaret ? sporbrev.find((b) => b.id === svaret.dokument) : undefined);
  const Side = $derived(SIDENE[spor]);
  const betegnelser = $derived(betegnelsene(kjernesak.saksbilde));
  // Vederlaget eller fristen uten varsel eller krav fra TE (OV-U125, U-1 i BF-51).
  const tomt = $derived(spor !== 'forhold' && betegnelser[spor] === 'ingen_varsel_eller_krav');
  const fristtabell = $derived(fristtabellen(kjernesak, sakslenke));
  const levering = $derived(leveringene(kjernesak.sak?.leveringsoppdrag ?? []));
  const vedleggslevering = $derived(vedleggsleveringene(kjernesak.sak?.leveringsoppdrag ?? []));
  // Under 1181 px står brevet i raden i tråden, og ellers i høyre kolonne (U-16 i BF-44).
  const smalt = medietreff(SMAL);
  const smal = $derived(smalt.treff);
  // Før brukeren velger et brev, viser høyre kolonne brevet som venter på parten: det handlingen
  // står ved. Uten det viser den det nyeste brevet med tekst i tråden (system.md, «Kompakte rader»).
  let lest = $state<string | null>(null);
  // Pilene over arket går gjennom alle oppføringene i tråden som vises (U-16 i BF-49).
  const lesbare = $derived(brevITraaden(alleBrev, spor));
  const kanSendeInnlegg = $derived(
    kjernesak.handlinger.includes('sende_innlegg') && skjemaene.includes('sende_innlegg')
  );
  const visesId = $derived.by(() => {
    if (lest !== null || smal) return lest;
    const medTekst = lesbare.filter((b) => b.avsnitt !== null);
    return (medTekst.find((b) => b.id === handlingVed) ?? medTekst.at(-1))?.id ?? null;
  });
  const valgtBrev = $derived(alleBrev.find((b) => b.id === visesId));
  const visesBrev = $derived(valgtBrev);
  let oeverst = $state.raw<Snippet<[Brevet]>>();
  let verktoy = $state.raw<Snippet<[Brevet]>>();
  const uleste = $derived(
    new Set(ulesteBrev(alleBrev, part, kjernesak.lesteBrev).map((b) => b.id))
  );
  let lesefeil = $state<string | null>(null);

  async function registrerLesing(id: string) {
    lesefeil = null;
    if (!(await kjernesak.merkBrevLest(id))) lesefeil = id;
  }

  $effect(() => {
    const id = valgtBrev?.id;
    untrack(() => {
      if (id && uleste.has(id)) void registrerLesing(id);
    });
  });
  // Svaret på byggherrens forespørsel etter punkt 33.6.2 står ved forespørselen (U-6 i BF-45).
  const foresporsler = $derived(iSporet.filter((h) => h.type === 'svare_paa_foresporsel'));
  const foresporsel = $derived(foresporsler.length === 1 && !kanGodta ? foresporsler[0] : null);
  // Svaret på et varsel som står alene, står ved varselet (G-9 i BF-14, VS-U79).
  const varselhjemmel = (h: TilbudtHandling | undefined) =>
    h?.gjelder && (h.type === 'svare' || h.type === 'revidere')
      ? hjemmelenForVarselet(u, h.gjelder, h.hjemmel)
      : null;
  // M-5 i BF-37: varslene i et brev med flere varsler besvares i ett svar, med handlingen for det
  // første varselet i brevet (`varsleneIBrevet`). De andre står ikke for seg.
  // Handlingene for varslene i et slikt brev, og om handlingen åpner svaret.
  const brevsvarene = $derived(
    iSporet.flatMap((h) => {
      const iBrevet =
        h.type === 'svare' && h.gjelder ? varsleneIBrevet(u, kjernesak.tilbudte, h.gjelder) : null;
      return iBrevet ? [{ noekkel: h.noekkel, aapner: iBrevet[0]!.id === h.gjelder }] : [];
    })
  );
  const iSammeSvar = (n: string) => brevsvarene.some((x) => x.noekkel === n && !x.aapner);
  const varselsvarene = $derived(
    iSporet.filter((h) => h.type === 'svare' && varselhjemmel(h) && !iSammeSvar(h.noekkel))
  );
  // Et svar uten skjema står ved varselet som en vanlig knapp, også det første.
  const svarPaaVarselet = $derived(
    varselsvarene.find((h) => skjemaene.includes(h.noekkel)) ?? null
  );
  // Primærhandlingen er svaret på motpartens siste brev når kjernen tilbyr det, og etter
  // byggherrens svar TEs nye versjon (oppdragsgiver 06.11, #1649).
  const primaer = $derived(
    noekler.includes(`svare:${spor}`)
      ? `svare:${spor}`
      : foresporsel
        ? foresporsel.noekkel
        : svarPaaVarselet
          ? svarPaaVarselet.noekkel
          : (kanGodta || tomt) && noekler.includes(`krav:${spor}`)
            ? `krav:${spor}`
            : null
  );
  // Varslene totalentreprenøren kan sende i vederlaget og fristen står i blokken under tidslinja,
  // ikke i kortet «Det du kan gjøre nå» (U-1, U-4, U-6 og U-8 i BF-52, U-1 i BF-51).
  const iBlokken = $derived(
    iSporet.flatMap((h) =>
      h.type === 'sende_varsel' &&
      h.hjemmel !== null &&
      h.hjemmel !== '33.6.1' &&
      (h.hjemmel === '33.4' || erVederlagsvarselhjemmel(h.hjemmel))
        ? [{ noekkel: h.noekkel, hjemmel: h.hjemmel }]
        : []
    )
  );
  // Aksepten, trekket og forespørselen åpnes her.
  const kanTrekke = $derived(noekler.includes(`trekke:${spor}`));
  const beOmDagene = $derived(iSporet.find((h) => h.type === 'sende_foresporsel')?.noekkel ?? null);
  const bygget = $derived([
    FORSERING,
    ...(kanGodta ? [`godta:${spor}`] : []),
    ...(kanTrekke ? [`trekke:${spor}`] : []),
    ...(beOmDagene ? [beOmDagene] : []),
    ...skjemaene,
  ]);
  const primaerBygget = $derived(!!primaer && bygget.includes(primaer));
  let primaerIkkeBygget = $state(false);
  // Korrigeringen av datoen står ved datoen i brevtråden, ikke i lista (U-1 i BF-02A, #1615).
  const korrigerbare = $derived(
    kjernesak.tilbudte.flatMap((h) => (h.type === 'korrigere' && h.gjelder ? [h.gjelder] : []))
  );
  // Datoen etter § 34.1.3 oppgis ved varselet i brevtråden, ikke i lista (U-4 i BF-48).
  const datovarslene = $derived(kunnskapsdatoerTilbudt(kjernesak.tilbudte));
  const menyvalg = $derived(
    iSporet
      .filter(
        (h) =>
          h.noekkel !== primaer &&
          !iSammeSvar(h.noekkel) &&
          !iBlokken.some((v) => v.noekkel === h.noekkel) &&
          h.type !== 'korrigere' &&
          h.type !== 'oppgi_kunnskapsdato'
      )
      .map((h) => h.noekkel)
  );
  // Handlingen står ved brevet den svarer på: kravet når parten kan svare, ellers svaret (U-16).
  // Byggherrens nye svar står ved byggherrens svar, når det ikke er noe annet å svare på (U-16).
  const revidere = $derived(
    !primaer && !kanGodta && svarbrevet && noekler.includes(`revidere:${spor}`)
      ? `revidere:${spor}`
      : null
  );
  /** Teksten, linja under og brevet handlingen står ved, for én type handling. */
  interface Omtale {
    /** Teksten på knappen eller raden; uten den gjelder teksten i `BREVTYPER`. */
    tekst?: (noekkel: string) => string | null;
    /** Hva handlingen gjør med saken. */
    linje?: (noekkel: string) => string | null;
    /** Brevet handlingen står ved når den er primærhandlingen. */
    ved?: () => string | null;
    /** Handlingen står nederst, alene, og ikke ved et brev (oppdragsgiver 27.11 i #2477). */
    nederst?: true;
  }
  // Påberopelsen kan bygge på flere varsler, og hvert av dem har sin handling.
  const gjelderVarselet = (n: string) => {
    const det = varseletIBrevet(u, handlingen(n)!.gjelder!);
    if (!det) return null;
    return det.hjemmel
      ? VARSELBREVET.gjelderEtter(det.hjemmel, det.varselet)
      : VARSELBREVET.gjelder(det.varselet);
  };
  const kravbrevet = () => u.spor[spor].gjeldendeKrav?.dokument ?? null;
  const vedSvaret = () => svarbrevet?.id ?? null;
  // Handlingene etter type (`TilbudtHandling.type`), og forseringen, som ikke er en handling i
  // kjernen (#2000). Et varsel med hjemmel har teksten fra `varselet`. Det første kravet i sporet
  // heter etter kravet, også i et spor med varsel (U-1 i BF-51).
  const OMTALE: Record<string, Omtale> = {
    godta: {
      tekst: () => HANDLINGENE.godta(avslag),
      ved: vedSvaret,
    },
    svare: {
      tekst: () =>
        spor !== 'forhold'
          ? null
          : u.spor.forhold.krav.length > 1
            ? FORHOLDET.svarNyVersjon
            : FORHOLDET.svar,
      ved: () =>
        primaer === svarPaaVarselet?.noekkel
          ? (brevMedUtsagn(u, svarPaaVarselet!.gjelder!)?.id ?? null)
          : kravbrevet(),
    },
    krav: {
      tekst: () =>
        spor === 'forhold'
          ? FORHOLDET.oppdater
          : kanGodta
            ? HANDLINGENE.revidertKrav
            : nesteKravErDetFoerste(u, spor)
              ? TOMT_SPOR.sendKrav(spor)
              : null,
      ved: vedSvaret,
    },
    revidere: {
      ved: vedSvaret,
    },
    trekke: {
      nederst: true,
      tekst: () => (spor === 'forhold' ? FORHOLDET.trekk : null),
      linje: () =>
        spor === 'forhold'
          ? HANDLINGENE.virkning.trekkForholdet
          : svaret
            ? HANDLINGENE.virkning.trekkKravetEtterSvar
            : null,
    },
    bytte_varsel: {
      tekst: (n) => {
        const varselet = handlingen(n)!.gjelder!;
        const poster = kravposteneMedVarselet(u, varselet);
        const hjemmel = kjentKravvarsel(u, varselet)?.hjemmel;
        return poster.length && hjemmel && erVederlagsvarselhjemmel(hjemmel)
          ? VARSELBREVET.bytt(
              hjemmel,
              poster.map((p) => p.betegnelse)
            )
          : null;
      },
      linje: gjelderVarselet,
    },
    vise_til_varsel: {
      tekst: () => (spor === 'frist' ? VARSELHENVISNING.visTilFrist : null),
    },
    rette_varseldato: {
      tekst: (n) => {
        const det = varseletIBrevet(u, handlingen(n)!.gjelder!);
        return det?.hjemmel
          ? VARSELBREVET.rettDatoen(det.hjemmel, det.gjelder, det.varselet)
          : null;
      },
      linje: gjelderVarselet,
    },
    svare_paa_foresporsel: {
      tekst: () => FRISTEN.svarPaaForesporsel,
      ved: () => (foresporsel ? utsagnsbrevet(foresporsel.gjelder) : null),
    },
    forsering: { linje: () => FRISTEN.forseringLinje },
  };
  const omtalen = (n: string): Omtale | undefined =>
    OMTALE[n === FORSERING ? 'forsering' : (handlingen(n)?.type ?? '')];

  const handlingVed = $derived.by(() => {
    const n = primaer ?? (kanGodta ? `godta:${spor}` : revidere);
    return n ? (omtalen(n)?.ved?.() ?? null) : null;
  });
  // Svaret på hvert varsel som står alene, står ved brevet med varselet (U-16 i BF-44,
  // oppdragsgiver 25.11 i #2360). Det første er primærhandlingen når saken ikke har annet.
  const iTraaden = $derived(new Set(brevITraaden(alleBrev, spor).map((b) => b.id)));
  const varselVed = $derived.by(() => {
    const ved: Record<string, string[]> = {};
    // Et svar uten skjema står ved varselet med de andre handlingene ved brevet (`andreVed`).
    for (const h of varselsvarene) {
      if (h.noekkel === primaer || !bygget.includes(h.noekkel)) continue;
      const b = brevMedUtsagn(u, h.gjelder!)?.id;
      if (b && iTraaden.has(b)) ved[b] = [...(ved[b] ?? []), h.noekkel];
    }
    return ved;
  });
  // D-13 og U-12 i BF-49: korrespondanse lagt til som dokumentasjon av egen side, som ikke er
  // rettet, kan legges til på nytt med valget (OV-U17).
  const kanRettes = $derived(
    new Set(
      u.dokumentene.flatMap((d) => (d.lagtTilAv === part && d.rettetAv === null ? [d.id] : []))
    )
  );
  const brevMedId = $derived(new Map(alleBrev.map((b) => [b.id, b])));
  // OV-U133: egen registrering som tråden viser i motpartens (OV-U132), rettes herfra.
  const egneVed = (b: Brevet): Brevet[] =>
    onpaanytt && u.forstaatt
      ? [b.id, ...b.ogsaaLagtTil.map((o) => o.id)].flatMap((id) =>
          kanRettes.has(id) ? (brevMedId.get(id) ?? []) : []
        )
      : [];
  const vedVarslene = $derived(Object.values(varselVed).flat());
  const godtaVedBrevet = $derived(kanGodta && handlingVed !== null);
  // FO-U11: Totalentreprenøren kan ha godtatt dagene alene.
  const forsering = $derived.by(() => {
    const krav = u.spor.frist.gjeldendeKrav;
    if (spor !== 'frist' || part !== 'TE' || !kjernesak.kontraktAktiv || !krav) return [];
    const antall = new Map(forserbareDager(u).map((f) => [f.gjelder, f.dager]));
    return innholdIFristen(krav).frister.flatMap(({ id, nummer, navn }) => {
      const n = antall.get(id);
      return n === undefined ? [] : [{ id, nummer: nummer ?? null, navn, dager: n }];
    });
  });
  let forseringVed = $state<string | null>(null);
  const viserForsering = $derived(forseringVed === svaret?.id);
  const resten = $derived([
    ...menyvalg.filter(
      (n) =>
        !(godtaVedBrevet && n === `godta:${spor}`) && n !== revidere && !vedVarslene.includes(n)
    ),
    ...(forsering.length ? [FORSERING] : []),
  ]);
  const utsagnsbrevet = (id: string | null | undefined) =>
    id ? (foresporselsbrev.get(id) ?? brevMedUtsagn(u, id)?.id ?? null) : null;
  /** Brevet handlingen gjelder, eller `null` når den ikke har et brev å stå ved. */
  function gjelderBrevet(n: string): string | null {
    if (n === FORSERING) return vedSvaret();
    const h = handlingen(n);
    // Byggherrens nye svar på et varsel står ved byggherrens forrige svar på det, som «Send nytt
    // svar» i sporet (U-16 i BF-44, VS-U96 punkt 33).
    if (h?.type === 'revidere' && h.gjelder) {
      const forrige = varseletSvaretPaa(u, h.gjelder, h.hjemmel)?.forrigeSvar;
      if (forrige) return utsagnsbrevet(forrige);
    }
    if (h?.gjelder) return utsagnsbrevet(h.gjelder);
    switch (h?.type) {
      case 'krav':
      case 'svare':
        return kravbrevet();
      case 'godta':
      case 'revidere':
        return vedSvaret();

      case 'sende_foresporsel':
        return kravbrevet() ?? utsagnsbrevet(u.spor.frist.varsler['33.4']?.id);
      default:
        return null;
    }
  }
  // Handlingen står ved brevet den gjelder, og bare trekket står nederst. En handling uten brev i
  // tråden står i kortet over (oppdragsgiver 27.11 i #2477).
  const trekket = $derived(resten.filter((n) => omtalen(n)?.nederst));
  const kanLeggeTil = $derived(
    kjernesak.handlinger.includes('registrere_brev') && skjemaene.includes('registrere_brev')
  );
  const plassert = $derived(
    resten
      .filter((n) => !trekket.includes(n))
      .map((n) => {
        const b = gjelderBrevet(n);
        return { n, ved: b && iTraaden.has(b) ? b : null };
      })
  );
  // Det første kravet om vederlagsjustering eller fristforlengelse, uten brev å stå ved, står
  // stiplet øverst i tråden som forslag til neste brev etter varselet (oppdragsgiver 03.12 i #2610
  // og #2626). Har byggherren bedt om dagene, er svaret på forespørselen neste brev (U-9 i BF-45).
  // Etter et krav som er trukket eller falt bort, er et nytt krav ikke neste brev, og det og
  // varslene står nederst.
  const faltBort = $derived(spor !== 'forhold' && bortfalletISporet(u, spor) !== null);
  const kravforslag = $derived(
    spor !== 'forhold' &&
      !foresporsler.length &&
      iTraaden.size > 0 &&
      nesteKravErDetFoerste(u, spor) &&
      !faltBort &&
      plassert.some((p) => p.n === `krav:${spor}` && p.ved === null)
      ? `krav:${spor}`
      : null
  );
  const utenBrev = $derived(
    plassert.flatMap((p) => (p.ved === null && p.n !== kravforslag ? [p.n] : []))
  );
  const andreVed = $derived.by(() => {
    const ved: Record<string, string[]> = {};
    for (const p of plassert) if (p.ved !== null) ved[p.ved] = [...(ved[p.ved] ?? []), p.n];
    return ved;
  });
  // #2860: tråden på siden for forholdet viser hele saken. Et krav, varsel eller en forespørsel i
  // vederlaget eller fristen som parten skal svare på, får lenken til siden der svaret sendes, ved
  // det samme brevet som svaret står ved på den siden.
  const svaresPaaSiden = $derived.by(() => {
    const ved: Record<string, Kravspor[]> = {};
    if (spor !== 'forhold' || !onspor) return ved;
    for (const s of KRAVSPOR)
      for (const h of handlingerISporet(tilbudte, s)) {
        if (h.type !== 'svare' && h.type !== 'svare_paa_foresporsel') continue;
        if (h.type === 'svare' && venterISpor.includes(s)) continue;
        const b = h.gjelder
          ? utsagnsbrevet(h.gjelder)
          : h.type === 'svare'
            ? u.spor[s].gjeldendeKrav?.dokument
            : null;
        if (b && iTraaden.has(b) && !ved[b]?.includes(s)) ved[b] = [...(ved[b] ?? []), s];
      }
    return ved;
  });
  let valgtVedBrevet = $state<string | null>(null);
  const handlingerVed = $derived([
    ...new Set([
      ...(handlingVed === null ? [] : [handlingVed]),
      ...Object.keys(varselVed),
      ...Object.keys(andreVed),
      ...Object.keys(svaresPaaSiden),
    ]),
  ]);
  const avslag = $derived(
    svaret?.standpunkter.some((s) => s.art === 'forhold' && s.resultat === 'avslaatt') ?? false
  );

  async function lesBrevet(id: string, beholdFokus = false) {
    const brev = alleBrev.find((b) => b.id === id);
    if (!brev) return;
    // I raden lukker knappen brevet igjen. I høyre kolonne blir knappen teksten «Vises til
    // høyre», så fokus går til brevet.
    if (smal && visesId === id && !beholdFokus) {
      lest = null;
      return;
    }
    lest = id;
    if (beholdFokus) return;
    await fokuser(() =>
      smal ? null : document.querySelector<HTMLElement>(`[data-brevpanel="${id}"]`)
    );
  }

  /** Meldingen i raden åpner brevet og setter fokus på datohandlingen over det (#3087). */
  async function tilDatohandlingen(id: string) {
    lest = id;
    await fokuser(() => document.querySelector<HTMLElement>(`[data-datohandling="${id}"]`));
  }

  const flyt = sendeflyt(() => kjernesak, `${uid}-hindring`);

  const akseptkommando = $derived(
    kanGodta && svaret ? aksepten(spor, svaret.id, kjernesak.regelversjon) : null
  );
  const paaberopt = $derived(svaret && spor !== 'vederlag' ? paaberopteVarsler(svaret) : []);
  // Virkningen av aksepten slik kjernen regner den, av svaret slik det ble sendt (KA-U10, MM-U50).
  const enighet = $derived(
    akseptkommando ? (kjernesak.forhaandsvist(akseptkommando)?.spor[spor].enighet ?? null) : null
  );

  /** Teksten for et varsel med hjemmelen, og ellers teksten i `OMTALE`. */
  function innsigelsestekst(n: string): string | null {
    const h = handlingen(n);
    if (brevsvarene.some((x) => x.noekkel === n && x.aapner)) return VARSELSVARET.svarPaaFlere;
    const v = varselhjemmel(h);
    if (v) return h!.type === 'svare' ? VARSELSVARET.svar(v) : VARSELSVARET.nyttSvar(v);
    if (h?.hjemmel) return varselet(h.type, h.hjemmel);
    return omtalen(n)?.tekst?.(n) ?? null;
  }

  /** Teksten på knappen for handlingen, som i lista (`Brevtyper`). */
  const knappetekst = (n: string): string =>
    innsigelsestekst(n) ??
    BREVTYPER.find((b) => b.type === (n === FORSERING ? 'forsering' : handlingen(n)?.type))
      ?.tekst ??
    ukjentHandling(n);

  /** Linja under handlingen: hva den gjør med saken. */
  const virkningen = (n: string): string | null => omtalen(n)?.linje?.(n) ?? null;

  /**
   * Hva aksepten av svaret på forholdet gjør med saken og kravene i den, lest av saken slik den blir
   * (VS-U146 punkt 12 og 20).
   */
  function saksvirkningen(kommando: Record<string, unknown>): string[] {
    const etter = kjernesak.forhaandsvist(kommando);
    if (!etter) return [];
    const medKrav = KRAVSPOR.some((s) => u.spor[s].gjeldendeKrav && !etter.spor[s].gjeldendeKrav);
    if (avsluttetAvTe(etter)) return [STILLING.avslutterSaken(medKrav)];
    return paaberopt.length ? [STILLING.innsigelsen(medKrav)] : [];
  }

  /**
   * Det aksepten omfatter, og beløpet og vilkåret kjernen regner ut, av svaret slik det ble sendt.
   * Sendes aksepten etter akseptfristen, står det sist (U-4 i BF-46).
   */
  function akseptensVirkning(kommando: Record<string, unknown>): string[] {
    if (!svarbrevet) return [];
    const oversittet = kjernesak.akseptfristenAkseptenOversitter(kommando, spor);
    return [
      ...(spor === 'frist' && svaret
        ? omForesporslene(
            u,
            svaret,
            kjernesak.visning?.spor.frist.foresporsler ?? [],
            alleBrev,
            levering
          )
        : []),
      ...paaberopt.map(({ hjemmel, mener }) =>
        spor === 'forhold'
          ? STILLING.omfatterForholdet(mener)
          : STILLING.omfatter(hjemmel, spor, mener)
      ),
      ...vederlagetIAksepten(u, enighet, saken.spor[spor].krav, svarbrevet),
      ...(spor === 'frist' && enighet && enighetenErBetinget(u, enighet) ? [STILLING.vilkaar] : []),
      ...(spor === 'forhold' ? saksvirkningen(kommando) : []),
      STILLING.kilde(svarbrevet),
      STILLING.heleSvaret(svarbrevet),
      ...(oversittet ? [STILLING.etterAkseptfristen(oversittet)] : []),
      // S-2 i #2014 (OV-U110, HF-U29 punkt 8): enigheten om et eldre svar, og om svaret stemmer med den.
      ...enighetslinjer(
        u,
        spor,
        kjernesak.visning?.spor[spor].enigheterOmEldreSvar ?? [],
        TIDLIGERE_SVAR.svaretDuGodtar,
        (e) => e.gjeldendeSvar !== null
      ).map((l) => l.join(' ')),
    ];
  }

  /** Hindringen for aksepten, trekket eller forespørselen, som knappen som åpner den, viser til. */
  let hindretHandling = $state<string | null>(null);
  /** Hindringen står ved knappen den gjelder, når en av `handlinger` er den. */
  const hindret = (handlinger: readonly string[]) =>
    !!flyt.hindring && !!hindretHandling && handlinger.includes(hindretHandling);
  const hindringFor = (n: string) =>
    n === hindretHandling && flyt.hindring ? flyt.hindringId : undefined;

  /** Brevet med det gjeldende kravet i sporet `s`, når det har et brev. */
  const gjeldendeKravbrev = (s: Spor) => {
    const id = u.spor[s].gjeldendeKrav?.dokument;
    return id ? (brevMedId.get(id) ?? null) : null;
  };

  /**
   * Det trekket omfatter (KA-U97, KA-U51 punkt 2 og 4, T-6 i BF-08).
   */
  function trekketsVirkning(): string[] {
    if (spor === 'forhold') {
      const krav = (['vederlag', 'frist'] as const).flatMap((s) =>
        u.spor[s].gjeldendeKrav
          ? [{ spor: s, brev: gjeldendeKravbrev(s), besvart: !!u.spor[s].gjeldendeSvar }]
          : []
      );
      return [
        TREKKET.paaberopelsen(gjeldendeKravbrev('forhold')),
        ...(krav.length ? [TREKKET.ogKravene(krav)] : []),
        TREKKET.endelig(true),
      ];
    }
    return [
      TREKKET.kravet(spor, gjeldendeKravbrev(spor)),
      ...(svaret ? [TREKKET.heleKravet] : []),
      TREKKET.endelig(false),
    ];
  }

  /** En handling uten felt går rett til brevkontrollen, og hindringen står ved knappen `n`. */
  function tilBrevet(
    n: string,
    kommando: Record<string, unknown>,
    kanIkkeLages: string,
    tilBrevkontrollen: Sendesteg['tilBrevkontrollen']
  ) {
    hindretHandling = n;
    void flyt.send({ mangler: null, kommando, kanIkkeLages, tilBrevkontrollen });
  }

  function seTrekket() {
    const kommando = trekkingen(spor);
    tilBrevet(`trekke:${spor}`, kommando, TREKKET.kanIkkeLages, (brevet) =>
      ontrekkbrev({ kommando, ...brevet, virkninger: trekketsVirkning(), kanIkkeGjoeresOm: true })
    );
  }

  let gjelderFelt = $state<HTMLTextAreaElement | null>(null);
  // VS-U181: svarene om varselet om forholdet og om fristen, som byggherren kan vise til.
  const svarene = $derived.by(() => {
    if (!foresporselsutkast) return [];
    const alle = svarISkjemaet(u);
    return (['32.2', '33.4', '33.6.2', '33.6.1'] as const)
      .map((hjemmel) => ({ hjemmel, svar: svarEtter(alle, hjemmel) }))
      .filter((x) => x.svar.length);
  });
  let forsoekt = $state(false);
  function seForesporselen(n: string) {
    if (!foresporselsutkast) return;
    const { gjelder, begrunnelse } = foresporselsutkast;
    forsoekt = true;
    if (!gjelder.trim()) {
      gjelderFelt?.focus();
      return;
    }
    const kommando = foresporselen(gjelder, begrunnelse);
    tilBrevet(n, kommando, FORESPORSELEN.kanIkkeLages, (brevet) =>
      onforesporselbrev({
        kommando,
        ...brevet,
        virkninger: [FORESPORSELEN.svar, haerdet(FRISTEN_I_BLANKETTEN.foerKravet)],
      })
    );
  }

  function velg(n: string) {
    if (n === FORSERING) {
      forseringVed = viserForsering ? null : (svaret?.id ?? null);
      return;
    }
    flyt.kontroller(null);
    if (n === `godta:${spor}`) seAksepten();
    else if (n === `trekke:${spor}`) seTrekket();
    else if (n === beOmDagene) {
      foresporselsutkast ??= { gjelder: '', begrunnelse: '' };
      void fokuser(() => gjelderFelt);
    } else onvelg(n);
  }

  function seAksepten() {
    const kommando = akseptkommando!;
    tilBrevet(`godta:${spor}`, kommando, STILLING.godta, (brevet) => {
      // D-8 i BF-03: innleggene som viser til svaret, uten tolkning.
      const innlegg = svarbrevet ? innleggSomViserTil(alleBrev, svarbrevet.id) : [];
      onakseptbrev({
        kommando,
        ...brevet,
        virkninger: [
          ...akseptensVirkning(kommando),
          ...(innlegg.length ? [INNLEGGET.leserBareStandpunktene(innlegg.length)] : []),
        ],
        innleggene:
          svarbrevet && innlegg.length
            ? {
                tittel: INNLEGGET.iAksepten(svarbrevet),
                rader: innlegg.map(INNLEGGET.innleggsrad),
              }
            : null,
      });
    });
  }
</script>

{#snippet foresporselsskjema(handlinger: string[])}
  {#if foresporselsutkast && beOmDagene && handlinger.includes(beOmDagene)}
    {@const handling = beOmDagene}
    {@const utkast = foresporselsutkast}
    <div class="foresporsel">
      <Tekstomraade
        id={`${uid}-gjelder`}
        etikett={FORESPORSELEN.gjelder}
        hjelp={haerdet(FRISTEN_I_BLANKETTEN.foerKravet)}
        paakrevd
        bind:felt={gjelderFelt}
        bind:verdi={utkast.gjelder}
        feil={forsoekt && !utkast.gjelder.trim() ? FORESPORSELEN.mangler : null}
      />
      {#each svarene as { hjemmel, svar } (hjemmel)}
        <Svarhistorikk
          id={`${uid}-foer-${hjemmel}`}
          tidligere={svar}
          felt={{
            id: `${uid}-begrunnelse`,
            tekst: utkast.begrunnelse,
            skriv: (tekst) => (utkast.begrunnelse = tekst),
          }}
          innsigelse
          flereBestemmelser
        />
      {/each}
      <Tekstomraade
        id={`${uid}-begrunnelse`}
        etikett={FORESPORSELEN.begrunnelse}
        hjelp={FORESPORSELEN.begrunnelseHjelp}
        valgfri
        bind:verdi={utkast.begrunnelse}
      />
      <div class="knapper">
        <Knapp onclick={() => seForesporselen(handling)} aria-describedby={hindringFor(handling)}
          >{FORESPORSELEN.visBrev}</Knapp
        >
        <Knapp
          variant="lenke"
          onclick={() => {
            foresporselsutkast = null;
            forsoekt = false;
            flyt.kontroller(null);
          }}>{FORESPORSELEN.avbryt}</Knapp
        >
      </div>
    </div>
  {/if}
{/snippet}

{#snippet meny(handlinger: string[])}
  <Brevtyper
    {handlinger}
    {bygget}
    tekstFor={innsigelsestekst}
    beskrivelseFor={virkningen}
    beskrevetAv={hindringFor}
    onvelg={velg}
  />
  {@render foresporselsskjema(handlinger)}
  {#if hindret(handlinger)}{@render hindringen()}{/if}
{/snippet}

{#snippet primaerknapp(p: string)}
  {@const tekst =
    innsigelsestekst(p) ?? BREVTYPER.find((b) => b.type === handlingen(p)!.type)!.tekst}
  <!-- «Oppdater kravet» og «Godta svaret» har lik vekt ved svaret (oppdragsgiver 18.12, #3087). -->
  <Knapp
    variant={utkast || godkjenning || (godtaVedBrevet && p === `krav:${spor}`)
      ? 'sekundaer'
      : 'primaer'}
    onclick={() => (primaerBygget ? velg(p) : (primaerIkkeBygget = true))}>{tekst}</Knapp
  >
{/snippet}

{#snippet ikkeBygget()}
  {#if (primaer && !primaerBygget) || (revidere && !bygget.includes(revidere))}
    <!-- Den levende regionen står fra start, så teksten leses opp når den kommer (#1636). -->
    <p class="dempet" role="status">{primaerIkkeBygget ? HANDLINGENE.ikkeBygget : ''}</p>
  {/if}
{/snippet}

{#snippet nySaklenke()}
  {#if nySak}
    <!-- Under handlingene, ikke blant dem: de gjelder denne saken, og lenken starter en annen. -->
    <p class="annen">
      {FORHOLDET.annen}
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
      <a href={nySak} target="_blank" rel="noopener"
        >{FORHOLDET.annenLenke}<ArrowRight size={16} aria-hidden="true" /><span
          class="visually-hidden">{FORHOLDET.nyFane}</span
        ></a
      >
    </p>
  {/if}
{/snippet}

<!-- Handlingen står ved brevet den svarer på (U-16 i BF-44). -->
<!-- `ved` er brevet handlingene står ved, så svarene på varslene i det står i samme gruppe. -->
{#snippet vedBrevet(ved: string | null = null)}
  {#if primaer || godtaVedBrevet || ved || revidere}<div class="knapper">
      {#if primaer && (ved || !handlingVed)}{@render primaerknapp(primaer)}{/if}
      {#if godtaVedBrevet}
        <Knapp onclick={() => velg(`godta:${spor}`)} aria-describedby={hindringFor(`godta:${spor}`)}
          >{HANDLINGENE.godta(avslag)}</Knapp
        >
      {/if}
      {#if ved}{@render varselknapper(ved)}{/if}
      {#if revidere}
        {@const r = revidere}
        <!-- Kantstilt med linja under og i samme størrelse, som i prototypene (#2000). -->
        <Knapp
          variant="lenke"
          kompakt
          onclick={() => (bygget.includes(r) ? velg(r) : (primaerIkkeBygget = true))}
          >{innsigelsestekst(r) ?? BREVTYPER.find((b) => b.type === 'revidere')!.tekst}</Knapp
        >
      {/if}
    </div>{/if}
  {@render ikkeBygget()}
  {#if ved === null && utenBrev.length}{@render meny(utenBrev)}{/if}
  {#if godtaVedBrevet && hindret([`godta:${spor}`])}{@render hindringen()}{/if}
{/snippet}

{#snippet hindringen()}
  <Melding art="feil" levende={false} id={flyt.hindringId} tabindex="-1">{flyt.hindring}</Melding>
{/snippet}

<!-- Et spor uten varsel eller krav har betegnelsen og handlingene i hodet (U-2 i BF-51). -->
{#snippet tomtHode()}
  {#if spor !== 'forhold'}<Tomtspor
      {u}
      {spor}
      handlinger={(primaer && !handlingVed) || utenBrev.length ? vedBrevet : undefined}
    />{/if}
{/snippet}

<!-- Handlingene ved brevet `id`: primærhandlingen og svaret på varselet i brevet. -->
{#snippet vedBrevene(id: string)}
  {#if id === handlingVed}{@render vedBrevet(id)}
  {:else if varselVed[id]?.length}<div class="knapper">{@render varselknapper(id)}</div>{/if}
  {#if andreVed[id]}{@render andreknapper(andreVed[id])}{/if}
  {#if svaresPaaSiden[id]}
    <div class="knapper lenker">
      {#each svaresPaaSiden[id] as s (s)}
        <Knapp variant="lenke" kompakt data-spor={s} onclick={() => onspor?.(s)}
          >{VARSLENE.iKravskjemaet.lenke(s)}</Knapp
        >
      {/each}
    </div>
  {/if}
{/snippet}

<!-- De andre handlingene ved brevet, etter primærhandlingen og svarene på varslene (#2477). Bare
     aksepten er en knapp, og resten er lenker (A, oppdragsgiver 03.12 i #2591). -->
{#snippet andreknapper(handlinger: string[])}
  <div class="knapper" class:lenker={!handlinger.some((n) => handlingen(n)?.type === 'godta')}>
    {#each handlinger as n (n)}
      {@const type = n === FORSERING ? 'forsering' : handlingen(n)?.type}
      <Knapp
        variant={type === 'godta' ? 'sekundaer' : 'lenke'}
        kompakt={type !== 'godta'}
        aria-expanded={n === FORSERING ? viserForsering : undefined}
        aria-describedby={hindringFor(n)}
        data-handling={n}
        onclick={() => (bygget.includes(n) ? velg(n) : (valgtVedBrevet = n))}
        >{knappetekst(n)}</Knapp
      >
    {/each}
  </div>
  {#if handlinger.includes(FORSERING)}
    <p class="dempet">
      {virkningen(FORSERING)}
    </p>
    <div class="dempet" role="status">
      {#if viserForsering}
        {#each forsering as f (f.id)}
          <p>{FRISTEN.forseringsdager(f, f.dager)}</p>
        {/each}
      {/if}
    </div>
  {/if}
  {#if handlinger.some((n) => !bygget.includes(n))}
    <!-- Den levende regionen står fra start, så teksten leses opp når den kommer (#1636). -->
    <p class="dempet" role="status">
      {#if valgtVedBrevet && handlinger.includes(valgtVedBrevet)}
        {HANDLINGENE.ikkeBygget}
      {/if}
    </p>
  {/if}
  {@render foresporselsskjema(handlinger)}
  {#if hindret(handlinger)}{@render hindringen()}{/if}
{/snippet}

{#snippet forslaget()}
  {#if kravforslag}{@render andreknapper([kravforslag])}{/if}
{/snippet}

{#snippet varselknapper(id: string)}
  <!-- Én primærknapp per brev (system.md), også når brevet har flere varsler (BF-37). -->
  {#each varselVed[id] ?? [] as n, i (n)}
    <Knapp
      variant={utkast || godkjenning || i > 0 || id === handlingVed ? 'sekundaer' : 'primaer'}
      onclick={() => velg(n)}>{innsigelsestekst(n)}</Knapp
    >
  {/each}
{/snippet}

{#snippet varselblokk()}
  <Varselblokk varsler={iBlokken} {bygget} onvelg={velg} />
{/snippet}

{#snippet lestBrevet(b: Brevet)}
  <Brevpanel
    brev={b}
    journal={kjernesak.journal}
    hentPdf={kjernesak.hentPdf}
    {registreringene}
    {verktoy}
    iRaden
  />
{/snippet}

<!-- Registreringene av korrespondanse lagt til, med rettingene ved det de retter (U-16 i BF-49). -->
{#snippet registreringene(b: Brevet, iRaden: boolean)}
  <Registreringene
    brev={b}
    saksbrev={alleBrev}
    {iRaden}
    {oeverst}
    {vedleggslevering}
    egne={egneVed(b)}
    {onpaanytt}
    onikkeisaken={kanLeggeTil ? onikkeisaken : undefined}
  />
{/snippet}

<!-- Lenkene i hodet til tråden (unntaket 26.11 i #1377). Innlegget viser til et brev i tråden,
     så lenken står når tråden har brev (U-2 i BF-03). -->
{#snippet traadlenkene()}
  {@const innlegg = kanSendeInnlegg && lesbare.length > 0}
  {@const korrespondanse = kanLeggeTil}
  {#if innlegg || korrespondanse}
    <span class="traadlenker">
      {#if innlegg}
        <Knapp variant="lenke" kompakt dempet onclick={() => onvelg('sende_innlegg')}>
          {INNLEGGET.send}
        </Knapp>
      {/if}
      {#if korrespondanse}
        <Knapp variant="lenke" kompakt dempet onclick={() => onvelg('registrere_brev')}>
          {LEGG_TIL.tittel}
        </Knapp>
      {/if}
    </span>
  {/if}
{/snippet}

<Arbeidsflate leser sporlesing>
  {#snippet hoved()}
    {@render godkjenning?.()}
    {@render utkast?.()}
    {#if lesefeil}
      {@const id = lesefeil}
      <Melding art="info"
        >{TRAADEN.lesefeil}
        <Knapp variant="lenke" onclick={() => registrerLesing(id)}>{TRAADEN.proevIgjen}</Knapp>
      </Melding>
    {/if}
    <Side
      {u}
      {part}
      oninnlegg={kanSendeInnlegg ? oninnlegg : undefined}
      regler={kjernesak.regler}
      sporvisning={kjernesak.visning?.spor[spor] ?? null}
      {betegnelser}
      {fristtabell}
      vist={visesId}
      {smal}
      {uleste}
      onles={lesBrevet}
      {onspor}
      {korrigerbare}
      {onkorriger}
      kunnskapsdatoerTilbudt={datovarslene}
      {onkunnskapsdato}
      {handlingerVed}
      handling={vedBrevene}
      brevet={lestBrevet}
      {levering}
      {vedleggslevering}
      {traadlenkene}
      onoeverst={(s) => {
        oeverst = s;
      }}
      onverktoy={(s) => {
        verktoy = s;
      }}
      ondatohandling={tilDatohandlingen}
      merknad={tomt ? tomtHode : undefined}
      varselblokk={iBlokken.length && !faltBort ? varselblokk : undefined}
      forslag={kravforslag ? forslaget : undefined}
    />
    {#if !tomt && ((handlingVed === null && primaer) || utenBrev.length)}
      <!-- Uten et brev å stå ved står handlingen i kortet, så den aldri faller bort. -->
      <section class="kort andre" aria-label={FORHOLDET.handlinger}>
        {#if handlingVed === null && (primaer || !faltBort)}{@render vedBrevet()}{:else}{@render meny(
            utenBrev
          )}{/if}
      </section>
    {/if}
    {#if faltBort && iBlokken.length}{@render varselblokk()}{/if}
    {#if trekket.length || nySak}
      <div class="andre">
        {#if trekket.length}{@render meny(trekket)}{/if}
        {@render nySaklenke()}
      </div>
    {/if}
    {@render historikk?.()}
  {/snippet}
  {#snippet hoeyre()}
    {#if visesBrev && !smal}
      <Brevpanel
        brev={visesBrev}
        journal={kjernesak.journal}
        {lesbare}
        onles={(id) => lesBrevet(id, true)}
        hentPdf={kjernesak.hentPdf}
        {registreringene}
        {verktoy}
      />
    {/if}
  {/snippet}
</Arbeidsflate>

<style>
  .foresporsel {
    display: grid;
    gap: var(--spacing-5);
    margin-top: var(--spacing-3);
  }
  .knapper {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-2) var(--spacing-3);
  }
  .knapper :global(.knapp-sekundaer) {
    color: var(--brand);
    border: 1px solid var(--knappekant-sekundaer);
  }
  .andre {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
    padding: var(--spacing-4) 0 var(--spacing-5);
  }
  .andre .annen {
    padding: var(--spacing-2) 0 0;
  }
  .annen {
    display: grid;
    justify-items: start;
    gap: var(--spacing-1);
    padding: var(--spacing-2) 0;
    font-size: 14px;
    color: var(--ink-3);
  }
  .annen a {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-1);
    color: var(--ink);
    font-weight: 500;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .annen a:hover {
    text-decoration-thickness: 2px;
  }
  .traadlenker {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-1) var(--spacing-5);
  }
  .kort {
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  /* Treffflatene til lenkene ved brevet deles med lenkene ved datoen over (#2591). */
  .lenker :global(.knapp.kompakt::after) {
    inset: -2px -4px;
  }
  /* I kortet er kanten skillet, så lista har ingen egen linje over eller under (#2591). */
  .kort > :global(.andre:first-child) {
    margin-top: 0;
  }
  .kort > :global(.andre:first-child ul) {
    border-top: none;
  }
  .kort :global(.andre li:last-child) {
    border-bottom: none;
  }
</style>
