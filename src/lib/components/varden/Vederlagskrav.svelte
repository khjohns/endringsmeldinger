<!--
  TEs krav om vederlagsjustering (BF-14, prototype v4, økt 3 i #1663). Skjemaet har kravpostene,
  også den særskilte vederlagsjusteringen og rigg og drift (OV-U152), «Varslene» som følger av
  postene, og forbeholdet. Panelet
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
  import { kroner } from '#kjerne/frosset/tekst.ts';
  import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
  import type { Kravpost } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import {
    nesteKravErDetFoerste,
    sisteDatoopplysning,
    varselEtter3412KrevesIkke,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import {
    betegnelsenPaa,
    utgifteneIVarselet,
    varselvalgetForKravposten,
    varsleneSomKanVelgesEtter,
    type ValgbartIVederlaget,
    type VarselvalgForKravposten,
  } from '#lib/kjernesak/vederlagskrav.ts';
  import Avkrysninger from './Avkrysninger.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import Datorader from './Datorader.svelte';
  import Hjemmel from './Hjemmel.svelte';
  import { varselsdatoene } from './varselsdatoene';
  import { datokontrollen } from './varselvalget';
  import { kravetOgSvaret } from './vederlagsoversikt';
  import Brevskjema from './Brevskjema.svelte';
  import Knapp from './Knapp.svelte';
  import Datofelt from './Datofelt.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import Kravsummer from './Kravsummer.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import { gittFoerRader } from './gittfoerrader.svelte';
  import { feltfeil, fokuser, type Mangel } from './mangler';
  import { sendeflyt } from './sendeflyt.svelte';
  import { punktetISyne } from './punktetisyne.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Oppgjoersfelt from './Oppgjoersfelt.svelte';
  import Skjematidslinje from './Skjematidslinje.svelte';
  import { sendelinjen } from './tidslinjelinjene';
  import { beloepet } from './kommandoer';
  import Fold from './Fold.svelte';
  import Forbehold from './Forbehold.svelte';
  import { brevene, forholdetISaken, type Brevet, type Brevref } from './lesing';
  import {
    HODET,
    dato,
    kalenderdager,
    KRAVSKJEMA,
    KUNNSKAPSDATO,
    hjemmelsmerke,
    klarOverUtgiftene,
    VARSELVALGET,
  } from './tekster';
  import { iDagIOslo } from './dagen.svelte';
  import {
    DETTE_KRAVET,
    PNS_GRENSE,
    fordelingenPaaPns,
    fraKravpost,
    harBeloep,
    kanOppgiKlarOver,
    manglerIKravet,
    nyKravpost,
    postene,
    postenForVarslene,
    startvalg,
    summene,
    trukneKravposter,
    valgteForKravet,
    valgteVarsler,
    vederlagskravet,
    SKISSEBELOEPET,
    type Henvisningsvalg,
    type Kravpostvalg,
    type Kravvalg,
  } from './vederlagskrav';
  import { erTomKravpost, fjernetFraUtkastet, oppdatertVederlagskrav } from './oppdatertkrav';

  let {
    kjernesak,
    u,
    valg = $bindable(null),
    onbrevkontroll,
    onforkast,
    onkunnskapsdato,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Valgene står når TE går til brevkontrollen og tilbake. `null` fyller skjemaet fra saken. */
    valg?: Kravvalg | null;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
    /** TE oppgir eller endrer datoen etter § 34.1.3 i et eget brev, og utkastet står (U-10 i BF-48). */
    onkunnskapsdato?: (varselet: string) => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  // svelte-ignore state_referenced_locally
  valg = valg === null ? startvalg(u) : oppdatertVederlagskrav(valg, u);
  // svelte-ignore state_referenced_locally
  if (!kjernesak.usikkertUtfall) untrack(() => (valg!.iBrevet = undefined));
  const v = $derived(valg!);

  // U-3 i BF-51: det første kravet i sporet sier det i linjene under brevtittelen.
  const foerste = $derived(nesteKravErDetFoerste(u, 'vederlag'));

  const forrige = $derived(u.spor.vederlag.gjeldendeKrav);
  const forrigePoster = $derived(
    new Map((forrige ? kravposterI(forrige) : []).map((p) => [p.id, p]))
  );
  const alleBrev = $derived(brevene(u));
  const brevMed = (dokument: string | null | undefined): Brevet | null =>
    dokument ? (alleBrev.find((b) => b.id === dokument) ?? null) : null;
  const kravbrevet = $derived(brevMed(forrige?.dokument));
  const svarbrevet = $derived(brevMed(u.spor.vederlag.gjeldendeSvar?.dokument));
  const paaberopelsen = $derived(brevMed(u.spor.forhold.gjeldendeKrav?.dokument));
  const forholdet = $derived(forholdetISaken(u));

  const med = $derived(postene(v));
  const varslene = $derived(med.map((p) => varselvalgetForKravposten(u, postenForVarslene(p))));
  const varselvalgenePerPost = $derived(new Map(med.map((p, i) => [p.noekkel, varslene[i]])));
  const varselvalgeneFor = (p: Kravpostvalg) => varselvalgenePerPost.get(p.noekkel) ?? [];
  // OV-U15: gjelder saken en endring, krever ikke punkt 34.1.2 varsel. Et eget varsel i saken vises
  // likevel (`datoeneVedVarselet`).
  const kreverVederlagsvarsel = $derived(!varselEtter3412KrevesIkke(u));
  const henvisningen = $derived.by((): Henvisningsvalg | null => {
    if (!kreverVederlagsvarsel) return null;
    const alle = varsleneSomKanVelgesEtter(u, '34.1.2');
    return {
      varslene: alle,
      uansett: alle.filter((x) => x.byggerPaaUansett).map((x) => x.valg.varsel),
    };
  });
  const kanOppgisIEgetBrev = (varsel: string) =>
    kjernesak.tilbudte.some((h) => h.type === 'oppgi_kunnskapsdato' && h.gjelder === varsel);
  const iDag = $derived(iDagIOslo());
  const kommando = $derived(vederlagskravet(v, varslene, henvisningen));

  // Betegnelsen kjernen gir en ny post (KA-U53), lest av et utkast med de samme postene. Den
  // følger bare postenes id, rekkefølgen og trekket, så utkastet lages ikke ved hvert tastetrykk.
  const postrekka = $derived(
    JSON.stringify([med.map((p) => p.id), v.poster.filter((p) => p.trukket).map((p) => p.id)])
  );
  const betegnelsene = $derived.by(() => {
    const [ider, trekker] = JSON.parse(postrekka) as [(string | null)[], string[]];
    const skisse = {
      type: 'krav' as const,
      spor: 'vederlag',
      innhold: {
        ...(trekker.length ? { trekker } : {}),
        kravposter: ider.map((id) => ({
          ...(id ? { id } : {}),
          beskrivelse: 'x',
          ...SKISSEBELOEPET,
        })),
      },
    };
    const nye = ider.length ? kjernesak.forhaandsvist(skisse)?.spor.vederlag.gjeldendeKrav : null;
    const lest = nye ? kravposterI(nye) : [];
    return new Map(med.map((p, i) => [p.noekkel, lest[i]?.betegnelse ?? null]));
  });
  const navnet = (p: Kravpostvalg) =>
    p.betegnelse ?? betegnelsene.get(p.noekkel) ?? KRAVSKJEMA.nyBetegnelse;

  // Én kravpost er åpen om gangen; en ny, tom post står åpen.
  let aapen = $state<string | null>(
    untrack(() => v.poster.find((p) => p.id === null && !p.beskrivelse)?.noekkel ?? null)
  );
  async function aapne(p: Kravpostvalg, felt = 'beskrivelse') {
    aapen = p.noekkel;
    await fokuser(() => document.getElementById(id(`${felt}-${p.noekkel}`)));
  }
  async function lukk(p: Kravpostvalg) {
    aapen = null;
    await fokuser(() => document.getElementById(id(`endre-${p.noekkel}`)));
  }
  async function leggTil(saerskilt: Kravpostvalg['saerskilt'] = null) {
    const p = nyKravpost(v, saerskilt);
    v.poster.push(p);
    await aapne(p);
  }
  async function taMedIgjen(q: Kravpost) {
    const p = fraKravpost(q);
    const tomme = v.poster.filter((x) => erTomKravpost(v, x));
    v.poster = [...v.poster.filter((x) => !tomme.includes(x)), p];
    await aapne(p);
  }
  async function fjernNy(p: Kravpostvalg) {
    v.poster = v.poster.filter((q) => q !== p);
    fjernetFraUtkastet(v, p.id);
    aapen = null;
    await fokuser(() => document.getElementById(id('legg-til')));
  }
  async function trekk(p: Kravpostvalg) {
    p.trukket = true;
    aapen = null;
    await fokuser(() => document.getElementById(id(`endre-${p.noekkel}`)));
  }
  const trukne = $derived(trukneKravposter(u).filter((q) => !v.poster.some((p) => p.id === q.id)));

  /** Radene i «Varslene» for kravpostene: én for hver bestemmelse posten trenger et varsel etter. */
  const varselradene = $derived(
    med.flatMap((p) =>
      varselvalgeneFor(p).map((valget) => ({
        p,
        valget,
        rad: `${p.noekkel}-${valget.hjemmel}`,
        valgte: valgteVarsler(p, valget),
      }))
    )
  );

  // Det som mangler vises først når TE har prøvd å se brevet (MM-U32).
  const mangler = $derived(manglerIKravet(v, varslene, uid, navnet, iDag, henvisningen));
  const iVarselseksjonen = (m: Mangel) => /-(varsel|klar-over)-/.test(m.felt);
  /** En lukket post med noe som mangler, har «Fyll ut» i stedet for «Endre» (#3143). */
  const fylt = (post: string) => !mangler.some((m) => m.post === post && !iVarselseksjonen(m));
  const ventendePunkt = $derived.by(() => {
    if (mangler.some((m) => !iVarselseksjonen(m))) return id('postene');
    return mangler.length ? id('varslene') : null;
  });
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  const manglerPaaRaden = (rad: string) =>
    mangler.filter((m) => iVarselseksjonen(m) && m.felt.endsWith(`-${rad}`));
  const feil = (felt: string): string | null => {
    const m = mangler.find((x) => x.felt === id(felt));
    return radene.viserMangelen(m) ? feltfeil(m) : flyt.feil(m);
  };
  let oppsummering = $state<HTMLElement | null>(null);

  async function gaaTil(m: Mangel, e: Event) {
    if (iVarselseksjonen(m)) aapneVarslene();
    else if (m.post === null) return;
    else aapen = m.post;
    e.preventDefault();
    await fokuser(() => document.getElementById(m.felt));
  }

  // Leselinja: hva posten krever, og hva som er endret fra forrige krav.
  const beloepTekst = (t: string) => {
    const b = beloepet(t);
    return b === undefined ? null : kroner(b);
  };
  const formlinje = (p: Kravpostvalg) => (p.form === null ? '–' : KRAVSKJEMA.formnavn[p.form]);
  function formdetalj(p: Kravpostvalg): string | null {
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
  const utenBeloep = (p: Kravpostvalg) => !p.trukket && p.form !== null && !harBeloep(p);
  function beloeplinje(p: Kravpostvalg): string {
    if (p.trukket) return KRAVSKJEMA.trekkes;
    if (harBeloep(p)) return beloepTekst(p.beloep) ?? '–';
    return p.form === null ? '–' : KRAVSKJEMA.utenBeloep;
  }
  // Panelet viser beløpet eller oppgjørsformen (U-15).
  function panelverdi(p: Kravpostvalg) {
    if (p.trukket || !p.form || harBeloep(p)) return beloeplinje(p);
    const detalj = formdetalj(p);
    return detalj ? `${KRAVSKJEMA.formnavn[p.form]} · ${detalj}` : KRAVSKJEMA.formnavn[p.form];
  }
  // Det endringslinja sammenligner: beløpet ved fast sum, ellers oppgjørsformen med detaljen.
  const kravetIPosten = (q: Kravpostvalg) =>
    harBeloep(q)
      ? (beloepTekst(q.beloep) ?? '–')
      : [
          q.form ? KRAVSKJEMA.formnavn[q.form] : '–',
          formdetalj(q),
          q.form === 'enhetspriser' ? q.enhetspris.trim() : null,
        ]
          .filter(Boolean)
          .join(', ');
  function endringen(p: Kravpostvalg): string | null {
    if (!kravbrevet) return null;
    if (!p.id || !forrigePoster.has(p.id)) return p.id ? null : KRAVSKJEMA.ny;
    const foer = fraKravpost(forrigePoster.get(p.id)!);
    return endretFra(kravbrevet, kravetIPosten(foer), kravetIPosten(p));
  }
  const endretFra = (brev: Brevref, foer: string, naa: string) =>
    foer === naa ? null : KRAVSKJEMA.endretFra(brev, foer, naa);
  // Varslene: § 34.1.2 for hele kravet, én rad per kravpost og bestemmelse, og varslene i saken
  // som ingen kravpost viser til (prototype v4, U-12).
  const varselI = (dokument: string | null) => {
    const b = brevMed(dokument);
    if (!b) return KRAVSKJEMA.gisIBrevet;
    return b.art === 'krav' ? KRAVSKJEMA.gittMedKravet(b) : KRAVSKJEMA.gittI(b);
  };
  const varselsdatoer = $derived(varselsdatoene(u, '34.1.2'));
  const klarOver = $derived(varselsdatoer.klarOver);
  const vederlagsvarselet = $derived(varselsdatoer.varselet);
  const harVederlagsvarsel = $derived(kreverVederlagsvarsel || vederlagsvarselet !== null);
  /** Varslene for hele kravet som er krysset av, utenom det første i saken. */
  const valgtForKravet = $derived(henvisningen ? valgteForKravet(v, henvisningen) : []);

  /** Slik varselet står i brevet, med datoen det ble sendt i det første kravet (U-3 i BF-51). */
  interface Varsellinje {
    tekst: string;
    dato: string | null;
  }
  const stedet = (x: ValgbartIVederlaget) =>
    'dokument' in x.sted ? x.sted.dokument : x.sted.hendelse;
  /** Brevet med totalentreprenørens siste opplysning om datoen etter punkt 34.1.3. */
  const oppgittI = (x: ValgbartIVederlaget) =>
    brevMed(u.kunnskapsdatoer.findLast((o) => o.blirSiste && o.varsel === x.valg.varsel)?.dokument);
  /** Påberopelsen er ikke et krav (språkfila, «Datolinja i brevtråden»). */
  const varselgittI = (x: ValgbartIVederlaget) => {
    const b = brevMed(stedet(x));
    return b && x.art === 'krav' && x.spor === 'forhold' ? KRAVSKJEMA.gittI(b) : varselI(stedet(x));
  };
  const sendtLinje = (sendt: string | undefined): string | null =>
    foerste && sendt ? KRAVSKJEMA.sendtDato(sendt, false) : null;
  /** Kravet er det eneste varselet etter punkt 34.1.2 i brevet. */
  const kravetErVarselet = $derived(
    !vederlagsvarselet && valgtForKravet.length === 1 && valgtForKravet[0] === DETTE_KRAVET
  );
  const linjene = (valgte: string[], blant: readonly ValgbartIVederlaget[]): Varsellinje[] => [
    ...blant
      .filter((x) => valgte.includes(x.valg.varsel))
      .map((x) => ({ tekst: varselgittI(x), dato: sendtLinje(x.dato) })),
    ...(valgte.includes(DETTE_KRAVET) ? [{ tekst: KRAVSKJEMA.gisIBrevet, dato: null }] : []),
  ];
  const postlinjene = (valgte: string[], valget: VarselvalgForKravposten): Varsellinje[] =>
    valgte.length
      ? linjene(valgte, valget.varslene)
      : [{ tekst: KRAVSKJEMA.ikkeValgt, dato: null }];
  const kravlinjene = $derived([
    ...(vederlagsvarselet
      ? [
          {
            tekst: varselI(vederlagsvarselet.brev.id),
            dato: sendtLinje(vederlagsvarselet.dato ?? undefined),
          },
        ]
      : []),
    ...linjene(valgtForKravet, henvisningen?.varslene ?? []),
    ...(!vederlagsvarselet && !valgtForKravet.length
      ? [{ tekst: KRAVSKJEMA.ikkeValgt, dato: null }]
      : []),
  ]);
  /** Varslene i saken etter en bestemmelse kravpostene kan bygge på, som ingen kravpost er krysset av for. */
  const utenKravpost = $derived(
    (['34.1.3', '34.3.3', '34.4'] as const).flatMap((hjemmel) =>
      varsleneSomKanVelgesEtter(u, hjemmel).filter(
        (x, i, alle) =>
          x.hjemmel === hjemmel &&
          x.art === 'varsel' &&
          !varselradene.some(
            (y) => y.valget.hjemmel === hjemmel && y.valgte.includes(x.valg.varsel)
          ) &&
          // Et varsel for to typer utgifter står to ganger i lista fra kjernen.
          alle.findIndex((y) => y.valg.varsel === x.valg.varsel) === i
      )
    )
  );

  /** Varslene som kan krysses av. Kravet selv står sist, for det sendes sist. */
  const avkrysninger = (alle: readonly ValgbartIVederlaget[], laast: readonly string[] = []) => [
    ...alle.map((x) => {
      const valget = VARSELVALGET.valget(brevMed(stedet(x))!, x);
      const erLaast = laast.includes(x.valg.varsel);
      const poster = x.bruktAv.flatMap((post) => betegnelsenPaa(u, post) ?? []);
      return {
        verdi: x.valg.varsel,
        tekst: valget.tekst,
        forklaring: [
          ...valget.forklaring,
          ...(poster.length ? [KRAVSKJEMA.gjelderPoster(poster)] : []),
          ...(erLaast ? [VARSELVALGET.laast] : []),
        ],
        laast: erLaast,
      };
    }),
    {
      verdi: DETTE_KRAVET,
      tekst: VARSELVALGET.detteBrevet,
      forklaring: [VARSELVALGET.detteBrevetHjelp],
      laast: false,
    },
  ];
  const kryss = (valgte: string[], x: string, paa: boolean) =>
    paa ? [...valgte, x] : valgte.filter((y) => y !== x);
  const datokontroll = (valgte: string[], blant: readonly ValgbartIVederlaget[]) =>
    datokontrollen(
      blant.filter((x) => valgte.includes(x.valg.varsel)).map((x) => x.dato),
      sisteDatoopplysning(u)
    );
  const smaa = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

  const summer = $derived(summene(v));
  // Summen i svarbrevet til varselet i brevkontrollen (KA-U90, #3631).
  const godkjentBeloep = $derived(svarbrevet ? kravetOgSvaret(u, alleBrev)?.godkjent : null);
  const pns = $derived(fordelingenPaaPns(v));
  const pnsOver = $derived(pns.filter((r) => r.faste + r.anslag > PNS_GRENSE).map((r) => r.pns));
  const tilbud = $derived(med.filter((p) => p.form === 'tilbud').map(navnet));
  const trekkes = $derived(v.poster.filter((p) => p.trukket).map(navnet));
  const forklaringer = $derived({
    tilbud: tilbud.length ? KRAVSKJEMA.tilbudet(tilbud) : null,
    trekk: trekkes.length ? KRAVSKJEMA.trekkesListe(trekkes) : null,
  });
  const radene = gittFoerRader({ id, mangler: manglerPaaRaden });
  /** Raden for hele kravet i «Varslene». */
  const HELE = '34.1.2';
  async function siGittFoer(
    rad: string,
    varsler: readonly ValgbartIVederlaget[],
    velg: (valgte: string[]) => void
  ) {
    velg(varsler.length === 1 ? [varsler[0].valg.varsel] : []);
    await radene.endre(rad);
  }
  const antallVarsler = $derived(
    (harVederlagsvarsel ? kravlinjene.length : 0) +
      varselradene.reduce((n, x) => n + Math.max(1, x.valgte.length), 0) +
      utenKravpost.length
  );
  const iBrevet = $derived(
    [valgtForKravet, ...varselradene.map((x) => x.valgte)].filter((x) => x.includes(DETTE_KRAVET))
      .length
  );
  // Postene står før varslene, som følger av dem, og brevet har varslene først. Seksjonene og
  // panelet har derfor skjemaets titler og ikke brevets numre (U-15 i BF-14).
  const varselstatus = $derived(KRAVSKJEMA.antallVarsler(antallVarsler, iBrevet));
  const visVarsler = $derived(
    foerste ||
      varselradene.length > 0 ||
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
    ...(antallVarsler
      ? [
          {
            id: id('varslene'),
            tittel: KRAVSKJEMA.varslene,
            status: varselstatus,
          },
        ]
      : []),
    {
      id: id('forbehold'),
      tittel: KRAVSKJEMA.forbeholdPunkt,
      status: v.forbehold.trim() ? KRAVSKJEMA.skrevet : KRAVSKJEMA.ikkeSkrevet,
    },
  ]);

  // U-15 i BF-14: punktet i panelet for avsnittet du står i.
  const aktivt = punktetISyne(() => punkter.map((p) => p.id));

  // Datoene TE fyller ut, i tidslinja (U-17).
  const utfylt = $derived([
    // U-2 i BF-48: datoen i posten, når kravet gir varselet etter punkt 34.1.3.
    ...med.flatMap((p) =>
      p.klarOver && kanOppgiKlarOver(p, varselvalgeneFor(p))
        ? [
            {
              naar: p.klarOver,
              hva: klarOverUtgiftene(p.saerskilt ?? 'produktivitet'),
              kilde: KRAVSKJEMA.oppgisIKravet,
            },
          ]
        : []
    ),
    sendelinjen(KRAVSKJEMA.tidslinjeSendes),
  ]);

  function seBrevet() {
    // Etter et usikkert utfall er det brevet som ble sendt, som kan være lagret (#3466).
    if (!mangler.length && !(kjernesak.usikkertUtfall && v.iBrevet))
      v.iBrevet = $state.snapshot(v.poster);
    return flyt.send({
      mangler: mangler.length ? () => oppsummering : null,
      kommando,
      kanIkkeLages: KRAVSKJEMA.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({
          kommando,
          ...brevet,
          virkninger: svarbrevet
            ? [
                ...(godkjentBeloep && godkjentBeloep === summer.faste
                  ? [KRAVSKJEMA.sammeBeloep(svarbrevet)]
                  : []),
                KRAVSKJEMA.virkningNyttBrev(svarbrevet),
              ]
            : [],
        }),
    });
  }
</script>

{#snippet aapenPost(p: Kravpostvalg)}
  {@const n = p.noekkel}
  <div class="aapen">
    <h4 class="postnavn"><span class="betegnelse">{navnet(p)}</span> {p.beskrivelse}</h4>
    {#if p.saerskilt}
      {@const art = KRAVSKJEMA.saerskilt[p.saerskilt]}
      <div class="saerskilt">
        <p class="saerskilthode">
          <span>{art.navn}</span><Hjemmel numre={art.hjemmel} />
        </p>
        <p class="intro">{art.hjelp}</p>
      </div>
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
    <Oppgjoersfelt
      valg={p}
      id={(f) => id(`${f}-${n}`)}
      feil={(f) => feil(`${f}-${n}`)}
      justering
      bareBeloep={p.saerskilt === 'rigg_og_drift'}
      tekster={p.saerskilt === 'rigg_og_drift'
        ? { ...KRAVSKJEMA, beloepHjelp: KRAVSKJEMA.riggBeloepHjelp }
        : KRAVSKJEMA}
    >
      {#snippet prisene()}
        <Linjefelt
          id={id(`enhetspris-${n}`)}
          etikett={KRAVSKJEMA.enhetspris}
          hjelp={KRAVSKJEMA.enhetsprisHjelp}
          bredde="tekst"
          paakrevd={p.justert === true}
          valgfri={p.justert !== true}
          bind:verdi={p.enhetspris}
          feil={feil(`enhetspris-${n}`)}
        />
      {/snippet}
      <Linjefelt
        id={id(`pns-${n}`)}
        etikett={KRAVSKJEMA.pns}
        hjelp={KRAVSKJEMA.pnsHjelp}
        bredde="kort"
        valgfri
        bind:verdi={p.pns}
      />
    </Oppgjoersfelt>
    {#each varselradene.filter((x) => x.p === p) as { valget, valgte, rad } (rad)}
      <p class="varsellinje">
        {#each postlinjene(valgte, valget) as linje, i (i)}
          {KRAVSKJEMA.varsellinje(valget.hjemmel, smaa(linje.tekst))}
        {/each}
        <a onclick={aapneVarslene} href={`#${id(`varselrad-${rad}`)}`}>{KRAVSKJEMA.tilVarslene}</a>
      </p>
    {/each}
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

{#snippet postbeloep(p: Kravpostvalg)}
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
  {@const endret = endringen(p)}
  <div class="linje" class:trukket={p.trukket}>
    <h4 class="navn">
      <span class="betegnelse">{navnet(p)}</span>
      <span
        ><span class="beskrivelse">{p.beskrivelse || KRAVSKJEMA.nyPost}</span>{#if p.saerskilt}<span
            class="detalj">{KRAVSKJEMA.saerskilt[p.saerskilt].navn}</span
          >{/if}</span
      >
    </h4>
    <p class="form">
      {#if p.saerskilt !== 'rigg_og_drift'}
        <span class="visually-hidden">{KRAVSKJEMA.kolonner[1]}:</span>
        {formlinje(p)}
      {/if}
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
      {:else if endret}<p>{endret}</p>{/if}
    </div>
  </div>
{/snippet}

<!-- Hvor varselet er gitt, og veien til avkrysningene (U-8 i BF-51, VS-U146 punkt 9). -->
{#snippet varselvalget(
  rad: string,
  navn: string,
  spoersmaal: string,
  alle: readonly ValgbartIVederlaget[],
  valgte: string[],
  velg: (valgte: string[]) => void,
  laast: readonly string[] = []
)}
  {@const andre = alle.filter((x) => !laast.includes(x.valg.varsel))}
  {@const uvalgt = !valgte.length && !laast.length}
  {@const valgene = avkrysninger(alle, laast)}
  {#if radene.erAapen(rad) || uvalgt}
    <div class="varselvalgene">
      <div class="varselvalg" id={id(`gittfoer-${rad}`)} role="group" aria-labelledby={navn}>
        <div>
          <Avkrysninger
            id={id(`varsel-${rad}`)}
            {spoersmaal}
            hjelp={VARSELVALGET.flere(valgene.length)}
            valg={valgene}
            stablet
            erValgt={(x) => valgte.includes(x) || laast.includes(x)}
            onendre={(x, paa) => {
              radene.aapne(rad);
              velg(kryss(valgte, x, paa));
            }}
            feil={feil(`varsel-${rad}`)}
          />
          <Datokontroll tekst={datokontroll(valgte, alle)} />
        </div>
        <div class="postfot">
          <Knapp variant="primaer" onclick={() => radene.lukk(rad)}>{KRAVSKJEMA.ferdig}</Knapp>
        </div>
      </div>
    </div>
  {:else if andre.length && valgte.length === 1 && valgte[0] === DETTE_KRAVET}
    <span class="endre-varselet gitt-foer"
      ><Knapp
        variant="lenke"
        iFlukt
        id={id(`endre-varsel-${rad}`)}
        aria-describedby={navn}
        onclick={() => siGittFoer(rad, andre, velg)}>{KRAVSKJEMA.gittFoerNavn}</Knapp
      ></span
    >
  {:else if alle.length}
    <span class="endre-varselet"
      ><Knapp
        variant="lenke"
        dempet
        id={id(`endre-varsel-${rad}`)}
        aria-describedby={navn}
        onclick={() => radene.endre(rad)}>{KRAVSKJEMA.endre}</Knapp
      ></span
    >
  {/if}
{/snippet}

{#snippet linjeneIBrevet(linjer: Varsellinje[])}
  <span class="visually-hidden">{KRAVSKJEMA.varselkolonner[2]}:</span>
  {#each linjer as linje, i (i)}
    <p>{linje.tekst}</p>
    {#if linje.dato}<p class="dempet">{linje.dato}</p>{/if}
  {/each}
{/snippet}

<!-- Datoen etter punkt 34.1.3 for et varsel gitt før, med veien til det egne brevet (U-10 i BF-48). -->
{#snippet kunnskapsdatoen(x: ValgbartIVederlaget)}
  <p class={x.klarOverUtgiftene ? 'dempet' : 'virkning'}>
    {x.klarOverUtgiftene
      ? KRAVSKJEMA.klarOverUtgiftene(
          x.klarOverUtgiftene,
          oppgittI(x),
          utgifteneIVarselet(u, x.valg.varsel)
        )
      : KUNNSKAPSDATO.ikkeOppgittFoer}
  </p>
  {#if onkunnskapsdato && kanOppgisIEgetBrev(x.valg.varsel)}
    <Knapp variant="lenke" iFlukt onclick={() => onkunnskapsdato(x.valg.varsel)}
      >{KUNNSKAPSDATO.egetBrevLenke(x.klarOverUtgiftene !== null)}</Knapp
    >
  {/if}
{/snippet}

<Brevskjema
  id={id('tittel')}
  tittel={KRAVTITTEL.vederlag}
  {kjernesak}
  {u}
  avsender="TE"
  spor={['vederlag']}
  oppfolging={kravbrevet
    ? { linje: HODET.oppdaterer('kravet', kravbrevet), brev: kravbrevet }
    : paaberopelsen
      ? { linje: HODET.forholdet(forholdet?.navn ?? null, paaberopelsen), brev: paaberopelsen }
      : null}
  oppdatertMed={brevMed(u.spor.vederlag.krav.find((k) => k.id === v.oppdatertMed)?.dokument)}
  staarEndret={(v.staar ?? []).flatMap((x) => {
    const p = v.poster.find((q) => q.id === x);
    return p ? [navnet(p)] : [];
  })}
  {flyt}
  {mangler}
  manglerTittel={KRAVSKJEMA.mangler}
  ongaa={gaaTil}
  bind:oppsummering
  forkastTekst={KRAVSKJEMA.forkastTekst}
  {onforkast}
  knapp={{
    tekst: KRAVSKJEMA.seBrevet,
    onclick: seBrevet,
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
          faste={med.some(harBeloep) ? summer.faste : null}
          anslag={summer.anslag}
          {pns}
          {pnsOver}
          {forklaringer}
        />
      {/snippet}
    </Kravpunkter>
  {/snippet}
  {#snippet tidslinje()}
    <Skjematidslinje {u} spor="vederlag" regler={kjernesak.regler} {utfylt} />
  {/snippet}

  <Spoersmaal
    anker={id('postene')}
    id={id('postene-tittel')}
    tittel={KRAVSKJEMA.postene}
    hjemmel={KRAVSKJEMA.posteneHjemmel}
    aktiv={ventendePunkt === id('postene')}
  >
    <p class="intro">{KRAVSKJEMA.posteneIntro}</p>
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
      {#if med.some(harBeloep)}
        <p class="sum">
          <span>{KRAVSKJEMA.sumFaste}</span>
          <span class="num">{kroner(summer.faste)}</span>
        </p>
      {/if}
    {/if}
    <div class="leggtil">
      <Knapp variant="lenke" kompakt id={id('legg-til')} onclick={() => leggTil()}
        ><Plus size={16} aria-hidden="true" />{KRAVSKJEMA.leggTil}</Knapp
      >
      {#each ['produktivitet', 'rigg_og_drift'] as const as art (art)}
        <!-- Én post for rigg og drift i saken. Den særskilte kan deles i flere (OV-U152). -->
        {#if art === 'produktivitet' || !v.poster.some((p) => p.saerskilt === art)}
          <Knapp variant="lenke" kompakt id={id(`legg-til-${art}`)} onclick={() => leggTil(art)}
            ><Plus size={16} aria-hidden="true" />{KRAVSKJEMA.saerskilt[art].leggTil}</Knapp
          >
        {/if}
      {/each}
      {#each trukne as q (q.id)}
        <Knapp variant="lenke" kompakt onclick={() => taMedIgjen(q)}
          >{KRAVSKJEMA.taMedIgjen(q.betegnelse, q.beskrivelse)}</Knapp
        >
      {/each}
    </div>
    {#if feil('legg-til')}<p class="feilmelding">{feil('legg-til')}</p>{/if}
  </Spoersmaal>

  {#if antallVarsler}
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
            {#each KRAVSKJEMA.varselkolonner as k (k)}<span>{k}</span>{/each}
            <span></span>
          </div>
          <ul class="varsler">
            {#if harVederlagsvarsel}
              <li class="varselrad" id={id('varsel-34.1.2')}>
                <span class="punkt">{hjemmelsmerke('34.1.2')}</span>
                <div class="hva">
                  <h4 id={id('varselnavn-34.1.2')}>{KRAVSKJEMA.varselnavn['34.1.2']}</h4>
                  <p class="dempet">{KRAVSKJEMA.gjelderHele}</p>
                </div>
                <div class="brevet">
                  {@render linjeneIBrevet(kravlinjene)}
                  {#if kravetErVarselet && klarOver}
                    <Datorader
                      rader={[
                        {
                          navn: KRAVSKJEMA.datorader.klarOverForholdet,
                          verdi: dato(klarOver.dato),
                        },
                        { navn: KRAVSKJEMA.datorader.varsles, verdi: dato(iDag) },
                        {
                          navn: KRAVSKJEMA.datorader.tidBrukt,
                          verdi: KRAVSKJEMA.datorader.kalenderdager(
                            kalenderdager(klarOver.dato, iDag)
                          ),
                          sum: true,
                        },
                      ]}
                    />
                  {/if}
                  {#if kravetErVarselet}
                    <p class="virkning">{KRAVSKJEMA.virkningVarselet}</p>
                  {/if}
                </div>
                {#if henvisningen}
                  {@render varselvalget(
                    HELE,
                    id('varselnavn-34.1.2'),
                    KRAVSKJEMA.hvorVarslet('34.1.2'),
                    henvisningen.varslene,
                    valgtForKravet,
                    (x) => (v.viserTil = x),
                    henvisningen.uansett
                  )}
                {/if}
              </li>
            {/if}
            {#each varselradene as { p, valget, rad, valgte } (rad)}
              {@const h = valget.hjemmel}
              <li class="varselrad" id={id(`varselrad-${rad}`)}>
                <span class="punkt">{hjemmelsmerke(h)}</span>
                <div class="hva">
                  <h4 id={id(`varselnavn-${rad}`)}>{KRAVSKJEMA.varselnavn[h]}</h4>
                  <p class="dempet" id={id(`gjelder-${rad}`)}>
                    {KRAVSKJEMA.gjelderPost(navnet(p))}
                  </p>
                </div>
                <div class="brevet">
                  {@render linjeneIBrevet(postlinjene(valgte, valget))}
                  {#if h === '34.1.3'}
                    {#each valget.varslene.filter( (x) => valgte.includes(x.valg.varsel) ) as x (x.valg.varsel)}
                      {@render kunnskapsdatoen(x)}
                    {/each}
                  {/if}
                </div>
                {@render varselvalget(
                  rad,
                  `${id(`varselnavn-${rad}`)} ${id(`gjelder-${rad}`)}`,
                  KRAVSKJEMA.hvorVarslet(h, [navnet(p)]),
                  valget.varslene,
                  valgte,
                  (x) => (p.varsler[h] = x)
                )}
                {#if h === '34.1.3' && valgte.includes(DETTE_KRAVET)}
                  <div class="varselvalgene">
                    <Datofelt
                      id={id(`klar-over-${p.noekkel}`)}
                      etikett={KUNNSKAPSDATO.etikett}
                      hjelp={KUNNSKAPSDATO.hjelp}
                      maks={iDag}
                      valgfri
                      bind:verdi={p.klarOver}
                      feil={feil(`klar-over-${p.noekkel}`)}
                    />
                  </div>
                {/if}
              </li>
            {/each}
            {#each utenKravpost as x (x.valg.varsel)}
              <li class="varselrad">
                <span class="punkt">{hjemmelsmerke(x.hjemmel!)}</span>
                <div class="hva">
                  <h4>{KRAVSKJEMA.varselnavn[x.hjemmel!]}</h4>
                  {#if x.gjelder}<p class="dempet">{x.gjelder}</p>{/if}
                  <p class="dempet">{KRAVSKJEMA.ingenPostViserTil}</p>
                </div>
                <div class="brevet">
                  {@render linjeneIBrevet([
                    { tekst: varselI(stedet(x)), dato: sendtLinje(x.dato) },
                  ])}
                </div>
              </li>
            {/each}
          </ul>
        </div>
      </Fold>
    </section>
  {/if}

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
    grid-template-columns: 80px minmax(0, 1.4fr) minmax(0, 1.6fr) 56px;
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
    font-weight: 400;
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
  .varsellinje a {
    color: var(--brand);
    text-decoration: underline;
    text-underline-offset: 3px;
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
  .navn .betegnelse,
  .postnavn .betegnelse {
    flex: none;
  }
  .saerskilthode {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--spacing-3);
    font-weight: 600;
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
    grid-template-columns: 80px minmax(0, 1.4fr) minmax(0, 1.6fr) 56px;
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
  /* Lenken står rett under linjene i brevet, også når navnet på varselet går over flere linjer. */
  .endre-varselet.gitt-foer {
    grid-column: 3;
  }
  @media (min-width: 641px) {
    .varselrad:has(> .gitt-foer) > .hva {
      grid-row: span 2;
    }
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
    .endre-varselet.gitt-foer,
    .hva {
      grid-column: 1;
    }
  }
</style>
