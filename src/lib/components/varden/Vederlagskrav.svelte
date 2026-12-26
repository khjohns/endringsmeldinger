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
    varselEtter3412KrevesIkke,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import {
    arbeidetI,
    kravetErDetFoersteVarselet,
    varslenePerKravpost,
    varsleneISaken,
    varslerUtenKravpost,
    type Kravpostvarsel,
    type Varselet,
  } from '#lib/kjernesak/vederlagskrav.ts';
  import Datorader from './Datorader.svelte';
  import { datertMedBrev, varselsdatoene, type DatertMedBrev } from './varselsdatoene';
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
  import Valg from './Valg.svelte';
  import { beloepet } from './kommandoer';
  import Fold from './Fold.svelte';
  import Forbehold from './Forbehold.svelte';
  import {
    brevene,
    forholdetISaken,
    kunnskapsdatoTilbudt,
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
    OPPGITT,
  } from './tekster';
  import {
    PNS_GRENSE,
    fordelingenPaaPns,
    fraKravpost,
    gjeldendeVarselvalg,
    manglerIKravet,
    nyKravpost,
    postene,
    startvalg,
    summene,
    trukneKravposter,
    vederlagskravet,
    SAERSKILT,
    SKISSEBELOEPET,
    fraOppgjoer,
    tomtOppgjoer,
    tomtVarselvalg,
    type Kravpostvalg,
    type Kravvalg,
    type Oppgjoersvalg,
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
  const varslene = $derived(
    varslenePerKravpost(
      u,
      med.map((p) => ({
        id: p.id ?? undefined,
        oppgjoersform: p.form ?? 'tilbud',
        justert: p.justert ?? undefined,
      }))
    )
  );
  const varselPerPost = $derived(new Map(med.map((p, i) => [p.noekkel, varslene[i] ?? null])));
  const varselFor = (p: Kravpostvalg): Varselet | null => varselPerPost.get(p.noekkel) ?? null;
  // VS-U86 punkt 12: datoen etter § 34.1.3 står i kravet når kravet gir det særskilte varselet.
  const saerskiltvarselet = $derived(varselsdatoene(u, '34.1.3').varselet);
  const girSaerskilt = $derived(kravetErDetFoersteVarselet(u));
  // U-10 og D-7 i BF-48: datoen fra et annet brev står fast, med veien til det egne brevet. Kjernen
  // avviser datoen i kravet når den er oppgitt (`kunnskapsdatoISperren`).
  const sisteKunnskapsdato = $derived(sisteKunnskapsdatoen(u));
  const kanOppgiDatoen = $derived(girSaerskilt && !sisteKunnskapsdato);
  const saerskiltI = $derived(girSaerskilt ? null : (saerskiltvarselet?.brev.id ?? null));
  const iDag = dagensDato();
  const kommando = $derived(vederlagskravet(v, varslene, kanOppgiDatoen));

  // Betegnelsen kjernen gir en ny post (KA-U53), lest av et utkast med de samme postene. Den
  // følger bare postenes id, rekkefølgen og trekket, så utkastet lages ikke ved hvert tastetrykk.
  const postrekka = $derived(
    JSON.stringify([
      med.map((p) => p.id),
      v.poster.filter((p) => p.trukket).map((p) => p.id),
      v.saerskilt ? 'med' : v.trekkerSaerskilt ? 'trekker' : null,
    ])
  );
  const betegnelsene = $derived.by(() => {
    const [ider, trekker, saerskilt] = JSON.parse(postrekka) as [
      (string | null)[],
      string[],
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
          ...SKISSEBELOEPET,
        })),
        // Med den særskilte eller trekket av den, som kravet; ellers avviser kjernen en ny versjon (#2698).
        ...(saerskilt === 'med'
          ? { saerskilt: { produktivitet: SKISSEBELOEPET } }
          : saerskilt === 'trekker'
            ? { trekker_saerskilt: ['produktivitet'] }
            : {}),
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
  async function leggTil() {
    const p = nyKravpost(v);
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
    v.saerskilt = startvalg(u).saerskilt;
    await fokuser(() => document.getElementById(id('endre-saerskilt')));
  }
  async function fjernSaerskilt() {
    v.saerskilt = null;
    fjernetFraUtkastet(v, SAERSKILT);
    saerskiltAapen = false;
    await fokuser(() => document.getElementById(id('legg-til-saerskilt')));
  }
  const trukne = $derived(trukneKravposter(u).filter((q) => !v.poster.some((p) => p.id === q.id)));

  const postvarsler = $derived(
    med.flatMap((p) => {
      const vs = varselFor(p);
      return vs ? [{ p, vs }] : [];
    })
  );
  const iSaken = $derived(varsleneISaken(u));
  /** Varslene i saken en kravpost kan vise til når skjemaet ikke alt spør hvilket den gjelder. */
  const kanVaereGittFoer = (vs: Varselet) =>
    vs.art === 'kravet' && !vs.velges?.length ? iSaken.filter((x) => x.hjemmel === vs.hjemmel) : [];
  /** Postene der TE har sagt at varselet er gitt før. */
  const gittFoerRadene = $derived(
    postvarsler
      .filter(({ p, vs }) => kanVaereGittFoer(vs).length && p.varsel.art === 'saken')
      .map(({ p }) => p.noekkel)
  );

  // Det som mangler vises først når TE har prøvd å se brevet (MM-U32).
  const mangler = $derived(manglerIKravet(v, varslene, uid, navnet, kanOppgiDatoen ? iDag : null));
  const iVarselseksjonen = (m: Mangel) => /-varsel-/.test(m.felt) || m.felt === id('klar-over');
  const iSaerskilt = (m: Mangel) => m.post === SAERSKILT;
  /** En lukket post med noe som mangler, har «Fyll ut» i stedet for «Endre» (#3143). */
  const fylt = (post: string) => !mangler.some((m) => m.post === post && !iVarselseksjonen(m));
  const ventendePunkt = $derived.by(() => {
    if (mangler.some((m) => !iSaerskilt(m) && !iVarselseksjonen(m))) return id('postene');
    if (mangler.some(iSaerskilt)) return id('saerskilt-seksjon');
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
    if (iSaerskilt(m)) {
      e.preventDefault();
      await aapneSaerskilt(m.felt);
      return;
    }
    const rad = gittFoerRadene.find((x) => manglerPaaRaden(x).includes(m));
    if (rad) {
      e.preventDefault();
      radene.aapne(rad);
      await fokuser(() => document.getElementById(m.felt));
      return;
    }
    if (m.post === null) return;
    const p = v.poster.find((q) => q.noekkel === m.post)!;
    e.preventDefault();
    if (!iVarselseksjonen(m)) aapen = p.noekkel;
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
  const varselI = (dokument: string | null) => {
    const b = brevMed(dokument);
    if (!b) return KRAVSKJEMA.gisIBrevet;
    return b.art === 'krav' ? KRAVSKJEMA.gittMedKravet(b) : KRAVSKJEMA.gittI(b);
  };
  const varselsdatoer = $derived(varselsdatoene(u, '34.1.2'));
  const klarOver = $derived(varselsdatoer.klarOver);
  // OV-U15: gjelder saken en endring, krever ikke punkt 34.1.2 varsel. Et eget varsel i saken vises
  // likevel (`datoeneVedVarselet`).
  const kreverVederlagsvarsel = $derived(!varselEtter3412KrevesIkke(u));
  const vederlagsvarselet = $derived(varselsdatoer.varselet);
  const harVederlagsvarsel = $derived(kreverVederlagsvarsel || vederlagsvarselet !== null);
  const kunnskapsdatoVarselet = $derived(kunnskapsdatoTilbudt(kjernesak.tilbudte));
  // Et varsel TE velger for en post i skjemaet, står ved posten og ikke som et varsel uten post.
  const utenKravpost = $derived(
    varslerUtenKravpost(u).filter(
      (x) =>
        !med.some((p) => {
          const vs = varselFor(p);
          if (vs?.art !== 'kravet') return false;
          const valgt = gjeldendeVarselvalg(p, vs);
          return valgt.art === 'saken' && valgt.varsel === x.id;
        })
    )
  );
  function postvarseltekst(p: Kravpostvalg, vs: Varselet): string {
    if (vs.art === 'foer')
      return vs.varsel
        ? varselI(iSaken.find((x) => x.id === vs.varsel)?.dokument ?? null)
        : varselI(vs.krav);
    const valgt = gjeldendeVarselvalg(p, vs);
    if (valgt.art === 'saken' && valgt.varsel)
      return varselI(iSaken.find((x) => x.id === valgt.varsel)?.dokument ?? null);
    if (valgt.art === 'saken') return KRAVSKJEMA.ikkeValgt;
    return KRAVSKJEMA.gisIBrevet;
  }
  const smaa = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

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
  // U-3 i BF-51: i det første kravet står varselet etter punkt 34.1.3 fra før som egen rad.
  const saerskiltFraFoer = $derived(!v.saerskilt && foerste && !!saerskiltvarselet);
  // Et utkast åpnes med radene som ikke er ferdige.
  const radene = gittFoerRader({
    id,
    mangler: manglerPaaRaden,
    aapne: untrack(() => gittFoerRadene.filter((rad) => manglerPaaRaden(rad).length)),
  });
  async function siGittFoer(p: Kravpostvalg, varsler: Kravpostvarsel[]) {
    p.varsel = { art: 'saken', varsel: varsler.length === 1 ? varsler[0].id : null };
    await radene.endre(p.noekkel);
  }
  async function giIBrevet(p: Kravpostvalg) {
    p.varsel = tomtVarselvalg();
    await radene.angre(p.noekkel);
  }
  const antallVarsler = $derived(
    (harVederlagsvarsel ? 1 : 0) +
      (v.saerskilt || saerskiltFraFoer ? 1 : 0) +
      postvarsler.length +
      utenKravpost.length
  );
  // U-3 i BF-51: i det første kravet står datoen hvert varsel ble sendt, oppgitt eller rettet.
  const sendtLinje = (x: DatertMedBrev | null): string | null =>
    foerste && x?.dato ? KRAVSKJEMA.sendtDato(x.dato, false) : null;
  /** Datoen for varselet i saken som gjelder kravposten, også når det er valgt i skjemaet. */
  function postvarseletsDato(p: Kravpostvalg, vs: Varselet): string | null {
    const valgt = gjeldendeVarselvalg(p, vs);
    const varsel = vs.art !== 'kravet' ? vs.varsel : valgt.art === 'saken' ? valgt.varsel : null;
    return varsel ? sendtLinje(datertMedBrev(u, varsel)) : null;
  }
  const iBrevet = $derived(
    (kreverVederlagsvarsel && !vederlagsvarselet ? 1 : 0) +
      (v.saerskilt && girSaerskilt ? 1 : 0) +
      postvarsler.filter(
        ({ p, vs }) =>
          vs.art === 'kravet' && ['kravet', 'ingen'].includes(gjeldendeVarselvalg(p, vs).art)
      ).length
  );
  // Postene står før varslene, som følger av dem, og brevet har varslene først. Seksjonene og
  // panelet har derfor skjemaets titler og ikke brevets numre (U-15 i BF-14).
  const varselstatus = $derived(KRAVSKJEMA.antallVarsler(antallVarsler, iBrevet));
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
                ...(godkjentBeloep.includes(summer.faste)
                  ? [KRAVSKJEMA.sammeBeloep(svarbrevet)]
                  : []),
                KRAVSKJEMA.virkningNyttBrev(svarbrevet),
              ]
            : [],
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
  <div class="aapen">
    <h4 class="postnavn"><span class="betegnelse">{navnet(p)}</span> {p.beskrivelse}</h4>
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
        {#if vs && vs.art === 'kravet' && utenKravpost.some((x) => x.hjemmel === vs.hjemmel) && gjeldendeVarselvalg(p, vs).art === 'kravet'}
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
  {@const valgt = gjeldendeVarselvalg(p, varselFor(p))}
  {@const brevet = brevMed(velges.find((x) => x.id === valgt.varsel)?.dokument ?? null)}
  {@const sier =
    valgt.art === 'ingen'
      ? KRAVSKJEMA.brevetSierKravet(navnet(p), velges.length)
      : brevet
        ? KRAVSKJEMA.brevetSierGitt(navnet(p), brevet, hjemmel)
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

<!-- U-8 i BF-51: lenken til unntaket, lik for alle varslene i kravet. -->
{#snippet erGittFoer(p: Kravpostvalg, navn: string, varsler: Kravpostvarsel[])}
  <Knapp
    variant="lenke"
    iFlukt
    id={id(`erGittFoer-${p.noekkel}`)}
    aria-describedby={navn}
    onclick={() => siGittFoer(p, varsler)}>{KRAVSKJEMA.gittFoerNavn}</Knapp
  >
{/snippet}

{#snippet gittFoerRaden(p: Kravpostvalg, navn: string, varsler: Kravpostvarsel[])}
  {@const rad = p.noekkel}
  {#if radene.erAapen(rad)}
    <div class="varselvalgene">{@render varseletGittFoer(p, navn, varsler)}</div>
  {:else}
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

<!-- Unntaket åpnet på raden, med varslene i saken og veien tilbake. -->
{#snippet varseletGittFoer(p: Kravpostvalg, navn: string, varsler: Kravpostvarsel[])}
  {@const rad = p.noekkel}
  <div
    class="varselvalg gittfoer"
    id={id(`gittfoer-${rad}`)}
    role="group"
    aria-label={KRAVSKJEMA.gittFoerNavn}
    aria-describedby={navn}
  >
    <Valg
      navn={id(`varsel-${rad}`)}
      spoersmaal={KRAVSKJEMA.gittFoerSpoersmaal}
      stablet
      lett
      valg={varsler.map((x) => {
        const b = brevMed(x.dokument);
        return { verdi: x.id, tekst: b ? KRAVSKJEMA.varseletMedArbeid(b, x.arbeid) : x.id };
      })}
      bind:verdi={p.varsel.varsel}
      feil={feil(`varsel-${rad}`)}
    />
    <div class="postfot">
      <Knapp variant="primaer" onclick={() => radene.lukk(rad)}>{KRAVSKJEMA.ferdig}</Knapp>
      <Knapp variant="lenke" dempet iFlukt onclick={() => giIBrevet(p)}
        >{KRAVSKJEMA.giIBrevet}</Knapp
      >
    </div>
  </div>
{/snippet}

{#snippet klarOverFelt()}
  <Datofelt
    id={id('klar-over')}
    etikett={KUNNSKAPSDATO.etikett}
    hjelp={KUNNSKAPSDATO.hjelp}
    maks={iDag}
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
  oppfolging={kravbrevet
    ? { linje: HODET.erstatter(kravbrevet), brev: kravbrevet }
    : paaberopelsen
      ? { linje: HODET.forholdet(forholdet?.navn ?? null, paaberopelsen), brev: paaberopelsen }
      : null}
  oppdatertMed={brevMed(u.spor.vederlag.krav.find((k) => k.id === v.oppdatertMed)?.dokument)}
  staarEndret={(v.staar ?? []).flatMap((x) => {
    if (x === SAERSKILT) return [KRAVSKJEMA.saerskiltBestemt];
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
        <Knapp variant="lenke" kompakt onclick={() => taMedIgjen(q)}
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
                <span class="punkt">34.1.2</span>
                <div class="hva">
                  <h4 id={id('varselnavn-34.1.2')}>{KRAVSKJEMA.varselnavn['34.1.2']}</h4>
                  <p class="dempet">{KRAVSKJEMA.gjelderHele}</p>
                </div>
                <div class="brevet">
                  <span class="visually-hidden">{KRAVSKJEMA.varselkolonner[2]}:</span>
                  <p>{varselI(vederlagsvarselet?.brev.id ?? null)}</p>
                  {#if sendtLinje(vederlagsvarselet)}
                    <p class="dempet">{sendtLinje(vederlagsvarselet)}</p>
                  {/if}
                  {#if vederlagsvarselet === null && klarOver}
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
                  {#if vederlagsvarselet === null}
                    <p class="virkning">{KRAVSKJEMA.virkningVarselet}</p>
                  {/if}
                </div>
              </li>
            {/if}
            {#if saerskiltFraFoer && saerskiltvarselet}
              <li class="varselrad" id={id('varsel-34.1.3')}>
                <span class="punkt">34.1.3</span>
                <div class="hva">
                  <h4>{KRAVSKJEMA.varselnavn['34.1.3']}</h4>
                  <p class="dempet">{KRAVSKJEMA.ingenPostViserTil}</p>
                </div>
                <div class="brevet">
                  <span class="visually-hidden">{KRAVSKJEMA.varselkolonner[2]}:</span>
                  <p>{varselI(saerskiltvarselet.brev.id)}</p>
                  {#if sendtLinje(saerskiltvarselet)}<p class="dempet">
                      {sendtLinje(saerskiltvarselet)}
                    </p>{/if}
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
                  <span class="visually-hidden">{KRAVSKJEMA.varselkolonner[2]}:</span>
                  <p>{varselI(saerskiltI)}</p>
                  {#if saerskiltI !== null && sendtLinje(saerskiltvarselet)}
                    <p class="dempet">{sendtLinje(saerskiltvarselet)}</p>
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
                {#if kanOppgiDatoen && v.saerskilt}
                  <div class="varselvalgene">
                    {@render klarOverFelt()}
                  </div>
                {/if}
              </li>
            {/if}
            {#each postvarsler as { p, vs } (p.noekkel)}
              {@const navn = `${id(`varselnavn-${p.noekkel}`)} ${id(`gjelder-${p.noekkel}`)}`}
              {@const datoen = postvarseletsDato(p, vs)}
              {@const varsler = kanVaereGittFoer(vs)}
              <li class="varselrad" id={id(`varselrad-${p.noekkel}`)}>
                <span class="punkt">{vs.hjemmel}</span>
                <div class="hva">
                  <h4 id={id(`varselnavn-${p.noekkel}`)}>{KRAVSKJEMA.varselnavn[vs.hjemmel]}</h4>
                  <p class="dempet" id={id(`gjelder-${p.noekkel}`)}>
                    {KRAVSKJEMA.gjelderPost(navnet(p))}
                  </p>
                </div>
                <div class="brevet">
                  <span class="visually-hidden">{KRAVSKJEMA.varselkolonner[2]}:</span>
                  <p>{postvarseltekst(p, vs)}</p>
                  {#if datoen}<p class="dempet">{datoen}</p>{/if}
                  {#if vs.art === 'kravet' && gjeldendeVarselvalg(p, vs).art === 'kravet' && utenKravpost.some((x) => x.hjemmel === vs.hjemmel)}
                    <p class="dempet">{KRAVSKJEMA.utenKravpost(vs.hjemmel)}</p>
                  {/if}
                  {#if varsler.length && p.varsel.art !== 'saken'}
                    {@render erGittFoer(p, navn, varsler)}
                  {/if}
                </div>
                {#if vs.art === 'kravet' && vs.velges?.length}
                  <div class="varselvalgene">
                    {@render hvilketAvVarslene(p, vs.hjemmel, vs.velges)}
                  </div>
                {:else if varsler.length && p.varsel.art === 'saken'}
                  {@render gittFoerRaden(p, navn, varsler)}
                {/if}
              </li>
            {/each}
            {#each utenKravpost as x (x.id)}
              {@const linje = sendtLinje(datertMedBrev(u, x.id))}
              <li class="varselrad">
                <span class="punkt">{x.hjemmel}</span>
                <div class="hva">
                  <h4>{KRAVSKJEMA.varselnavn[x.hjemmel]}</h4>
                  {#if arbeidetI(u, x.id)}<p class="dempet">{arbeidetI(u, x.id)}</p>{/if}
                  <p class="dempet">{KRAVSKJEMA.ingenPostViserTil}</p>
                </div>
                <div class="brevet">
                  <p>{varselI(x.dokument)}</p>
                  {#if linje}<p class="dempet">{linje}</p>{/if}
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
