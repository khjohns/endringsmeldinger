<!--
  TE krever fristforlengelse (G-3 i BF-20, prototypen `fristkrav-te.html#nytt-krav`): én rad per
  frist i kontrakten med dagene for den fristen (U-1, KA-U74), og fristen fra fristtabellen for
  prosjektet eller en frist som ikke er registrert (KA-U79). Hver frist har gjeldende frist og ny
  dato, regnet med endringsordrene som er sendt (U-2, D-9, EO-U77). En ny versjon
  har fristene fra forrige versjon, og en frist som tas ut, trekkes (U-10). Skjemaet sender også varselet etter punkt 33.4 alene (U-13), med et
  varsel gitt før utenfor løsningen (U-6), og svaret på forespørselen etter punkt 33.6.2 (U-11).
  Fristene står før varselet og begrunnelsen, og panelet har ikke brevets numre (U-6 og U-8).
  Kommandoen bygges i `fristkrav.ts`, og kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import { KRAVTITTEL } from '#kjerne/frosset/brevtittel.ts';
  import { untrack } from 'svelte';
  import { Plus } from 'lucide-svelte';
  import { dager, hindringenEtter } from '#kjerne/frosset/tekst.ts';
  import { betegnelsen, dagtallene, innholdIFristen } from '#kjerne/spor/frist/format.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { datoVedFristkrav } from '#lib/kjernesak/fristsvar.ts';
  import { foerstSendt, varslerSelv } from '#lib/kjernesak/kravene.ts';
  import { endreValg, ugyldigValg, valgliste } from './foresporsler';
  import { foresporselsvalg, fristeneIKravetStrider } from '#lib/kjernesak/fristsvar.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Brevskjema from './Brevskjema.svelte';
  import Gjeldendefrist from './Gjeldendefrist.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import { punktetISyne } from './punktetisyne.svelte';
  import Knapp from './Knapp.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import { fokuser, iGruppen, type Mangel } from './mangler';
  import { sendeflyt } from './sendeflyt.svelte';
  import Melding from './Melding.svelte';
  import Oppdatersiden from './Oppdatersiden.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Varselveien from './Varselveien.svelte';
  import Avkrysninger from './Avkrysninger.svelte';
  import Datofelt from './Datofelt.svelte';
  import Datorader, { type Datorad } from './Datorader.svelte';
  import { datoraden, varselsdatoene } from './varselsdatoene';
  import Skjematidslinje from './Skjematidslinje.svelte';
  import { sendelinjen } from './tidslinjelinjene';
  import Valg from './Valg.svelte';
  import Knapperad from './Knapperad.svelte';
  import Forbehold from './Forbehold.svelte';
  import {
    aarsaksspoersmaalet,
    fristkravet,
    fristvarslerTilSkjemaet,
    manglerIFristkravet,
    nyFristpost,
    startvalg,
    type Fristkravvalg,
    type Fristpostvalg,
  } from './fristkrav';
  import { fjernetFraUtkastet, oppdatertFristkrav } from './oppdatertkrav';
  import { gjeldendeFrist, sakensNavn, type GjeldendeFrist } from './fristoversikt';
  import { heleDager } from './fristsvar';
  import { brevene, brevetMedDatoen, forholdetISaken, fristtabellen, stedet } from './lesing';
  import {
    HODET,
    FRISTKRAV,
    FORESPORSELEN,
    HOVEDLINJER,
    VARSELNAVN,
    SKJEMA,
    brevrefStor,
    dato,
    kalenderdager,
    KRAVSKJEMA,
    TIDSLINJE,
    VARSELVALGET,
  } from './tekster';
  import { iDagIOslo } from './dagen.svelte';

  let {
    kjernesak,
    u,
    valg = $bindable(null),
    onbrevkontroll,
    onforkast,
    ontilSporet,
    sakslenke,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Valgene står når TE går til brevkontrollen og tilbake. `null` fyller skjemaet fra saken. */
    valg?: Fristkravvalg | null;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
    /** Til siden for kravet, der varselet sendes, og utkastet står (svar 1 A i #2697). */
    ontilSporet?: () => void;
    /** Lenken til en annen sak i prosjektet, som en forlengelse av en frist står i (U-2). */
    sakslenke?: (sakId: string) => string;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  const utgangspunkt = $derived(u.spor.frist.gjeldendeKrav);
  valg = untrack(() => (valg ? oppdatertFristkrav(valg, u) : startvalg(u)));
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
  // KA-U90, U-20 i BF-14. Sammenlikn bare med dagene for den samme fristen.
  const sammeDager = $derived.by(() => {
    const svar = u.spor.frist.gjeldendeSvar;
    if (!svaret || !svar || !utgangspunkt || svar.gjelder !== utgangspunkt.id) return false;
    const tall = dagtallene(svar.utregning);
    const frister = innholdIFristen(utgangspunkt).frister;
    return v.frister.some((p) => {
      if (p.trukket || typeof p.frist !== 'number') return false;
      const n = heleDager(p.dager);
      const frist = frister.find((f) => f.frist_id === p.frist);
      return !!n && !!frist && tall.get(frist.id)?.includes(n);
    });
  });
  const brevMed = (dokument: string | null | undefined) =>
    alleBrev.find((b) => b.id === dokument) ?? null;
  const paaberopelsen = $derived(brevMed(u.spor.forhold.gjeldendeKrav?.dokument));
  const forholdet = $derived(forholdetISaken(u));
  const forrige = $derived(brevMed(utgangspunkt?.dokument));
  const svaret = $derived(brevMed(u.spor.frist.gjeldendeSvar?.dokument));
  const varselsdatoer = $derived(varselsdatoene(u, '33.4'));
  const hindringPunkt = $derived(hindringenEtter(u.spor.forhold.gjeldendeKrav));
  const iDag = $derived(iDagIOslo());
  const klarOver = $derived(varselsdatoer.klarOver);

  // U-13: varselet alene kan sendes før det første kravet, når kjernen tilbyr det (VS-U15).
  // Det sendes fra siden for kravet, og kravskjemaet sier hvor (svar 1 A i #2697).
  const kanVarsle = $derived(
    !forrige &&
      kjernesak.handlinger.includes('krav:frist') &&
      kjernesak.handlinger.includes('sende_varsel:frist')
  );
  const kilder = $derived(foresporselsvalg(u).filter((f) => !f.svar));
  const endret = $derived(
    (!kilder.length && (!!v.svarerPaa || v.bokstav !== null)) ||
      ugyldigValg(u, kilder, v.svarerPaa ?? undefined)
  );
  const foresporsel = $derived(endret ? 'endret' : kilder.length ? 'velg' : null);
  const svarer = $derived(endret || v.svarerPaa === undefined ? null : v.svarerPaa !== null);
  const foresporselsbrev = $derived(
    v.hva !== 'varsel' && svarer && v.svarerPaa?.length === 1
      ? brevMed(v.svarerPaa[0].hendelse)
      : null
  );
  function svarPaaForesporsel(ja: boolean | null) {
    v.svarerPaa = ja ? [] : ja === false ? null : undefined;
    v.bokstav = null;
    flyt.nullstillForsoeket();
  }
  /**
   * Varselet alene, svaret etter punkt 33.6.2 annet ledd b, eller kravet med dagene. Før TE har
   * svart på om dagene kan beregnes, er skjemaet `ubesvart` og viser bare spørsmålet (#3338).
   */
  const modus = $derived(
    v.hva === 'varsel'
      ? 'varsel'
      : !foresporsel || svarer === false || (svarer && v.bokstav === 'a')
        ? 'krav'
        : svarer && v.bokstav === 'b'
          ? 'svar'
          : 'ubesvart'
  );
  const varsel = $derived(modus === 'varsel');
  const bokstavB = $derived(modus === 'svar');
  const medDagene = $derived(modus === 'krav');
  const fristvarsler = $derived(fristvarslerTilSkjemaet(u));
  const sendte = $derived(
    fristvarsler.sendte.map(({ id, henvisning }) => ({
      id,
      dato: henvisning.dato,
      brev: brevMed(stedet(henvisning))!,
    }))
  );
  const dokumenter = $derived(fristvarsler.dokumenter);
  const valgte = $derived(
    dokumenter.flatMap(({ valg, valgt, fastDato, punktnavn, varselId }) => {
      const endret = v.dokumentvarsler?.[valg.varsel];
      if (endret === null || (endret === undefined && !valgt)) return [];
      const dato = fastDato || typeof endret !== 'string' ? valg.dato : endret;
      const brev = brevetMedDatoen(brevMed(valg.dokument)!, dato || valg.dato, punktnavn);
      return [{ valg: { ...valg, dato }, fastDato, brev, varselId }];
    })
  );
  const dokumentvalg = $derived(valgte.map((d) => d.valg));
  const harKilde = $derived(sendte.length > 0 || valgte.length > 0);
  const varslerIKravet = $derived(medDagene && varslerSelv(harKilde, !!v.nyttVarsel));
  const spoerOmAarsak = $derived(varsel ? fristvarsler.harVarslet : harKilde && varslerIKravet);
  const aarsaksvalg = $derived(varsel ? 'sammeAarsak' : 'sammeAarsakIKravet');
  const varselvalg = $derived([
    ...dokumenter.map(({ valg, gjelder, punktnavn, hjemmel }) => ({
      verdi: valg.varsel,
      tekst: brevrefStor(brevetMedDatoen(brevMed(valg.dokument)!, valg.dato, punktnavn)),
      forklaring: [VARSELNAVN[hjemmel], ...(gjelder ? [gjelder] : [])],
    })),
    ...(harKilde
      ? [
          {
            verdi: 'kravet',
            ...(dokumenter.length
              ? { tekst: VARSELVALGET.detteBrevet, forklaring: FRISTKRAV.nyttVarselHjelp }
              : { tekst: FRISTKRAV.paaNyttIBrevet }),
          },
        ]
      : []),
  ]);
  function velgVarsel(verdi: string, paa: boolean) {
    if (verdi === 'kravet') {
      v.nyttVarsel = paa;
      return;
    }
    v.dokumentvarsler = { ...v.dokumentvarsler, [verdi]: paa ? true : null };
    if (!harKilde) v.nyttVarsel = false;
  }
  const tidligere = $derived(
    medDagene
      ? [
          ...sendte,
          ...valgte.map(({ valg: { varsel, dato }, brev, varselId }) => ({
            id: varselId ?? varsel,
            dato,
            brev,
          })),
        ]
      : !varsel && varselsdatoer.varselet
        ? [varselsdatoer.varselet]
        : []
  );
  const visVarsel = $derived(varsel || medDagene || tidligere.length > 0);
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

  // #2763 4b: kjernens avvisning av fristene mot de tidligere kravversjonene, med fristen den gjelder.
  const kommando = $derived(fristkravet(v, dokumentvalg));
  const strid = $derived.by(() => {
    const k = kommando;
    return k.type === 'krav' && k.innhold
      ? fristeneIKravetStrider(k as { innhold: Record<string, unknown> }, u)
      : null;
  });
  const mangler = $derived(manglerIFristkravet(v, uid, navnet, foresporsel, strid, dokumentvalg));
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
      : foersteMangel.felt.startsWith(id('varseldato-'))
        ? '33.4'
        : foersteMangel.felt === id('bokstav')
          ? 'bokstav'
          : foersteMangel.felt === id('grunn-b')
            ? 'grunn-b'
            : foersteMangel.felt === id('begrunnelse')
              ? 'begrunnelse'
              : foersteMangel.post || foersteMangel.felt === id('legg-til')
                ? 'frister'
                : undefined
  );
  const flyt = sendeflyt(() => kjernesak, id('hindring'));
  const feil = (felt: string): string | null => flyt.feil(mangler.find((m) => m.felt === id(felt)));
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
            punkt: svarer ? 'bokstav' : 'svarer',
            navn: svarer ? FRISTKRAV.kanBeregne : FRISTKRAV.svarer,
            aktiv: true,
            linjer: [{ tekst: SKJEMA.ikkeBesvart }],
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
    ...(visVarsel
      ? [
          {
            punkt: '33.4',
            navn: FRISTKRAV.varselTittel,
            aktiv: ventendePunkt === '33.4',
            linjer: [
              ...tidligere.map(({ brev }) => ({ tekst: KRAVSKJEMA.gittI(brev) })),
              ...(varsel || varslerIKravet
                ? [{ tekst: varsel ? FRISTKRAV.dette.varsel : KRAVSKJEMA.gisIBrevet }]
                : []),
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
            linjer: [{ tekst: v.grunnB.trim() ? SKJEMA.skrevet : SKJEMA.ikkeSkrevet }],
          },
        ]
      : []),
    ...(medDagene
      ? [
          {
            punkt: 'begrunnelse',
            navn: FRISTKRAV.begrunnelseTittel,
            aktiv: ventendePunkt === 'begrunnelse',
            linjer: [{ tekst: v.begrunnelse.trim() ? SKJEMA.skrevet : SKJEMA.ikkeSkrevet }],
          },
        ]
      : []),
    ...(medDagene
      ? [
          {
            punkt: 'forbehold',
            navn: KRAVSKJEMA.forbeholdPunkt,
            aktiv: false,
            linjer: [{ tekst: v.forbehold.trim() ? SKJEMA.skrevet : SKJEMA.ikkeSkrevet }],
          },
        ]
      : []),
  ]);
  // Panelet er det samme som i vederlagskravet (#2696). Et punkt lenker til overskriften i skjemaet,
  // og en frist til raden (#2944).
  const anker = (punkt: string) =>
    id(
      punkt === '33.4'
        ? 'sp-varsel'
        : punkt === 'bokstav' || punkt === 'svarer'
          ? punkt
          : `sp-${punkt}`
    );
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
    const daterte = tidligere.filter((x) => x.dato);
    const fraSaken = foerstSendt(daterte, (x) => x.dato);
    // Uten datoen TE ble klar over forholdet, står bare et varsel saken alt har.
    if (!klarOver && !fraSaken) return [];
    const varslet = fraSaken?.dato ?? (varsel || varslerIKravet ? iDag : null);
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
      ...daterte.flatMap((x) => datoraden(R.varslet, x)),
      ...(varsel || varslerIKravet ? [{ navn: R.varsles, verdi: dato(iDag) }] : []),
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
    ...(modus === 'ubesvart'
      ? []
      : [
          sendelinjen(
            varsel
              ? TIDSLINJE.varseletSendes
              : bokstavB
                ? TIDSLINJE.svaretSendes
                : KRAVSKJEMA.tidslinjeSendes
          ),
        ]),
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
      const krav = n ? datoVedFristkrav(d, n) : null;
      const ny = krav?.nyDato;
      const kilde = [
        n && krav?.erstatter
          ? FRISTKRAV.endretTil(krav.erstatter, n)
          : n
            ? FRISTKRAV.krevd(dager(n), ny ? naa : null)
            : null,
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
      kommando,
      kanIkkeLages: HOVEDLINJER.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({
          kommando,
          ...brevet,
          // Som panelet: hver frist med dagene og en frist som trekkes (U-10), eller varselet eller svaret.
          virkninger:
            modus === 'varsel'
              ? [FRISTKRAV.virkningVarsel(klarOver?.dato, iDag)]
              : modus === 'svar'
                ? [FRISTKRAV.virkningB]
                : [
                    ...(varslerIKravet ? [FRISTKRAV.virkningVarseletIBrevet] : []),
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
  {@const krav = d && datoVedFristkrav(d, heleDager(p.dager))}
  {@const nyDato = krav?.nyDato}
  {@const deler = delene(p)}
  {@const aapnet = aapen === p.noekkel && !p.trukket}
  {@const velges = !fastFrist(p) && tabell.length > 0}
  <!-- Valget har datoen, så linja om gjeldende frist står bare når den sier mer (#2700). -->
  {@const gjeldendeLinje =
    p.frist !== null &&
    !(velges && d && g?.art === 'kjent' && !g.forlengelser.length && !g.utenfor.length)}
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
          tillegg={krav?.erstatter
            ? FRISTKRAV.erstatter(krav.erstatter)
            : d?.utenNyFrist
              ? null
              : FRISTKRAV.iTillegg}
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
        {#if g?.utenfor.length && !p.trukket}<p class="under">
            {FRISTKRAV.utenforDatoen(
              g.utenfor.map((f) => ({
                dager: f.dager,
                sak: sakensNavn(f),
                subsidiaert: f.grunnlag !== 'avtalt' && f.grunnlag !== 'godkjent',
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
  spor={['frist']}
  oppfolging={foresporselsbrev
    ? { linje: HODET.svar(foresporselsbrev), brev: foresporselsbrev }
    : forrige && medDagene
      ? { linje: HODET.oppdaterer('kravet', forrige), brev: forrige }
      : paaberopelsen
        ? { linje: HODET.forholdet(forholdet?.navn ?? null, paaberopelsen), brev: paaberopelsen }
        : null}
  oppdatertMed={!medDagene
    ? null
    : brevMed(u.spor.frist.krav.find((k) => k.id === v.oppdatertMed)?.dokument)}
  staarEndret={(v.staar ?? []).flatMap((x) => {
    const p = v.frister.find((q) => q.id === x);
    if (!p) return [];
    const d = delene(p);
    return [d.navn ? FRISTKRAV.omtale(d.nummer, d.navn) : navnet(p)];
  })}
  {flyt}
  {mangler}
  manglerTittel={SKJEMA.mangler}
  ongaa={gaaTil}
  bind:oppsummering
  forkastTekst={varsel ? FRISTKRAV.forkastVarselet : FRISTKRAV.forkastTekst}
  {onforkast}
  knapp={{
    tekst: HOVEDLINJER.seBrevet,
    onclick: seBrevet,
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
    <Varselveien spor="frist" ontil={ontilSporet} />
  {/if}

  {#if !varsel && foresporsel}
    <Spoersmaal>
      {#if !kilder.length}
        <p>{FORESPORSELEN.endret}</p>
        <Knapp id={id('svarer')} variant="lenke" onclick={() => svarPaaForesporsel(false)}
          >{FORESPORSELEN.fjernValget}</Knapp
        >
      {:else}
        <Knapperad
          navn={id('svarer')}
          spoersmaal={FRISTKRAV.svarer}
          valg={[
            { verdi: true, tekst: SKJEMA.ja },
            { verdi: false, tekst: SKJEMA.nei },
          ]}
          bind:verdi={() => svarer, svarPaaForesporsel}
          feil={endret ? FORESPORSELEN.endret : feil('svarer')}
        />
      {/if}
      {#if svarer}
        <Avkrysninger
          id={id('foresporsler')}
          spoersmaal={FORESPORSELEN.velg}
          valg={valgliste(u, kjernesak, kilder)}
          stablet
          erValgt={(id) => !!v.svarerPaa?.some((h) => h.element === id)}
          onendre={(id, paa) => (v.svarerPaa = endreValg(kilder, v.svarerPaa ?? [], id, paa))}
          feil={feil('foresporsler')}
        />
        {#if foresporselsbrev}
          <p class="status">
            {FRISTKRAV.foresporsel(
              foresporselsbrev,
              foresporselsbrev.sendt ?? foresporselsbrev.registrert,
              kalenderdager(foresporselsbrev.sendt ?? foresporselsbrev.registrert, iDag),
              foresporselsbrev.sendt ? foresporselsbrev.registrert : null
            )}
          </p>
        {:else}<p class="status">{FORESPORSELEN.tredje}</p>{/if}
        {#if kilder.some((k) => k.kilde === 'dokument' && v.svarerPaa?.some((h) => h.element === k.valg.element))}
          <p class="status">{FORESPORSELEN.dokument}</p>
        {/if}
        <p class="status">{FORESPORSELEN.senere}</p>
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
      {/if}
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

  {#if visVarsel}
    <Spoersmaal
      id={id('sp-varsel')}
      tittel={FRISTKRAV.varselTittel}
      hjemmel={['33.4']}
      aktiv={ventendePunkt === '33.4'}
    >
      {#if medDagene && varselvalg.length}
        <Avkrysninger
          id={id('varsler')}
          spoersmaal={dokumenter.length
            ? FRISTKRAV.varselvalg(sendte.length > 0)
            : FRISTKRAV.paaNytt}
          hjelp={VARSELVALGET.flere(varselvalg.length)}
          valg={varselvalg}
          stablet
          erValgt={(x) =>
            x === 'kravet' ? !!v.nyttVarsel : dokumentvalg.some((d) => d.varsel === x)}
          onendre={velgVarsel}
        />
        {#each valgte as { valg: d, brev, fastDato } (d.varsel)}
          {#if !fastDato}
            <Datofelt
              id={id(`varseldato-${d.varsel}`)}
              etikett={FRISTKRAV.varseldato}
              hjelp={brevrefStor(brev)}
              maks={iDag}
              paakrevd
              feil={feil(`varseldato-${d.varsel}`)}
              bind:verdi={
                () => d.dato,
                (dato) => (v.dokumentvarsler = { ...v.dokumentvarsler, [d.varsel]: dato })
              }
            />
          {/if}
        {/each}
      {/if}
      {#if medDagene && !harKilde}
        <p class="status">{FRISTKRAV.kravetErVarselet}</p>
      {/if}
      {#if spoerOmAarsak}
        <Valg
          {...aarsaksspoersmaalet}
          navn={id('samme-aarsak')}
          bind:verdi={() => v[aarsaksvalg] ?? null, (svar) => (v[aarsaksvalg] = svar)}
        />
        {#if v[aarsaksvalg] === false}
          <p class="status">{FRISTKRAV.nySak}</p>
        {/if}
      {/if}
      {@render datoene()}
      {#if varsel || varslerIKravet}
        <p class="virkning">{KRAVSKJEMA.virkningVarselet}</p>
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
    <Spoersmaal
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
    </Spoersmaal>
  {/if}

  {#if medDagene}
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
