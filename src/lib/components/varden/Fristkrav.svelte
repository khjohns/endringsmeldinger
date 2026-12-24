<!--
  TE krever fristforlengelse (G-3 i BF-20, prototypen `fristkrav-te.html#nytt-krav`): én rad per
  frist i kontrakten med dagene for den fristen (U-1, KA-U74), og fristen fra fristtabellen for
  prosjektet eller en frist som ikke er registrert (KA-U79). Hver frist har gjeldende frist og ny
  dato, regnet med forlengelsene partene er enige om i andre saker (U-2, D-9, KA-U77). En ny versjon
  har fristene fra forrige versjon, og en frist som tas ut, trekkes (U-10). Skjemaet sender også varselet etter punkt 33.4 alene (U-13), med et
  varsel gitt før utenfor løsningen (U-6), og svaret på forespørselen etter punkt 33.6.2 (U-11).
  Fristene står før varselet og begrunnelsen, og panelet har ikke brevets numre (U-6 og U-8).
  Kommandoen bygges i `fristkrav.ts`, og kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import { KRAVTITTEL } from '#kjerne/frosset/brevtittel.ts';
  import { untrack } from 'svelte';
  import { Plus } from 'lucide-svelte';
  import { dager } from '#kjerne/frosset/tekst.ts';
  import { betegnelsen, hindringenEtter, innholdIFristen } from '#kjerne/spor/frist/format.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { fristeneIKravetStrider } from '#lib/kjernesak/fristsvar.ts';
  import {
    sakenNaa,
    sakenPaaDagen,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Brevskjema from './Brevskjema.svelte';
  import Gjeldendefrist from './Gjeldendefrist.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import { punktetISyne } from './punktetisyne.svelte';
  import Knapp from './Knapp.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import { gittFoerRader } from './gittfoerrader.svelte';
  import { feltfeil, fokuser, iGruppen, type Mangel } from './mangler';
  import { sendeflyt } from './sendeflyt.svelte';
  import Melding from './Melding.svelte';
  import Oppdatersiden from './Oppdatersiden.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Varselmaaten from './Varselmaaten.svelte';
  import Varselveien from './Varselveien.svelte';
  import Datorader, { type Datorad } from './Datorader.svelte';
  import { datoraden, varselsdatoene } from './varselsdatoene';
  import Skjematidslinje from './Skjematidslinje.svelte';
  import { sendelinjen } from './tidslinjelinjene';
  import Valg from './Valg.svelte';
  import Knapperad from './Knapperad.svelte';
  import Korrespondansen from './Korrespondansen.svelte';
  import Sammekorrespondanse from './Sammekorrespondanse.svelte';
  import {
    korrespondansenoekkel,
    lagtTil as kommandoenLagtTil,
    tomKorrespondanse,
    type Korrespondansevalg,
  } from './korrespondansen';
  import { eldreKrav, utgangspunktet } from '#lib/kjernesak/eldrekrav.ts';
  import Forbehold from './Forbehold.svelte';
  import Lagttilmerknader from './Lagttilmerknader.svelte';
  import {
    fristkravet,
    manglerIFristkravet,
    nyFristpost,
    startvalg,
    vedleggIFristkravet,
    type Fristkravvalg,
    type Fristpostvalg,
  } from './fristkrav';
  import { fjernetFraUtkastet, oppdatertFristkrav } from './oppdatertkrav';
  import {
    gjeldendeFrist,
    kravetOgSvaretIFristen,
    nyFrist,
    sakensNavn,
    type GjeldendeFrist,
  } from './fristoversikt';
  import { heleDager } from './fristsvar';
  import { vedleggskart, type VedleggForNySak } from './nysak';
  import { brevMedUtsagn, brevene, forholdetISaken, fristtabellen } from './lesing';
  import {
    HODET,
    FRISTKRAV,
    HOVEDLINJER,
    LEGG_TIL,
    RETTING,
    SKJEMA,
    dagensDato,
    dato,
    kalenderdager,
    KRAVSKJEMA,
    TIDSLINJE,
    VARSLENE,
    VEDERLAGSVARSEL,
  } from './tekster';

  let {
    kjernesak,
    grense,
    u,
    valg = $bindable(null),
    onbrevkontroll,
    onforkast,
    onregistrert,
    ontilSporet,
    sakslenke,
    lagtTil = null,
    onavbrudd,
    onendre = () => {},
    onlagttil = () => {},
    onrett,
  }: {
    kjernesak: Kjernesakkontekst;
    /** Grensen for vedleggene i utkastet (`utkastvedlegg`). */
    grense: VedleggForNySak;
    u: Utledning;
    /** Valgene står når TE går til brevkontrollen og tilbake. `null` fyller skjemaet fra saken. */
    valg?: Fristkravvalg | null;
    onbrevkontroll: (
      k: TilBrevkontrollen & { vedlegg: ReturnType<typeof vedleggIFristkravet> }
    ) => void;
    onforkast: () => void;
    /** Varselet sendt utenfor løsningen er registrert (U-13). */
    onregistrert: () => void;
    /** Til siden for kravet, der varselet sendes, og utkastet står (svar 1 A i #2697). */
    ontilSporet?: () => void;
    /** TE retter varseldatoen i et eget brev, og utkastet står (U-10 i BF-50). */
    onrett?: (gjelder: string) => void;
    /** Lenken til en annen sak i prosjektet, som en forlengelse av en frist står i (U-2). */
    sakslenke?: (sakId: string) => string;
    /**
     * Korrespondansen kravet legges til fra (OV-U80, OV-U98), eller `null` for et krav sendt fra
     * løsningen. Kravet har da ingen begrunnelse og ikke noe varsel (OV-U80).
     */
    lagtTil?: Korrespondansevalg | null;
    /** U-9 i BF-49: korrespondansen lagt til som dokumentasjon uten skjemaet, og det som hindret. */
    onavbrudd?: () => Promise<string | null>;
    /** Tilbake til korrespondansen. */
    onendre?: () => void;
    /** Kravet er lagt til. */
    onlagttil?: () => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  // OV-U118: et krav lagt til, sendt før det siste i sporet, tar utgangspunkt i kravversjonen før det.
  const eldre = $derived(eldreKrav(u, 'frist', lagtTil?.dato));
  const utgangspunkt = $derived(utgangspunktet(u, 'frist', eldre));
  valg = untrack(() => (valg ? oppdatertFristkrav(valg, u, eldre) : startvalg(u, eldre)));
  // svelte-ignore state_referenced_locally
  if (!kjernesak.usikkertUtfall) untrack(() => (valg!.iBrevet = undefined));
  const v = $derived(valg!);

  const tabell = $derived(kjernesak.kontraktsfrister ?? []);
  // Uten tabell står feltene for fristen direkte (#2185). Kommer tabellen ved en ny lasting, må
  // parten velge igjen i en rad som ikke er fylt ut.
  const satt: Record<string, true> = {};
  $effect(() => {
    for (const p of v.frister) {
      if (tabell.length === 0 && p.frist === null) {
        p.frist = 'annen';
        satt[p.noekkel] = true;
      } else if (tabell.length > 0 && satt[p.noekkel]) {
        delete satt[p.noekkel];
        if (p.frist === 'annen' && !p.nummer && !p.navn) p.frist = null;
      }
    }
  });
  /** Bare en frist i forrige versjon kan trekkes. En annen fjernes fra utkastet. */
  const iForrige = (p: Fristpostvalg) =>
    utgangspunkt !== null && innholdIFristen(utgangspunkt).frister.some((f) => f.id === p.id);
  // En frist som var registrert i forrige versjon, er fast. En som ikke var det, kan byttes med en
  // frist i fristtabellen (`fristeneStrider` i kjernen).
  const fastFrist = (p: Fristpostvalg) =>
    p.id !== null &&
    utgangspunkt !== null &&
    innholdIFristen(utgangspunkt).frister.some((f) => f.id === p.id && f.frist_id !== undefined);
  const alleBrev = $derived(brevene(u));
  // En frist i den nye versjonen har dagene byggherren godkjente i svaret, i et lag for fristen
  // eller for hele kravet. Gir varselet i brevkontrollen (KA-U90, U-20 i BF-14).
  const sammeDager = $derived.by(() => {
    const k = svaret ? kravetOgSvaretIFristen(u, alleBrev) : null;
    if (!k) return false;
    const felles = k.felles.flatMap((l) => (l.dager ? [l.dager] : []));
    return v.frister.some((p) => {
      if (p.trukket || typeof p.frist !== 'number') return false;
      const n = heleDager(p.dager);
      const frist = k.frister.find((f) => f.fristId === p.frist);
      const godkjent = [...felles, ...(frist?.lagene.map((l) => l.dager) ?? [])];
      return !!n && godkjent.includes(n);
    });
  });
  const brevMed = (dokument: string | null | undefined) =>
    alleBrev.find((b) => b.id === dokument) ?? null;
  const paaberopelsen = $derived(brevMed(u.spor.forhold.gjeldendeKrav?.dokument));
  const forholdet = $derived(forholdetISaken(u));
  const forrige = $derived(brevMed(utgangspunkt?.dokument));
  const svaret = $derived(eldre ? null : brevMed(u.spor.frist.gjeldendeSvar?.dokument));
  // Varselet etter punkt 33.4 kravet følger etter, og datoen etter en retting (U-10 i BF-50,
  // LV-U83). Har saken ikke noe, er dette kravet varselet (U-6).
  const varselsdatoer = $derived(varselsdatoene(sakenNaa(u), '33.4'));
  const varselet = $derived(varselsdatoer.varselet);
  const varselbrev = $derived(varselet?.brev ?? null);
  const kanRette = $derived(
    !!varselet && !!onrett && kjernesak.handlinger.includes(`rette_datoen:${varselet.id}`)
  );
  const hindringPunkt = $derived(hindringenEtter(u.spor.forhold.gjeldendeKrav));
  const iDag = dagensDato();
  const klarOver = $derived(varselsdatoer.klarOver);

  // U-13: varselet alene kan sendes før det første kravet, når kjernen tilbyr det (VS-U15, VS-U16).
  // Det sendes fra siden for kravet, og kravskjemaet sier hvor (svar 1 A i #2697).
  const kanSende = $derived(kjernesak.handlinger.includes('sende_varsel:frist'));
  const kanRegistrere = $derived(kjernesak.handlinger.includes('varsle:frist'));
  const kanVarsle = $derived(
    !lagtTil &&
      !forrige &&
      kjernesak.handlinger.includes('krav:frist') &&
      (kanSende || kanRegistrere)
  );
  // U-11: forespørselen etter punkt 33.6.2 TE kan svare på, og brevet den står i.
  const foresporsel = $derived(
    v.hva === 'varsel' || lagtTil
      ? null
      : (kjernesak.tilbudte.find((h) => h.type === 'svare_paa_foresporsel')?.gjelder ?? null)
  );
  const foresporselsbrev = $derived(foresporsel ? brevMedUtsagn(u, foresporsel) : null);
  /**
   * Varselet alene, svaret etter punkt 33.6.2 annet ledd b, eller kravet med dagene. Før TE har
   * svart på om dagene kan beregnes, er skjemaet `ubesvart` og viser bare spørsmålet (#3338).
   */
  const modus = $derived(
    v.hva === 'varsel'
      ? 'varsel'
      : !foresporselsbrev || v.bokstav === 'a'
        ? 'krav'
        : v.bokstav === 'b'
          ? 'svar'
          : 'ubesvart'
  );
  const varsel = $derived(modus === 'varsel');
  const bokstavB = $derived(modus === 'svar');
  const medDagene = $derived(modus === 'krav');
  // Varselet alene registreres bare når kjernen tilbyr det (VS-U16). I kravet kan varselet gitt
  // før, utenfor løsningen, oppgis når saken ikke har et (U-6, OV-U5).
  const utenfor = $derived(
    !lagtTil && (varsel ? kanRegistrere : !varselbrev && medDagene) ? v.utenfor : null
  );
  const registreres = $derived(varsel && utenfor !== null);

  // Radene uten et navn nummereres bare seg imellom (U-1).
  const utenNavn = $derived(v.frister.filter((p) => !delene(p).navn));
  /** Navnet fristen står med i skjemaet og panelet, som i brevet (`betegnelsen` i kjernen). */
  function navnet(p: Fristpostvalg): string {
    const d = delene(p);
    return d.navn ? betegnelsen(d) : FRISTKRAV.nyFrist(utenNavn.indexOf(p) + 1, utenNavn.length);
  }
  /** Nummeret og navnet i fristtabellen eller i raden, `navn` tom før fristen har et (U-1). */
  function delene(p: Fristpostvalg): { nummer: string | null; navn: string } {
    if (typeof p.frist === 'number') {
      const f = tabell.find((x) => x.fristId === p.frist);
      if (f) return { nummer: f.nummer, navn: f.navn };
    }
    return { nummer: p.nummer.trim() || null, navn: p.navn.trim() };
  }

  /** Valgene slik kommandoen leser dem: et varsel utenfor bare der skjemaet viser det. */
  const gjeldende = $derived({ ...v, utenfor });
  // #2763 4b: kjernens avvisning av fristene mot de tidligere kravversjonene, med fristen den gjelder.
  const strid = $derived.by(() => {
    const k = fristkravet(gjeldende, foresporsel);
    return k.type === 'krav' && k.innhold
      ? fristeneIKravetStrider(
          k as { innhold: Record<string, unknown> },
          sakenPaaDagen(u, lagtTil?.dato || null)
        )
      : null;
  });
  // OV-U80: et krav lagt til har ingen begrunnelse.
  const mangler = $derived(
    manglerIFristkravet(gjeldende, uid, navnet, foresporsel, strid).filter(
      (m) => !lagtTil || m.felt !== id('begrunnelse')
    )
  );
  const kommandoLagtTil = $derived(
    lagtTil ? kommandoenLagtTil(fristkravet(gjeldende) as { type: 'krav' }, lagtTil) : null
  );
  const vedleggLagtTil = $derived(vedleggskart(lagtTil?.vedlegg ?? []));
  const kommando = $derived(fristkravet(gjeldende, foresporsel));
  // LV-U74: forbeholdet står sist i kravet. Et krav lagt til har ikke noe forbehold (OV-U80).
  const medForbehold = $derived(medDagene && !lagtTil);
  const vedlegg = $derived(vedleggIFristkravet(gjeldende));
  const foersteMangel = $derived(mangler[0]);
  /**
   * En lukket frist uten frist, navn eller dager har «Fyll ut» i stedet for «Endre» (#3143). En
   * frist som står to ganger, er fylt ut og har «Endre».
   */
  const fylt = (p: Fristpostvalg) =>
    p.frist !== null && (p.frist !== 'annen' || p.navn.trim() !== '') && !!heleDager(p.dager);
  const ventendePunkt = $derived(
    !foersteMangel
      ? undefined
      : foersteMangel.felt === id('bokstav')
        ? 'bokstav'
        : foersteMangel.felt === id('grunn-b')
          ? 'grunn-b'
          : foersteMangel.felt === id('begrunnelse')
            ? 'begrunnelse'
            : foersteMangel.post || foersteMangel.felt === id('legg-til')
              ? 'frister'
              : '33.4'
  );
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  const feil = (felt: string): string | null => flyt.feil(mangler.find((m) => m.felt === id(felt)));
  // U-8 i BF-51: varselet gitt før lukkes med «Ferdig» og åpnes med «Endre».
  const VARSELRADEN = '33.4';
  const varselmangler = $derived(mangler.filter((m) => m.felt.startsWith(id('utenfor-'))));
  const raden = gittFoerRader({
    id,
    mangler: () => varselmangler,
    aapne: untrack(() => (varselmangler.length ? [VARSELRADEN] : [])),
  });
  const varselfeil = (felt: string): string | null => {
    const m = varselmangler.find((x) => x.felt === id(felt));
    return raden.viserMangelen(m) ? feltfeil(m) : flyt.feil(m);
  };
  async function siGittFoer() {
    v.utenfor = v.utenforBeholdt ?? tomKorrespondanse();
    await raden.endre(VARSELRADEN);
  }
  async function giIBrevet() {
    v.utenforBeholdt = v.utenfor;
    v.utenfor = null;
    await raden.angre(VARSELRADEN);
  }
  const begrunnelseFeil = $derived(feil('begrunnelse'));
  let oppsummering = $state<HTMLElement | null>(null);

  const dagene = (p: Fristpostvalg) => {
    const d = heleDager(p.dager);
    return d === undefined ? FRISTKRAV.dagerMangler : dager(d);
  };
  const skjemapunkter = $derived([
    ...(modus === 'ubesvart'
      ? [
          {
            punkt: 'bokstav',
            navn: FRISTKRAV.kanBeregne,
            aktiv: true,
            linjer: [{ tekst: SKJEMA.ikkeBesvart, lag: null }],
          },
        ]
      : []),
    // Skjemaets rekkefølge, uten brevets numre: fristene, varselet og begrunnelsen (U-6 og U-8 i
    // BF-20). Svaret etter bokstav b har varselet før grunnen.
    ...(medDagene
      ? [
          {
            punkt: 'frister',
            navn: FRISTKRAV.fristerTittel,
            aktiv: ventendePunkt === 'frister',
            // Fristene står som poster i panelet (#2944).
            linjer: [],
          },
        ]
      : []),
    ...(!lagtTil && (varsel || medDagene || varselbrev)
      ? [
          {
            punkt: '33.4',
            navn: FRISTKRAV.varselTittel,
            aktiv: ventendePunkt === '33.4',
            linjer: [
              {
                tekst: varsel
                  ? FRISTKRAV.dette.varsel
                  : varselbrev
                    ? KRAVSKJEMA.gittI(varselbrev)
                    : utenfor
                      ? FRISTKRAV.gittFoer
                      : KRAVSKJEMA.gisIBrevet,
                lag: null,
              },
            ],
          },
        ]
      : []),
    ...(bokstavB
      ? [
          {
            punkt: 'grunn-b',
            navn: FRISTKRAV.grunnBTittel,
            aktiv: ventendePunkt === 'grunn-b',
            linjer: [{ tekst: v.grunnB.trim() ? SKJEMA.skrevet : SKJEMA.ikkeSkrevet, lag: null }],
          },
        ]
      : []),
    ...(medDagene && !lagtTil
      ? [
          {
            punkt: 'begrunnelse',
            navn: FRISTKRAV.begrunnelseTittel,
            aktiv: ventendePunkt === 'begrunnelse',
            linjer: [
              { tekst: v.begrunnelse.trim() ? SKJEMA.skrevet : SKJEMA.ikkeSkrevet, lag: null },
            ],
          },
        ]
      : []),
    ...(medForbehold
      ? [
          {
            punkt: 'forbehold',
            navn: KRAVSKJEMA.forbeholdPunkt,
            aktiv: false,
            linjer: [
              { tekst: v.forbehold.trim() ? SKJEMA.skrevet : SKJEMA.ikkeSkrevet, lag: null },
            ],
          },
        ]
      : []),
  ]);
  // Panelet er det samme som i vederlagskravet (#2696). Et punkt lenker til overskriften i skjemaet,
  // og en frist til raden (#2944).
  const anker = (punkt: string) =>
    id(punkt === '33.4' ? 'sp-varsel' : punkt === 'bokstav' ? punkt : `sp-${punkt}`);
  const panelet = $derived(
    skjemapunkter.map((p) => ({
      id: anker(p.punkt),
      tittel: p.navn,
      status: p.linjer.map((l) => l.tekst),
      venter: !!p.aktiv,
      poster:
        p.punkt === 'frister'
          ? v.frister.map((q) => {
              const d = delene(q);
              return {
                noekkel: q.noekkel,
                anker: id(`rad-${q.noekkel}`),
                betegnelse: d.nummer ?? '',
                beskrivelse: d.navn || navnet(q),
                verdi: q.trukket ? FRISTKRAV.trekkes : dagene(q),
                trukket: q.trukket,
              };
            })
          : undefined,
    }))
  );
  const aktivt = punktetISyne(() => panelet.map((p) => p.id));
  // Datoene ved varselet etter punkt 33.4 som rader (#3019). Løsningen vurderer ikke dagene.
  const varselrader = $derived.by((): Datorad[] => {
    const R = KRAVSKJEMA.datorader;
    const fraSaken = varsel ? null : varselet;
    // Uten datoen TE ble klar over forholdet, står bare et varsel saken alt har.
    if (!klarOver && !fraSaken) return [];
    const iBrevet = varsel ? !registreres : !fraSaken && !utenfor;
    const varslet = fraSaken ? fraSaken.dato : iBrevet ? iDag : utenfor?.dato || null;
    const tidBrukt = klarOver && varslet ? kalenderdager(klarOver.dato, varslet) : null;
    return [
      ...(klarOver
        ? [
            {
              navn: R.klarOverForholdet,
              verdi: dato(klarOver.dato),
              kilde: FRISTKRAV.oppgittI(klarOver.brev),
            },
          ]
        : []),
      ...(fraSaken
        ? datoraden(R.varslet, fraSaken)
        : varslet
          ? [{ navn: iBrevet ? R.varsles : R.varslet, verdi: dato(varslet) }]
          : []),
      // Et varsel datert før datoen TE ble klar over forholdet, gir ingen dager.
      ...(tidBrukt !== null && tidBrukt >= 0
        ? [
            {
              navn: R.tidBrukt,
              verdi: R.kalenderdager(tidBrukt),
              sum: true,
            },
          ]
        : []),
    ];
  });
  const fristdatoer = $derived(new Map(kjernesak.fristdatoer.map((d) => [d.fristId, d])));
  const datoFor = (p: Fristpostvalg) =>
    typeof p.frist === 'number' ? (fristdatoer.get(p.frist) ?? null) : null;
  // Gjeldende frist regnes uten forlengelsene i denne saken (KA-U77 «andre saker», HF-U5).
  const fristtabell = $derived(fristtabellen(kjernesak, sakslenke));
  const gjeldendeFor = (fristId: number | null): GjeldendeFrist =>
    fristId === null ? null : gjeldendeFrist(fristId, fristtabell);
  /** Datoen som gjelder nå: gjeldende frist når den kan regnes, ellers datoen i kontrakten. */
  const datoenNaa = (g: GjeldendeFrist) =>
    g?.art === 'kjent' ? g.dato : g?.art === 'ukjent' ? g.iKontrakten : null;
  // Fristene i fristtabellen med datoen i kontrakten, og en frist som ikke er registrert (KA-U79).
  // En frist som står i en annen post, er ikke et valg: kjernen avviser samme frist to ganger
  // (`fristeneStrider`, #2700).
  const fristvalgFor = (p: Fristpostvalg) => [
    ...tabell
      .filter(
        (f) =>
          f.fristId === p.frist ||
          !v.frister.some((q) => q.noekkel !== p.noekkel && q.frist === f.fristId)
      )
      .map((f) => {
        const d = fristdatoer.get(f.fristId);
        const naa = datoenNaa(gjeldendeFor(f.fristId));
        return {
          verdi: String(f.fristId),
          tekst:
            d && naa ? FRISTKRAV.fristvalg(betegnelsen(f), naa, d.dagmulktbelagt) : betegnelsen(f),
        };
      }),
    { verdi: 'annen', tekst: FRISTKRAV.ikkeRegistrert },
  ];

  // Én frist er åpen om gangen, og en ny, tom frist står åpen (prototypen `#nytt-krav`).
  let aapen = $state<string | null>(
    untrack(() => v.frister.find((p) => p.id === null && p.frist === null)?.noekkel ?? null)
  );
  async function aapne(p: Fristpostvalg) {
    aapen = p.noekkel;
    // En fast frist fra forrige versjon har ikke valget av fristen.
    await fokuser(() =>
      iGruppen(
        document.getElementById(
          id(`${fastFrist(p) ? 'dager' : tabell.length ? 'frist' : 'nummer'}-${p.noekkel}`)
        )
      )
    );
  }
  async function lukk(p: Fristpostvalg) {
    aapen = null;
    await fokuser(() => document.getElementById(id(`endre-${p.noekkel}`)));
  }
  async function leggTil() {
    const p = nyFristpost();
    v.frister.push(p);
    await aapne(p);
  }
  async function fjern(p: Fristpostvalg) {
    const i = v.frister.indexOf(p);
    v.frister.splice(i, 1);
    fjernetFraUtkastet(v, p.id);
    aapen = null;
    await fokuser(() => document.getElementById(id('legg-til')));
  }
  async function visPost(noekkel: string, e: MouseEvent) {
    const p = v.frister.find((q) => q.noekkel === noekkel);
    if (!p) return;
    e.preventDefault();
    if (p.trukket) await fokuser(() => document.getElementById(id(`endre-${p.noekkel}`)));
    else await aapne(p);
  }
  let forbeholdAapent = $state(untrack(() => !!v.forbehold.trim()));
  function visPunkt(punkt: string) {
    if (punkt === anker('forbehold')) forbeholdAapent = true;
  }
  async function trekk(p: Fristpostvalg) {
    p.trukket = !p.trukket;
    if (p.trukket) await lukk(p);
  }
  // Til feltet, også når fristen alt er åpen (#2944).
  async function gaaTil(m: Mangel, e: Event) {
    if (!varsel && varselmangler.includes(m)) {
      e.preventDefault();
      raden.aapne(VARSELRADEN);
      await fokuser(() => document.getElementById(m.felt));
      return;
    }
    const p = m.post && v.frister.find((q) => q.noekkel === m.post);
    if (!p) return;
    e.preventDefault();
    aapen = p.noekkel;
    await fokuser(() => iGruppen(document.getElementById(m.felt)));
  }

  // Snarveien (BF-20 U-4).
  const snarvei = $derived.by(() => {
    const med = v.frister.flatMap((p) => {
      const d = datoFor(p);
      return !p.trukket && d && (heleDager(p.dager) ?? 0) > 0 ? [{ p, dato: d.dato }] : [];
    });
    const seneste = med.sort((a, b) => b.dato.localeCompare(a.dato))[0];
    if (!seneste) return null;
    const kilde = seneste.p;
    const senere = tabell
      .flatMap((f) => {
        const d = fristdatoer.get(f.fristId);
        return d && d.dato > seneste.dato && !v.frister.some((p) => p.frist === f.fristId)
          ? [{ f, dato: d.dato }]
          : [];
      })
      .sort((a, b) => a.dato.localeCompare(b.dato))
      .map((x) => x.f);
    if (!senere.length) return null;
    const k = delene(kilde);
    return {
      kilde,
      senere,
      tekst: FRISTKRAV.snarvei(
        dager(heleDager(kilde.dager)!),
        senere.map((f) => FRISTKRAV.omtale(f.nummer, f.navn)),
        FRISTKRAV.omtale(k.nummer, k.navn)
      ),
    };
  });
  async function brukSnarvei() {
    if (!snarvei) return;
    const { kilde, senere } = snarvei;
    const nye = senere.map((f) => ({ ...nyFristpost(), frist: f.fristId, dager: kilde.dager }));
    v.frister.push(...nye);
    await fokuser(() => document.getElementById(id(`endre-${nye[0]!.noekkel}`)));
  }

  // Datoene TE fyller ut, og dagen brevet sendes (U-10 og U-13 i BF-52).
  const utfylt = $derived([
    ...(utenfor?.dato
      ? [
          {
            naar: utenfor.dato,
            hva: VARSLENE.navn('33.4'),
            kilde: varsel ? VEDERLAGSVARSEL.oppgisIVarselet : KRAVSKJEMA.oppgisIKravet,
          },
        ]
      : []),
    ...(!lagtTil && (registreres || modus === 'ubesvart')
      ? []
      : sendelinjen(lagtTil, {
          sendes: varsel
            ? TIDSLINJE.varseletSendes
            : bokstavB
              ? TIDSLINJE.svaretSendes
              : KRAVSKJEMA.tidslinjeSendes,
          sendt: KRAVSKJEMA.tidslinjeSendt,
        })),
  ]);
  // Fristene i tidslinja med ny dato, i den rekkefølgen de får hvis kravet godtas (U-5, U-2).
  const fristeneITidslinja = $derived(
    tabell.flatMap((f) => {
      const d = fristdatoer.get(f.fristId);
      if (!d) return [];
      const p =
        modus === 'krav' ? v.frister.find((q) => q.frist === f.fristId && !q.trukket) : undefined;
      const n = p ? heleDager(p.dager) : undefined;
      const g = gjeldendeFor(f.fristId);
      const naa = datoenNaa(g) ?? d.dato;
      const ny = n ? nyFrist(g, n) : null;
      const kilde = [
        n ? FRISTKRAV.krevd(dager(n), ny ? naa : null) : null,
        n && !ny ? FRISTKRAV.nyDatoUkjent : null,
        d.dagmulktbelagt ? FRISTKRAV.dagmulkt : null,
      ];
      return [
        {
          noekkel: `frist-${f.fristId}`,
          naar: ny ?? naa,
          hva: betegnelsen(f),
          kilde: kilde.filter((x) => x !== null).join(' · '),
          krevd: !!n,
        },
      ];
    })
  );

  function seBrevet() {
    // Etter et usikkert utfall er det brevet som ble sendt, som kan være lagret (#3466).
    if (!mangler.length && !(kjernesak.usikkertUtfall && v.iBrevet))
      v.iBrevet = $state.snapshot(v.frister);
    return flyt.send({
      mangler: mangler.length ? () => oppsummering : null,
      lagtTil: kommandoLagtTil
        ? { kommando: kommandoLagtTil, vedlegg: vedleggLagtTil, ferdig: onlagttil }
        : null,
      kommando,
      vedlegg,
      registrert: registreres ? onregistrert : null,
      kanIkkeLages: HOVEDLINJER.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({
          kommando,
          vedlegg,
          ...brevet,
          // Som panelet: hver frist med dagene og en frist som trekkes (U-10), eller varselet eller svaret.
          virkninger:
            modus === 'varsel'
              ? [FRISTKRAV.virkningVarsel(klarOver ? kalenderdager(klarOver.dato, iDag) : null)]
              : modus === 'svar'
                ? [FRISTKRAV.virkningB]
                : [
                    ...(varselbrev || utenfor ? [] : [FRISTKRAV.virkningVarseletIBrevet]),
                    ...(svaret && sammeDager ? [KRAVSKJEMA.sammeDager(svaret)] : []),
                    ...(svaret ? [KRAVSKJEMA.virkningNyttBrev(svaret)] : []),
                  ],
        }),
    });
  }
</script>

{#snippet datoene()}
  {#if varselrader.length}<Datorader rader={varselrader} />{/if}
{/snippet}

{#snippet varselUtenfor()}
  <div class="innrykk">
    <Korrespondansen
      id={(felt) => id(korrespondansenoekkel('utenfor', felt))}
      bind:valg={v.utenfor!}
      feil={(felt) => varselfeil(korrespondansenoekkel('utenfor', felt))}
      {grense}
      dokumentetNaar={varsel ? undefined : KRAVSKJEMA.dokumentetNaar}
      kapittelB
    >
      {#snippet etterTypen()}
        <Sammekorrespondanse
          navn={id('utenfor-samme')}
          hva="varsel"
          {u}
          part={kjernesak.part}
          bind:valg={v.utenfor!}
        />
      {/snippet}
    </Korrespondansen>
  </div>
{/snippet}

{#snippet felt(
  p: Fristpostvalg,
  navn: 'nummer' | 'navn' | 'dager',
  etikett: string,
  etter: string | null = null,
  nyDato: string | null | undefined = undefined,
  gjeldende: string | null = null
)}
  {@const fid = id(`${navn}-${p.noekkel}`)}
  {@const f = feil(`${navn}-${p.noekkel}`)}
  <Linjefelt
    id={fid}
    {etikett}
    enhet={navn === 'dager' ? 'dager' : undefined}
    bredde={navn === 'navn' ? 'tekst' : navn === 'nummer' ? 'kort' : 'tall'}
    inputmode={navn === 'dager' ? 'numeric' : undefined}
    bind:verdi={p[navn]}
    feil={f}
    etter={[gjeldende ?? '', nyDato ? `${fid}-ny` : '', etter ? `${fid}-etter` : '']}
    paakrevd={navn !== 'nummer'}
    valgfri={navn === 'nummer'}
  >
    <!-- Den levende regionen står fra start, så den nye datoen leses opp når den kommer (#1636). -->
    {#if nyDato !== undefined}<p class="dempet" id={`${fid}-ny`} aria-live="polite">
        {nyDato ?? ''}
      </p>{/if}
    {#if etter}<p class="dempet" id={`${fid}-etter`}>{etter}</p>{/if}
  </Linjefelt>
{/snippet}

{#snippet fristrad(p: Fristpostvalg)}
  {@const ny = p.id === null && forrige !== null}
  {@const sid = id(`frist-${p.noekkel}`)}
  {@const fFeil = feil(`frist-${p.noekkel}`)}
  {@const d = datoFor(p)}
  {@const g = gjeldendeFor(typeof p.frist === 'number' ? p.frist : null)}
  {@const nyDato = nyFrist(g, heleDager(p.dager) ?? 0)}
  {@const deler = delene(p)}
  {@const aapnet = aapen === p.noekkel && !p.trukket}
  {@const velges = !fastFrist(p) && tabell.length > 0}
  <!-- Valget har datoen, så linja om gjeldende frist står bare når den sier mer (#2700). -->
  {@const gjeldendeLinje =
    p.frist !== null && !(velges && d && g?.art === 'kjent' && !g.forlengelser.length)}
  <li
    class="frist"
    id={id(`rad-${p.noekkel}`)}
    class:trukket={p.trukket}
    class:aapen-post={aapnet}
    aria-labelledby={`${sid}-tittel`}
  >
    {#if aapnet}
      <div class="frist-hode">
        <h4 id={`${sid}-tittel`}>{navnet(p)}</h4>
        {#if ny}<span class="merke">{FRISTKRAV.nyIBrevet}</span>{/if}
        {#if d?.dagmulktbelagt}<span class="merke">{FRISTKRAV.dagmulktMerke}</span>{/if}
      </div>
      {#if velges}
        <Valg
          navn={sid}
          spoersmaal={FRISTKRAV.fristEtikett}
          valg={fristvalgFor(p)}
          bind:verdi={
            () => (p.frist === null ? null : String(p.frist)),
            (x) => (p.frist = x === null || x === 'annen' ? x : Number(x))
          }
          feil={fFeil}
          lett
          stablet
        />
      {/if}
      {#if gjeldendeLinje}
        <Gjeldendefrist
          {g}
          registrert={p.frist !== 'annen' || kjernesak.kontraktsfrister === null}
          {sakslenke}
          tillegg={FRISTKRAV.iTillegg}
          id={`${sid}-gjeldende`}
        />
      {/if}
      {#if p.frist === 'annen'}
        <p class="dempet">{FRISTKRAV.ikkeRegistrertHjelp}</p>
        {@render felt(p, 'nummer', FRISTKRAV.nummerEtikett)}
        {@render felt(p, 'navn', FRISTKRAV.navnEtikett)}
      {/if}
      {@render felt(
        p,
        'dager',
        FRISTKRAV.dagerEtikett,
        FRISTKRAV.delAvArbeidene,
        nyDato ? FRISTKRAV.nyDato(nyDato, d?.dagmulktbelagt ?? false) : null,
        gjeldendeLinje && ((typeof p.frist === 'number' && g) || p.frist === 'annen')
          ? `${sid}-gjeldende`
          : null
      )}
      <div class="postfot">
        <Knapp variant="primaer" onclick={() => lukk(p)}>{FRISTKRAV.ferdig}</Knapp>
        {#if iForrige(p)}
          <Knapp variant="lenke" iFlukt dempet onclick={() => trekk(p)}
            >{FRISTKRAV.trekkTekst}</Knapp
          >
        {:else if v.frister.length > 1}
          <Knapp variant="lenke" iFlukt dempet onclick={() => fjern(p)}>{FRISTKRAV.fjern}</Knapp>
        {/if}
      </div>
    {:else}
      {@const n = heleDager(p.dager)}
      <div class="linje">
        <span class="nr">{deler.nummer ?? ''}</span>
        <h4 class="navn" id={`${sid}-tittel`}>
          <span class="visually-hidden">{navnet(p)}</span><span aria-hidden="true"
            >{#if deler.nummer}<span class="nr-smal">{deler.nummer}</span>{/if}{deler.navn ||
              navnet(p)}</span
          >
          {#if ny}<span class="merke">{FRISTKRAV.nyIBrevet}</span>{/if}
          {#if d?.dagmulktbelagt}<span class="merke">{FRISTKRAV.dagmulktMerke}</span>{/if}
        </h4>
        <p class="dato-celle naa-celle">
          <span class="visually-hidden">{FRISTKRAV.kolonner[2]}:</span><span
            class="prefiks-smal"
            aria-hidden="true">{FRISTKRAV.kolonner[2]}</span
          >{g?.art === 'kjent' ? dato(g.dato) : '–'}
        </p>
        <p class="dager-celle" class:mangler-tekst={!p.trukket && !n}>
          <span class="visually-hidden">{FRISTKRAV.kolonner[3]}:</span>{p.trukket
            ? FRISTKRAV.trekkes
            : n
              ? dager(n)
              : FRISTKRAV.dagerMangler}
        </p>
        <p class="dato-celle ny-celle">
          {#if nyDato && !p.trukket}<span class="visually-hidden">{FRISTKRAV.kolonner[4]}:</span
            ><span class="prefiks-smal" aria-hidden="true">{FRISTKRAV.kolonner[4]}</span>{dato(
              nyDato
            )}{:else if !p.trukket && (p.frist === 'annen' || g?.art === 'ukjent')}<span
              class="visually-hidden">{FRISTKRAV.kolonner[4]}:</span
            ><span class="prefiks-smal" aria-hidden="true">{FRISTKRAV.kolonner[4]}</span><span
              class="ukjent"
              >{p.frist === 'annen' ? FRISTKRAV.ikkeRegistrertKort : FRISTKRAV.kanIkkeRegnes}</span
            >{/if}
        </p>
        <Knapp
          variant="lenke"
          kompakt
          dempet={p.trukket || fylt(p)}
          id={id(`endre-${p.noekkel}`)}
          aria-label={p.trukket
            ? FRISTKRAV.angreTrekk(navnet(p))
            : (fylt(p) ? FRISTKRAV.endreFrist : FRISTKRAV.fyllUtFrist)(navnet(p))}
          onclick={() => (p.trukket ? trekk(p) : aapne(p))}
          >{p.trukket ? FRISTKRAV.angre : fylt(p) ? FRISTKRAV.endre : FRISTKRAV.fyllUt}</Knapp
        >
        {#if g?.art === 'kjent' && g.forlengelser.length && !p.trukket}<p class="under">
            {FRISTKRAV.forlengetI(
              g.forlengelser.map((f) => ({
                dager: f.dager,
                sak: sakensNavn(f),
              }))
            )}
          </p>{/if}
        {#if p.trukket}<p class="under virkning">
            {FRISTKRAV.trukketMerk(FRISTKRAV.omtale(deler.nummer, deler.navn))}
          </p>{/if}
      </div>
    {/if}
  </li>
{/snippet}

<Brevskjema
  id={id('tittel')}
  tittel={modus === 'krav' || modus === 'ubesvart' ? KRAVTITTEL.frist : FRISTKRAV.titler[modus]}
  {kjernesak}
  {u}
  avsender="TE"
  sendes={!registreres}
  spor={['frist']}
  oppfolging={foresporselsbrev
    ? { linje: HODET.svar(foresporselsbrev), brev: foresporselsbrev }
    : eldre
      ? {
          linje: paaberopelsen ? HODET.forholdet(forholdet?.navn ?? null, paaberopelsen) : null,
          brev: paaberopelsen,
        }
      : forrige
        ? { linje: HODET.erstatter(forrige), brev: forrige }
        : paaberopelsen
          ? { linje: HODET.forholdet(forholdet?.navn ?? null, paaberopelsen), brev: paaberopelsen }
          : null}
  {lagtTil}
  oppdatertMed={varsel
    ? null
    : brevMed(u.spor.frist.krav.find((k) => k.id === v.oppdatertMed)?.dokument)}
  staarEndret={(v.staar ?? []).flatMap((x) => {
    const p = v.frister.find((q) => q.id === x);
    if (!p) return [];
    const d = delene(p);
    return [d.navn ? FRISTKRAV.omtale(d.nummer, d.navn) : navnet(p)];
  })}
  avbrudd={onavbrudd ? { hva: 'krav', leggTil: onavbrudd } : null}
  part={kjernesak.part}
  {onendre}
  {flyt}
  {mangler}
  manglerTittel={SKJEMA.mangler}
  ongaa={gaaTil}
  bind:oppsummering
  forkastTekst={varsel ? FRISTKRAV.forkastVarselet : FRISTKRAV.forkastTekst}
  {onforkast}
  knapp={{
    tekst: lagtTil
      ? LEGG_TIL.leggTilKravet
      : registreres
        ? FRISTKRAV.registrer
        : HOVEDLINJER.seBrevet,
    onclick: seBrevet,
    opptatt: (registreres || !!lagtTil) && kjernesak.sender,
  }}
>
  {#snippet panel()}
    <Kravpunkter
      punkter={panelet}
      aktiv={aktivt.punkt}
      venter={panelet.find((p) => p.venter)?.id ?? null}
      onpunkt={visPunkt}
      onpost={visPost}
      levende
    />
  {/snippet}
  {#snippet tidslinje()}
    <Skjematidslinje
      {u}
      spor="frist"
      regler={kjernesak.regler}
      {utfylt}
      frister={fristeneITidslinja}
    />
  {/snippet}

  {#if kanVarsle && !varsel && ontilSporet}
    <Varselveien spor="frist" {kanSende} ontil={ontilSporet} />
  {/if}

  {#if foresporsel && foresporselsbrev}
    <Spoersmaal>
      <p class="status">
        {FRISTKRAV.foresporsel(
          foresporselsbrev,
          foresporselsbrev.sendt ?? foresporselsbrev.registrert,
          kalenderdager(foresporselsbrev.sendt ?? foresporselsbrev.registrert, iDag),
          foresporselsbrev.sendt ? foresporselsbrev.registrert : null
        )}
      </p>
      <Knapperad
        navn={id('bokstav')}
        spoersmaal={FRISTKRAV.kanBeregne}
        hjemmel={['33.6.2 annet ledd']}
        valg={FRISTKRAV.bokstavValg}
        bind:verdi={
          () => v.bokstav,
          (x) => {
            if (v.bokstav === null) flyt.nullstillForsoeket();
            v.bokstav = x;
          }
        }
        feil={feil('bokstav')}
      />
    </Spoersmaal>
  {/if}

  {#if medDagene}
    <Spoersmaal
      id={id('sp-frister')}
      tittel={FRISTKRAV.fristerTittel}
      aktiv={ventendePunkt === 'frister'}
      hjemmel={[hindringPunkt, '33.6.1']}
    >
      <p class="dempet">{FRISTKRAV.fristerHjelp}</p>
      {#if kjernesak.kontraktsfrister === null}
        <Melding art="feil" levende={false} tekst={FRISTKRAV.ingenFristtabell}>
          {#snippet handling()}<Oppdatersiden {kjernesak} fokus={id('sp-frister')} />{/snippet}
        </Melding>
      {/if}
      {#if forrige}<p class="dempet">{FRISTKRAV.trekkHjelp}</p>{/if}
      <!-- Ved fristene, ikke i hodet: trekket gjelder dem (oppdragsgiver 17.12 i #3064). -->
      {#if eldre}<p class="dempet">{FRISTKRAV.eldre(forrige, lagtTil!.dato)}</p>{/if}
      <div class="tabell">
        {#if v.frister.some((p) => p.noekkel !== aapen || p.trukket)}
          <div class="kolonner" aria-hidden="true">
            {#each FRISTKRAV.kolonner as k, i (k)}{#if i !== 2}<span>{k}</span>{/if}{/each}
            <span></span>
          </div>
        {/if}
        <ul class="frister">
          {#each v.frister as p (p.noekkel)}
            {@render fristrad(p)}
          {/each}
        </ul>
      </div>
      {#if snarvei}
        <div class="snarvei">
          <Knapp variant="lenke" iFlukt onclick={brukSnarvei}>{snarvei.tekst}</Knapp>
        </div>
      {/if}
      <div class="leggtil">
        <Knapp variant="lenke" kompakt id={id('legg-til')} onclick={leggTil}
          ><Plus size={16} aria-hidden="true" />{FRISTKRAV.leggTil}</Knapp
        >
      </div>
    </Spoersmaal>
  {/if}

  {#if !lagtTil && (varsel || medDagene || varselbrev)}
    <Spoersmaal
      id={id('sp-varsel')}
      tittel={FRISTKRAV.varselTittel}
      aktiv={ventendePunkt === '33.4'}
      hjemmel={['33.4']}
    >
      {#if varsel || varselbrev}{@render datoene()}{/if}
      {#if varsel}
        {#if !registreres}<p class="virkning">{KRAVSKJEMA.virkningVarselet}</p>{/if}
        {#if kanSende && kanRegistrere}
          <Varselmaaten
            sendtFoer={!!utenfor}
            onbytt={() => (v.utenfor = v.utenfor ? null : tomKorrespondanse())}
          />
        {/if}
        {#if utenfor}{@render varselUtenfor()}{/if}
      {:else if varselbrev}
        {#if kanRette && varselet}
          <Knapp variant="lenke" iFlukt onclick={() => onrett?.(varselet.id)}
            >{RETTING.egetBrevLenke}</Knapp
          >
        {/if}
      {:else if utenfor}
        {@const lukket = !raden.erAapen(VARSELRADEN)}
        <div class="status" class:med-endre={lukket}>
          <p id={id('varselet-gitt')}>
            {utenfor.type && utenfor.dato
              ? KRAVSKJEMA.gittIDokumentetKort(utenfor.type, utenfor.dato)
              : `${FRISTKRAV.gittFoer}.`}
          </p>
          {#if lukket}
            <Knapp
              variant="lenke"
              dempet
              id={id(`endre-varsel-${VARSELRADEN}`)}
              aria-describedby={id('varselet-gitt')}
              onclick={() => raden.endre(VARSELRADEN)}>{FRISTKRAV.endre}</Knapp
            >
            {#each utenfor.vedlegg as fil (fil.vedlegg_id)}
              <p class="dempet filnavn">{fil.filnavn}</p>
            {/each}
          {/if}
        </div>
        <p class="dempet">{FRISTKRAV.gittFoerHjelp}</p>
        {@render datoene()}
        {#if !lukket}
          <div id={id(`gittfoer-${VARSELRADEN}`)} role="group" aria-label={FRISTKRAV.gittFoer}>
            {@render varselUtenfor()}
          </div>
          <div class="postfot">
            <Knapp variant="primaer" onclick={() => raden.lukk(VARSELRADEN)}
              >{FRISTKRAV.ferdig}</Knapp
            >
            <Knapp variant="lenke" dempet iFlukt onclick={giIBrevet}>{FRISTKRAV.likevel}</Knapp>
          </div>
        {/if}
      {:else}
        <p class="status">{FRISTKRAV.kravetErVarselet}</p>
        {@render datoene()}
        <p class="virkning">{KRAVSKJEMA.virkningVarselet}</p>
        <div>
          <Knapp variant="lenke" iFlukt id={id(`erGittFoer-${VARSELRADEN}`)} onclick={siGittFoer}
            >{FRISTKRAV.gittFoer}</Knapp
          >
        </div>
      {/if}
    </Spoersmaal>
  {/if}

  {#if bokstavB}
    {@const fB = feil('grunn-b')}
    <Spoersmaal
      id={id('sp-grunn-b')}
      tittel={FRISTKRAV.grunnBTittel}
      aktiv={ventendePunkt === 'grunn-b'}
      hjemmel={['33.6.2 annet ledd b']}
    >
      <Tekstomraade
        id={id('grunn-b')}
        merketAv={id('sp-grunn-b')}
        hjelp={FRISTKRAV.grunnBHjelp}
        rader={6}
        bind:verdi={v.grunnB}
        paakrevd
        feil={fB}
      />
    </Spoersmaal>
  {/if}

  {#if medDagene}
    {#if kommandoLagtTil}
      <Lagttilmerknader
        {kjernesak}
        {u}
        spor="frist"
        kommando={kommandoLagtTil}
        vedlegg={vedleggLagtTil}
      />
    {:else}<Spoersmaal
        id={id('sp-begrunnelse')}
        tittel={FRISTKRAV.begrunnelseTittel}
        aktiv={ventendePunkt === 'begrunnelse'}
        hjemmel={['33.5', '33.6.1']}
      >
        <Tekstomraade
          id={id('begrunnelse')}
          merketAv={id('sp-begrunnelse')}
          hjelp={FRISTKRAV.begrunnelseHjelp}
          rader={6}
          bind:verdi={v.begrunnelse}
          paakrevd
          feil={begrunnelseFeil}
        />
      </Spoersmaal>{/if}
  {/if}

  {#if medForbehold}
    <Forbehold
      foldet
      id={id('sp-forbehold')}
      tittel={KRAVSKJEMA.forbeholdPunkt}
      hjelp={KRAVSKJEMA.forbeholdHjelp}
      skrevet={SKJEMA.skrevet}
      ikkeSkrevet={SKJEMA.ikkeSkrevet}
      bind:aapen={forbeholdAapent}
      bind:verdi={v.forbehold}
    />
  {/if}
</Brevskjema>

<style>
  .frist-hode {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--spacing-3);
  }
  h4 {
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }
  .status {
    padding: var(--spacing-3) var(--spacing-4);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
  }
  .med-endre {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    column-gap: var(--spacing-3);
  }
  .med-endre > .filnavn {
    grid-column: 1 / -1;
  }
  .filnavn {
    overflow-wrap: anywhere;
  }
  .frister {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .frist {
    border-bottom: var(--rule);
  }
  /* Flaten for den åpne fristen står i `skjemaelementer.css` (#2945, #3137). */
  .frist.aapen-post {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  /* Som kravpostene i vederlagskravet: «Endre» med 44 px trykkflate står på linja. Den nye
     datoen har plass til «15. september 2027» på én linje, og fristen tar resten (#2700).
     «Dato før kravet» står under fristen, så tabellen får plass ved siden av støttekolonnen (#2717). */
  .kolonner,
  .linje {
    display: grid;
    grid-template-columns: 32px minmax(0, 1fr) 80px 140px 64px;
    column-gap: var(--spacing-3);
    align-items: center;
  }
  .kolonner {
    padding-bottom: var(--spacing-2);
    border-bottom: var(--rule);
    color: var(--ink-3);
    font-size: 12px;
  }
  .linje {
    row-gap: var(--spacing-1);
    padding: var(--spacing-2) 0;
    font-size: 14px;
  }
  .ukjent {
    color: var(--ink-3);
  }
  .linje h4 {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-2);
    font-size: 14px;
  }
  .nr,
  .dato-celle,
  .dager-celle {
    font-variant-numeric: tabular-nums;
  }
  .dato-celle,
  .dager-celle {
    white-space: nowrap;
  }
  /* Nummeret på en frist som ikke er registrert, skrives fritt. */
  .nr {
    overflow-wrap: anywhere;
  }
  .frist.trukket .navn,
  .frist.trukket .dato-celle {
    color: var(--ink-3);
  }
  .mangler-tekst {
    color: var(--ink-3);
  }
  .nr-smal,
  .prefiks-smal {
    display: none;
    margin-right: var(--spacing-2);
    font-variant-numeric: tabular-nums;
  }
  .linje > .naa-celle {
    grid-column: 2 / -2;
    grid-row: 2;
    color: var(--ink-3);
    font-size: 12px;
  }
  .naa-celle .prefiks-smal {
    display: inline;
  }
  .under {
    grid-column: 2 / -1;
    color: var(--ink-3);
    font-size: 12px;
  }
  /* En virkning er ikke metadata (system.md, «Fire nivåer blekk»). */
  .under.virkning {
    font-size: 14px;
  }
  /* Bredden på tabellen, ikke på skjermen: ved siden av støttekolonnen er den smalere enn
     kolonnene trenger (#2700). */
  .tabell {
    container: fristtabell / inline-size;
  }
  @container fristtabell (max-width: 540px) {
    .kolonner {
      display: none;
    }
    .linje {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .nr {
      display: none;
    }
    .nr-smal {
      display: inline;
    }
    .prefiks-smal {
      display: inline;
    }
    .linje > .naa-celle {
      grid-column: 1;
      grid-row: auto;
    }
    .ny-celle {
      color: var(--ink-2);
    }
    .ny-celle:not(:has(*)) {
      display: none;
    }
    .linje > p {
      grid-column: 1;
    }
    .linje > :global(.knapp) {
      grid-column: 2;
      grid-row: 1;
    }
    .linje > .under {
      grid-column: 1 / -1;
    }
  }
  .merke {
    padding: 0 var(--spacing-2);
    border: var(--rule-strong);
    border-radius: var(--r-merke);
    color: var(--ink-2);
    font-size: 12px;
  }
  .innrykk {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
    padding-left: var(--spacing-4);
    border-left: 2px solid var(--rule-strong-color);
  }
  /* En virkning er ikke metadata (system.md, «Fire nivåer blekk»). */
  .virkning {
    color: var(--ink-2);
    font-size: 14px;
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
</style>
