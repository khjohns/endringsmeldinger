<!--
  Varden: eksperimentell saksvisning (#1331, konseptet i docs/design/konsept-varden/). Panelet
  til venstre har logoen, saken og sporene, som i dagens visning (oppdragsgiver 29.10, #1391).
  Arbeidet i sporet står under topplinja, med tidslinja og panelene i høyre kolonne (valget 27.10). Saken er den samme `lagKjernesak` gir dagens
  visning: brevteksten, handlingene og avvisningene kommer fra kjernen.
-->
<script lang="ts" module>
  /**
   * Det panelet viser fra skjemaet for ny sak: tittelen, navnet på forholdet TE har valgt og
   * kontraktsforkortelsen før sendingen.
   */
  export type NySakIPanelet = {
    tittel: string;
    forhold: string | null;
    kontraktsforkortelse: string | null;
    /** Skjemaet er endringsordren, som ikke har spor (BF-06, #3000). */
    endringsordre?: boolean;
  };
</script>

<script lang="ts">
  import {
    akseptfristen,
    avsluttetAvTe,
    erTrukket,
    type Kjernesakkontekst,
    slikDenVises,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { ENDRINGSORDRE, VARSELSPOR, type Krav, type Spor, type Svar } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Betegnelse } from '#kjerne/utledning/visning.ts';
  import { page } from '$app/state';
  import { Pencil } from 'lucide-svelte';
  import { arbeidshistorikk } from './arbeidshistorikk.svelte';
  import { tick, untrack, type Snippet } from 'svelte';
  import { medietreff } from './medie.svelte';
  import { fokuser, fokusErTapt } from './mangler';
  import { brevTilKontrollen } from './sendeflyt.svelte';
  import {
    KRAVTITTEL,
    SVARTITTEL,
    SVARTITTEL_PAA_VARSELET,
    UTSAGNSTITTEL,
    korrigeringstittel,
    RETTINGSTITTEL,
  } from '#kjerne/frosset/brevtittel.ts';
  import {
    hjemmelenForVarselet,
    varseletSvaretPaa,
    varsleneIBrevet,
    varsleneIVederlagskravet,
  } from '#lib/kjernesak/vederlagskrav.ts';
  import { sakensKode } from '#kjerne/format/brevet.ts';
  import Brevkvittering from './Brevkvittering.svelte';
  import Brevkontroll, { type Brevrelasjon, type TilBrevkontrollen } from './Brevkontroll.svelte';
  import type { Sakskortet } from '#lib/kjernesak/endringsordre.ts';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brevpanel from './Brevpanel.svelte';
  import Knapp from './Knapp.svelte';
  import Forkastutkast from './Forkastutkast.svelte';
  import Melding from './Melding.svelte';
  import Sporlesing from './Sporlesing.svelte';
  import Vardenskall from './Vardenskall.svelte';
  import Catendalenke from './Catendalenke.svelte';
  import TilSakslisten from './TilSakslisten.svelte';
  import Tilbakelenke from './Tilbakelenke.svelte';
  import Vederlagssvar from './Vederlagssvar.svelte';
  import Varselsvar from './Varselsvar.svelte';
  import Varslenesvar from './Varslenesvar.svelte';
  import Varselbrevsvar from './Varselbrevsvar.svelte';
  import Fristsvar from './Fristsvar.svelte';
  import { varsleneSomVelgesPaaNytt } from './innsigelser';
  import { tomtFristsvar, valgFraFristsvaret } from './fristsvar';
  import Forholdssvar from './Forholdssvar.svelte';
  import { erTomtForholdssvar, tomtForholdssvar, valgFraForholdssvaret } from './forholdssvar';
  import Vederlagskrav from './Vederlagskrav.svelte';
  import Vederlagsvarsel from './Vederlagsvarsel.svelte';
  import {
    fraHandlingsnoekkel,
    hjemlerForRaden,
    kanVarsle,
    nyVarselrad,
    startvarsling,
    tilbudteHjemler,
    type Varslingsvalg,
    type Vederlagsvarselhjemmel,
  } from './vederlagsvarsel';
  import Fristkrav from './Fristkrav.svelte';
  import {
    kravetEtterVarselet,
    tilKravet,
    tilVarselet,
    startvalg as fristkravstart,
    type Fristkravvalg,
  } from './fristkrav';
  import {
    leggTilISaken,
    svaretLagtTilErstatter,
    tomKorrespondanse,
    tomtLagtTil,
    utenSkjemaet,
    type Lagttilvalg,
  } from './korrespondansen';
  import { vedleggskart, type Kjernevedlegg, type Utfylling } from './nysak';
  import NySak from './NySak.svelte';
  import Korrespondanseskjema from './Korrespondanseskjema.svelte';
  import Innlegg from './Innlegg.svelte';
  /** Handlingene i fristen som åpner skjemaet for kravet (BF-20). */
  // Handlingstypene i fristen som holder kravskjemaet åpent, med varselet alene eller kravet valgt.
  const FRISTSKJEMAET: Record<Fristkravvalg['hva'], ReadonlySet<string>> = {
    varsel: new Set(['sende_varsel', 'varsle']),
    krav: new Set(['krav', 'svare_paa_foresporsel']),
  };
  import { type Kravvalg } from './vederlagskrav';
  import { oppdatertFristkrav } from './oppdatertkrav';
  import Korrigering from './Korrigering.svelte';
  import Kunnskapsdato from './Kunnskapsdato.svelte';
  import Retting from './Retting.svelte';
  import Paaberopelsesversjon from './Paaberopelsesversjon.svelte';
  import {
    tomtSvar,
    tomtVarselsvar,
    tomtVarslenesvar,
    postenITittelen,
    valgFraSvaret,
    type Innleggsvalg,
    type Korrigeringsvalg,
    type Varselsvalg,
    type Varslenesvalg,
    type Varselbrevvalg,
    type Versjonsvalg,
  } from './kommandoer';
  import { utkastvedlegg } from './utkastvedlegg';
  import { kontraktFraProsjektet, kontraktsrader, type Kontrakt } from './kontrakt';
  import {
    betegnelsene,
    brevForLinja,
    brevMedUtsagn,
    brevMedElement,
    datorettingene,
    brevene,
    ulesteBrev,
    brevet,
    brevinnholdene,
    brevITraaden,
    type Brevet,
    datoopplysningene,
    forholdetISaken,
    type Brevref,
    leveringene,
  } from './lesing';
  import {
    BETEGNELSE,
    BREVKONTROLL,
    ENDRINGSORDREN,
    FRISTKRAV,
    VEDERLAGSVARSEL,
    LEGG_TIL,
    KORRIGERING,
    KUNNSKAPSDATO,
    RETTING,
    KRAVSKJEMA,
    MOTTATT,
    NYVERSJON,
    NYSAK,
    FORHOLDET,
    FORHOLDSSVAR,
    INNLEGGET,
    SAKEN,
    SAKSLISTE,
    SPORNAVN,
    TRAADEN,
    VARSELSVARET,
    brevref,
    omtalenAvKorrespondansen,
  } from './tekster';
  import { SAKSDELEN } from './tekster/felles';

  let {
    kjernesak,
    kontrakt,
    kvittering,
    saksliste,
    prosjekter,
    bruker = null,
    nySak,
    spor,
    nySakLenke,
    sakslenke,
    endringsordre,
    oppslag,
  }: {
    kjernesak: Kjernesakkontekst;
    /** Koden til endringsordren som omfatter saken (EO-U49 punkt 68). */
    endringsordre?: string;
    /** Sporet saken åpner i. Uten det står saken i vederlaget, eller i forholdet etter opprettelsen. */
    spor?: Spor;
    /** Kvitteringen for brevet som opprettet saken (BF-05 steg 6, F-6). */
    kvittering?: string;
    /** Lenken til sakslisten, over sakstittelen og der saken ikke finnes (#1473, #2987). */
    saksliste?: string;
    /**
     * Lenken til prosjektvelgeren fra prosjektnavnet i topplinja. Uten den, når brukeren har ett
     * prosjekt, står navnet uten pil (#2987 valg 2).
     */
    prosjekter?: string | null;
    /** Den innloggede, i topplinja. Demoruta har ingen. */
    bruker?: { name?: string; email?: string } | null;
    /**
     * Skjemaet for ny sak, som står i arbeidsflaten før saken finnes (BF-05, KT-U11). Det får
     * funksjonen som gir panelet tittelen og forholdet mens TE skriver (U-13 i BF-05).
     */
    nySak?: Snippet<[(skjemaet: NySakIPanelet) => void]>;
    /** Lenken til skjemaet for ny sak, for en annen hjemmel eller endringsordre (BF-10 U-2). */
    nySakLenke?: string;
    /** Lenken til en annen sak i prosjektet, som en forlengelse av en frist står i (BF-45 U-5). */
    sakslenke?: (sakId: string) => string;
    /** Prosjektet og partene i demoruta. Ellers leses de av prosjektet (#1398). */
    kontrakt?: Kontrakt;
    /**
     * En annen sak i prosjektet, til «Knyttet til» (#3000), eller `null` når den ikke kan leses.
     * Serveren håndhever prosjektgrensen, så en sak i et annet prosjekt gir ingen rad.
     */
    oppslag?: (sakId: string) => Promise<Sakskortet | null>;
  } = $props();
  // Serveren gir partsnavnene når driften har satt dem, men ikke kontraktsformen (#1398).
  const kontrakten = $derived(kontrakt ?? kontraktFraProsjektet());

  type Kontroll = TilBrevkontrollen & {
    sendTekst: string;
    tilbakeTil: string;
    svarerPaa: Brevref | null;
    henvisning?: string;
    relasjoner?: Brevrelasjon[];
    /** Kvitteringen etter sendingen, ellers den generelle. */
    kvittering?: string;
    /** Handlingen kan ikke gjøres om, som trekket (`Brevkontroll`). */
    kanIkkeGjoeresOm?: boolean;
    tilbake: Arbeid;
    /** Sporet når brevet er svarutkastet i sporet, som tømmes når det er sendt. */
    utkastet: Spor | null;
    /** Sakens versjon da brevkontrollen ble åpnet. */
    versjon: number | null;
    /** Vedleggene kommandoen viser til, som kjernen trenger for brevet (VS-U53). */
    vedlegg?: ReadonlyMap<string, { vedlegg_id: string; filnavn: string; innhold_sha256: string }>;
  };
  type Kravspor = Exclude<Spor, 'forhold'>;
  type Arbeid =
    | { art: 'les' }
    | { art: 'svar'; lagtTil?: true }
    | { art: 'korrigering'; gjelder: string }
    | { art: 'kunnskapsdato'; gjelder: string }
    | { art: 'retting'; gjelder: string }
    | { art: 'varselsvar'; gjelder: string }
    | { art: 'nyversjon' }
    | { art: 'paaberopelse' }
    | { art: 'vederlagskrav'; lagtTil?: true }
    | { art: 'vederlagsvarsel' }
    | { art: 'fristkrav'; lagtTil?: true }
    | { art: 'korrespondanse'; gjelder: string }
    | { art: 'innlegg' }
    | ({ art: 'kontroll' } & Kontroll);

  type Skjemaarbeid = Exclude<Arbeid, { art: 'les' | 'kontroll' }>;
  type Visning = { spor: Spor; arbeid: Arbeid };

  // Saken slik den blir etter sendingen, uten saksnummer før den finnes (U-13 i BF-05, KT-U12).
  let iSkjemaet = $state<NySakIPanelet>({ tittel: '', forhold: null, kontraktsforkortelse: null });
  const iPanelet = (skjemaet: NySakIPanelet) => (iSkjemaet = skjemaet);

  const SPORGRUPPENE: { id: string; etikett: string; spor: Spor[] }[] = [
    { id: 'forholdet', etikett: SAKEN.kontraktsforhold, spor: ['forhold'] },
    { id: 'kravene', etikett: SAKEN.krav, spor: ['vederlag', 'frist'] },
  ];
  // Etter opprettelsen står saken i forholdet, med påberopelsen (BF-05 steg 6).
  let valgt = $state<Spor>(untrack(() => spor ?? (kvittering ? 'forhold' : 'vederlag')));
  // På smal skjerm står sporene som faner som rulles sidelengs; den valgte rulles fram (#2021).
  let sporene = $state<HTMLElement | null>(null);
  const faner = medietreff('(max-width: 860px)');
  $effect(() => {
    if (!faner.treff || !sporene) return;
    void valgt;
    const fane = sporene.querySelector<HTMLElement>('[aria-current="page"]');
    if (!fane) return;
    // Bare sidelengs i fanene, så siden ikke hopper (code-review i #2021).
    const f = fane.getBoundingClientRect();
    const n = sporene.getBoundingClientRect();
    if (f.left < n.left) sporene.scrollLeft += f.left - n.left;
    else if (f.right > n.right) sporene.scrollLeft += f.right - n.right;
  });
  let arbeid = $state<Arbeid>({ art: 'les' });
  let arbeidsflate = $state<HTMLElement | null>(null);
  const historikk = arbeidshistorikk<Visning>(({ spor, arbeid: neste }) => {
    valgt = spor;
    arbeid = neste;
    melding = null;
    lukkKvittering();
    if (neste.art !== 'les' && neste.art !== 'kontroll') void fokuserOverskriften();
  });

  async function fokuserOverskriften() {
    await tick();
    arbeidsflate?.querySelector<HTMLElement>('form[aria-labelledby] h2[tabindex="-1"]')?.focus();
  }

  /** Historikken har skjemaet, aldri brevet: brevkontrollen bygges bare fra utkastet slik det står (#3352). */
  const iHistorikken = (a: Arbeid) => (a.art === 'kontroll' ? a.tilbake : a);

  function tilArbeid(neste: Arbeid, s = valgt, erstatt = false) {
    const forrige = { spor: valgt, arbeid: iHistorikken(arbeid) };
    lukkKvittering();
    valgt = s;
    arbeid = neste;
    historikk.lagre(forrige, { spor: s, arbeid: iHistorikken(arbeid) }, erstatt);
    if (neste.art !== 'les' && neste.art !== 'kontroll') void fokuserOverskriften();
  }

  function tilbakeTil(neste: Arbeid) {
    if (
      !historikk.tilbake(
        (v) => v.spor === valgt && utkastnoekkel(v.arbeid) === utkastnoekkel(neste)
      )
    )
      tilArbeid(neste, valgt, true);
  }

  /** Fra kravskjemaet til siden for sporet, der varselet sendes, og utkastet står (svar 1 A i #2697). */
  function tilSporet() {
    kjernesak.fjernFeil();
    tilbakeTil({ art: 'les' });
  }

  /**
   * Det tomme utkastet i hvert skjema, med navnet skjemaet har i `skjemaene`. Utkastet står når
   * parten går til brevkontrollen og tilbake: svaret også når BH velger et annet spor (BF-01 S-8),
   * kravet om vederlagsjustering (BF-14), kravet om fristforlengelse (G-3 i BF-20), datoen og
   * forklaringen i korrigeringen (U-3 i BF-02A) og teksten i den nye versjonen mens TE korrigerer
   * datoen (U-2 i BF-10).
   */
  const tommeUtkast = {
    forholdssvar: tomtForholdssvar,
    vederlagssvar: tomtSvar,
    fristsvar: tomtFristsvar,
    vederlagskrav: (): Kravvalg | null => null,
    vederlagsvarsel: (): Varslingsvalg | null => null,
    fristkrav: (): Fristkravvalg | null => null,
    korrigering: (): Korrigeringsvalg => ({ dato: '', forklaring: '' }),
    kunnskapsdato: (): Korrigeringsvalg => ({ dato: '', forklaring: '' }),
    retting: (): Korrigeringsvalg => ({ dato: '', forklaring: '' }),
    nyversjon: (): Versjonsvalg | null => null,
    paaberopelse: (): Utfylling | null => null,
    // Ett utkast per varsel som står alene, med varselet som nøkkel (G-9 i BF-14).
    varselsvar: (): Record<string, Varselsvalg> => ({}),
    // Ett utkast per vederlagskrav for svaret bare på varslene i det (VS-U96 punkt 38).
    varslenesvar: (): Record<string, Varslenesvalg> => ({}),
    // Ett utkast per brev med flere varsler, med det første varselet som nøkkel (M-5 i BF-37).
    varselbrevsvar: (): Record<string, Varselbrevvalg> => ({}),
    innlegg: (): Innleggsvalg | null => null,
  };
  type Utkastnavn = keyof typeof tommeUtkast;
  type Utkastene = { [N in Utkastnavn]: ReturnType<(typeof tommeUtkast)[N]> };
  const erUtkastnavn = (n: string): n is Utkastnavn => Object.hasOwn(tommeUtkast, n);
  const alleTomme = () =>
    Object.fromEntries(Object.entries(tommeUtkast).map(([n, tomt]) => [n, tomt()])) as Utkastene;
  let utkastene = $state(alleTomme());
  /** Utkastet er sendt eller forkastet. Det kan ha vedlegg brevet ikke fikk med, som i et varsel parten har angret. */
  function tom<N extends Utkastnavn>(n: N) {
    utkastene[n] = tommeUtkast[n]() as Utkastene[N];
    vedleggene.rydd();
  }
  const svaretI = {
    forhold: 'forholdssvar',
    vederlag: 'vederlagssvar',
    frist: 'fristsvar',
  } as const satisfies Record<Spor, Utkastnavn>;
  const kravetI = {
    vederlag: 'vederlagskrav',
    frist: 'fristkrav',
  } as const satisfies Record<Kravspor, Utkastnavn>;
  /** Utkastene til kravet og svaret. Partens egne og de som legges til (OV-U80), er hver for seg. */
  type Skjemautkast = Pick<Utkastene, (typeof svaretI)[Spor] | (typeof kravetI)[Kravspor]>;
  /** Kravet eller svaret som legges til, med korrespondansen det er bundet til (#3334). */
  type Lagttil = {
    kategori: 'krav' | 'svar';
    valg: Lagttilvalg;
    utkast: Skjemautkast;
  };
  /** Nøklene i `skjemaene`: ny korrespondanse, et svar gitt før (U-2 i BF-49), og en endring av den
   * i `lagtTil`. Ellers er nøkkelen brevet som legges til på nytt (U-12). */
  const NY = 'ny';
  const SVARET_FOER = 'svaret-foer';
  const ENDRES = 'endres';
  // Hvert spor eier sine utkast av korrespondansen, og kravet eller svaret den går videre til, til
  // de er lagt til eller forkastet.
  const korrespondansene = $state<
    Record<Spor, { skjemaene: Record<string, Lagttilvalg>; lagtTil: Lagttil | null }>
  >({
    forhold: { skjemaene: {}, lagtTil: null },
    vederlag: { skjemaene: {}, lagtTil: null },
    frist: { skjemaene: {}, lagtTil: null },
  });
  let utenPaaberopelse = $state<HTMLElement | null>(null);
  const erLagtTil = (a: Arbeid) => 'lagtTil' in a && a.lagtTil === true;
  /** Kravet eller svaret som legges til, når det er det skjemaet i arbeidsflaten viser. */
  const aapentLagtTil = $derived(erLagtTil(arbeid) ? korrespondansene[valgt].lagtTil : null);
  const korrespondansen = $derived(aapentLagtTil?.valg.korrespondanse ?? null);
  const skjemautkast = $derived<Skjemautkast>(aapentLagtTil?.utkast ?? utkastene);
  const utkastArbeid = $state<Record<Spor, Skjemaarbeid[]>>({
    forhold: [],
    vederlag: [],
    frist: [],
  });
  /** Kjernen tilbyr svaret på varselet `gjelder` eller et nytt svar på det (VS-U77 punkt 33). */
  const kanSvarePaaVarselet = (gjelder: string) =>
    kjernesak.handlinger.includes(`svare:${gjelder}`) ||
    kjernesak.handlinger.includes(`revidere:${gjelder}`);
  /** Kjernen tilbyr et varsel i vederlaget, sendt herfra eller registrert (`kanVarsle`). */
  const kanVarsleIVederlaget = $derived(
    Object.values(kanVarsle(kjernesak.handlinger)).some(Boolean)
  );
  // Et utkast til svaret på et varsel en kravpost har tatt opp, eller til et varsel kjernen ikke
  // lenger tilbyr, kan ikke sendes og teller ikke.
  const harUtkast = (s: Spor) =>
    utkastArbeid[s].some((a) =>
      a.art === 'varselsvar'
        ? kanSvarePaaVarselet(a.gjelder)
        : a.art !== 'vederlagsvarsel' || kanVarsleIVederlaget
    );
  const harSvarutkast = (s: Spor) =>
    utkastArbeid[s].some((utkast) => utkast.art === 'svar' && !erLagtTil(utkast));

  /**
   * Utkastet arbeidet står i: ett per skjema, ett per varsel for svaret på et varsel, ett per
   * korrespondanse, og ett for kravet eller svaret som legges til.
   */
  const utkastnoekkel = (a: Arbeid) =>
    a.art === 'varselsvar' || a.art === 'korrespondanse'
      ? `${a.art}:${a.gjelder}`
      : erLagtTil(a)
        ? `${a.art}:lagt-til`
        : a.art;

  function aapneUtkast(neste: Skjemaarbeid) {
    if (erLagtTil(neste) && korrespondansene[valgt].skjemaene[ENDRES])
      // Endringen av korrespondansen er ikke ferdig, så parten fortsetter der.
      return tilArbeid({ art: 'korrespondanse', gjelder: ENDRES });
    if (neste.art === 'svar') oppdaterErstatter(valgt, erLagtTil(neste));
    const n = utkastnoekkel(neste);
    utkastArbeid[valgt] = [neste, ...utkastArbeid[valgt].filter((u) => utkastnoekkel(u) !== n)];
    tilArbeid(neste);
  }

  /** Fjerner partens egne utkast med arten, eller bare det som gjelder `gjelder`. */
  const fjernUtkast = (s: Spor, art: Arbeid['art'], gjelder?: string) =>
    fjernUtkastene(
      s,
      (a) =>
        a.art === art &&
        !erLagtTil(a) &&
        (gjelder === undefined || ('gjelder' in a && a.gjelder === gjelder))
    );
  /** Vedleggene i den åpne påberopelsen, også før forholdet er valgt og utkastet finnes. */
  let paaberopelsesvedlegg = $state.raw<readonly Kjernevedlegg[]>([]);
  const vedleggene = utkastvedlegg(
    untrack(() => kjernesak),
    () => [utkastene, korrespondansene, paaberopelsesvedlegg, u?.journal]
  );
  // Innlegget er ett i saken.
  const vedleggsnoekkel = $derived(
    arbeid.art === 'innlegg' ? 'innlegg' : `${valgt}:${utkastnoekkel(arbeid)}`
  );
  // Et nytt utkast med samme nøkkel får en ny grense.
  let forkastede = $state(0);
  const grense = $derived.by(() => {
    void forkastede;
    return vedleggene.grense(vedleggsnoekkel);
  });
  function forkastVedleggene() {
    vedleggene.forkast(vedleggsnoekkel);
    forkastede += 1;
  }
  function fjernUtkastene(s: Spor, treffer: (a: Arbeid) => boolean) {
    utkastArbeid[s] = utkastArbeid[s].filter((utkast) => !treffer(utkast));
    historikk.oppdater((v) =>
      v.spor === s && treffer(v.arbeid) ? { spor: s, arbeid: { art: 'les' } } : v
    );
  }

  /** Sporet svaret på varselet `gjelder` står i, eller `null` når det ikke er et slikt varsel. */
  const varselsporet = (gjelder: string) => {
    const h = u && hjemmelenForVarselet(u, gjelder);
    return h ? VARSELSPOR[h] : u && varsleneIVederlagskravet(u, gjelder) ? 'vederlag' : null;
  };

  /** Svaret på varselet `gjelder` er sendt eller forkastet. */
  function tomtVarselsutkast(gjelder: string) {
    delete utkastene.varselsvar[gjelder];
    delete utkastene.varslenesvar[gjelder];
    delete utkastene.varselbrevsvar[gjelder];
    for (const s of ['vederlag', 'frist'] as const) fjernUtkast(s, 'varselsvar', gjelder);
  }
  function fjernSkjemautkast(s: Spor, n: Utkastnavn & Skjemaarbeid['art']) {
    if (n === 'korrigering') {
      for (const spor of ['forhold', 'vederlag', 'frist'] as const) fjernUtkast(spor, n);
    } else fjernUtkast(s, n);
  }
  function utkasttittel(utkast: Skjemaarbeid) {
    const { skjemaene, lagtTil } = korrespondansene[valgt];
    const tittel = skjematittel(utkast);
    if (utkast.art === 'korrespondanse') {
      const omtale = omtalen(skjemaene[utkast.gjelder]);
      return omtale ? LEGG_TIL.korrespondansetittel(tittel, omtale) : tittel;
    }
    const omtale = erLagtTil(utkast) ? omtalen(lagtTil?.valg) : null;
    return omtale ? LEGG_TIL.utkasttittel(tittel, omtale) : tittel;
  }
  /** Korrespondansen slik kortene og kvitteringene viser til den, når parten har fylt ut nok. */
  const omtalen = (v: Lagttilvalg | undefined) =>
    v?.avsender && v.korrespondanse.type && v.korrespondanse.dato
      ? omtalenAvKorrespondansen(v.avsender, v.korrespondanse.type, v.korrespondanse.dato)
      : null;
  function korrespondansetittelen(gjelder: string) {
    if (gjelder === ENDRES) return LEGG_TIL.endre;
    if (gjelder === SVARET_FOER) return FORHOLDSSVAR.leggTilSvar;
    return gjelder === NY ? LEGG_TIL.tittel : LEGG_TIL.tittelPaaNytt;
  }
  const skjematittel = (utkast: Skjemaarbeid) =>
    ({
      svar: SVARTITTEL[valgt],
      korrigering: (() => {
        const o =
          utkast.art === 'korrigering' && u
            ? datoopplysningene(u).find((x) => x.id === utkast.gjelder)
            : undefined;
        return o ? korrigeringstittel(o.hva) : FORHOLDET.korriger;
      })(),
      kunnskapsdato: UTSAGNSTITTEL.kunnskapsdato,
      retting:
        RETTINGSTITTEL[
          (utkast.art === 'retting' && u && datorettingene(u, utkast.gjelder)?.det.art) || 'varsel'
        ],
      nyversjon: FORHOLDET.oppdater,
      paaberopelse: NYSAK.iSaken.tittel,
      vederlagskrav: KRAVTITTEL.vederlag,
      vederlagsvarsel: utkastene.vederlagsvarsel?.utenfor
        ? VEDERLAGSVARSEL.tittelRegistrert
        : VEDERLAGSVARSEL.tittel,
      fristkrav: KRAVTITTEL.frist,
      korrespondanse:
        utkast.art === 'korrespondanse' ? korrespondansetittelen(utkast.gjelder) : LEGG_TIL.tittel,
      innlegg: utkastene.innlegg?.tittel.trim() || INNLEGGET.tittel,
      varselsvar: varselsvartittel(utkast),
    })[utkast.art];
  function varselsvartittel(utkast: Skjemaarbeid) {
    if (utkast.art !== 'varselsvar' || !u) return '';
    const iBrevet = varsleneIBrevet(u, kjernesak.tilbudte, utkast.gjelder);
    const brevet = iBrevet && brevMedUtsagn(u, utkast.gjelder);
    if (brevet) return VARSELSVARET.svarPaaVarsleneI(brevet);
    const h = hjemmelenForVarselet(u, utkast.gjelder);
    const varslene = h ? null : varsleneIVederlagskravet(u, utkast.gjelder);
    return h
      ? SVARTITTEL_PAA_VARSELET[h]
      : varslene
        ? VARSELSVARET.tittel(
            postenITittelen(
              utkastene.varslenesvar[utkast.gjelder] ?? tomtVarslenesvar(),
              varslene.poster
            )
          )
        : '';
  }

  let melding = $state<{ tekst: string; art: 'sendt' | 'forkastet' | 'endret' } | null>(
    untrack(() => (kvittering ? { tekst: kvittering, art: 'sendt' } : null))
  );
  let kvittert = $state<Brevet | null>(null);
  let visNySakKvittering = $state(untrack(() => Boolean(kvittering)));

  function lukkKvittering() {
    kvittert = null;
    visNySakKvittering = false;
    if (melding?.art === 'sendt') melding = null;
  }

  let meldingen = $state<HTMLElement | null>(null);
  let proever = $state(false);
  let sistForsoekt = $state<string | null>(null);

  const u = $derived(kjernesak.utledning);
  /** Med det som er falt bort (OV-U144). Handlingene leser `u`. */
  const saken = $derived(u && slikDenVises(u));
  const levering = $derived(leveringene(kjernesak.sak?.leveringsoppdrag ?? []));
  const erEndringsordre = $derived(
    !!u?.journal.some((h) => h.art === 'sak' && h.sakstype === ENDRINGSORDRE)
  );
  // Kvitteringen etter sendingen har leveringen til Catenda (LV-U16): påberopelsen i en ny KOE-sak,
  // og endringsordren i en ny EO-sak (#3000).
  const kvittertBrev = $derived(
    kvittert ??
      (visNySakKvittering && u
        ? ((erEndringsordre
            ? brevene(u)[0]
            : brevene(u).find((b) => b.art === 'krav' && b.spor.includes('forhold'))) ?? null)
        : null)
  );
  const uid = $props.id();
  // Fokus flyttes til meldingen om den trukne påberopelsen når fokuset forsvant med skjemaet, ikke
  // når brukeren velger sporet eller står et annet sted (#2104).
  let nyttSpor = false;
  $effect(() => {
    if (!utenPaaberopelse) return;
    if (fokusErTapt() && !nyttSpor) utenPaaberopelse.focus();
  });
  /** Kvitteringen eller meldingen når den står, ellers overskriften på siden. */
  function fokuspunktet() {
    if (kvittertBrev) return arbeidsflate?.querySelector<HTMLElement>('[data-leveringen]');
    if (melding) return meldingen;
    // Endringsordren har ingen overskrift som kan få fokus fra før.
    const overskrift =
      arbeidsflate?.querySelector<HTMLElement>('h2[tabindex="-1"]') ??
      arbeidsflate?.querySelector<HTMLElement>('h2');
    if (overskrift) overskrift.tabIndex = -1;
    return overskrift;
  }
  // Alle veiene ut av et skjema, brevkontrollen og kvitteringen fjerner det som hadde fokus, også
  // Tilbake i nettleseren (#3301). Har brukeren flyttet fokus, blir det der. En ny sak kommer hit
  // med kvitteringen fra skjemaet på en annen side.
  let skalUt = untrack(() => !!kvittering);
  $effect(() => {
    if (arbeid.art !== 'les') {
      skalUt = true;
      return;
    }
    const kvitteringenStaar = !!kvittertBrev;
    if (!skalUt || !arbeidsflate) return;
    skalUt = kvitteringenStaar;
    untrack(() => {
      if (fokusErTapt()) fokuspunktet()?.focus();
    });
  });
  const brev = $derived(u ? brevene(u) : []);
  // Forholdet heter det TE påberoper i sporlista, som i sporhodet (OV-U78).
  const forholdsnavn = $derived((u && forholdetISaken(u)?.navn) ?? SPORNAVN.forhold);
  const sakskode = $derived.by(() => {
    const kode = kjernesak.sak?.merking?.sakskode;
    return kode ? sakensKode(kode) : null;
  });
  const prosjektet = $derived(
    kontrakten.prosjekt ? { navn: kontrakten.prosjekt, href: prosjekter } : null
  );

  // EO-saken og KOE-sakene den omfatter (EO-U49 punkt 5 og 66, #3000). EO-saken har ingen spor.
  const knyttedeIder = $derived.by((): string[] => {
    if (!u) return [];
    if (!erEndringsordre) return u.inngaarIEndringsordre ? [u.inngaarIEndringsordre.sak] : [];
    return u.journal.flatMap((h) =>
      h.art === 'dokument'
        ? h.dokument.utsagn.flatMap((x) => (x.art === 'endringsordre' ? x.omfatter : []))
        : []
    );
  });
  let knyttet = $state<Sakskortet[]>([]);
  const endringsordensKode = $derived(
    endringsordre ?? (erEndringsordre ? undefined : (knyttet[0]?.kode ?? undefined))
  );
  // Nøkkelen er stabil når utledningen regnes på nytt med de samme sakene, så de hentes ikke igjen.
  const knyttedeNoekkel = $derived(knyttedeIder.join(','));
  $effect(() => {
    const ider = knyttedeNoekkel ? knyttedeNoekkel.split(',') : [];
    if (!oppslag || !ider.length) {
      knyttet = [];
      return;
    }
    let gjeldende = true;
    void Promise.all(ider.map(oppslag)).then((rader) => {
      if (gjeldende) knyttet = rader.filter((r): r is Sakskortet => r !== null);
    });
    return () => (gjeldende = false);
  });

  // Det løsningen vet om hvert spor, under navnet i panelet: betegnelsen og brevet den gjelder
  // (panel B, #1899). Ikke hvem som skal handle (system.md, «Visningen sier det løsningen vet»).
  const uleste = $derived(ulesteBrev(brev, kjernesak.part, kjernesak.lesteBrev));
  const sporlinjer = $derived.by(() => {
    const betegnelser = betegnelsene(kjernesak.saksbilde);
    // Ved «Enige» står de to brevene enigheten i kjernen bygger på: kravet og svaret ved
    // sammenfall, svaret og aksepten ved aksept (KA-U1, `Enighet` i kjernen).
    const enigeI = (s: Spor): Brevet[] => {
      const e = saken?.spor[s].enighet;
      if (!u || !e) return [];
      const svaret = brevMedElement(u, e.grunnlag.svar);
      const foer =
        e.grunnlag.kilde === 'sammenfall'
          ? saken!.spor[s].gjeldendeKrav && brevMedElement(u, saken!.spor[s].gjeldendeKrav.id)
          : svaret;
      const holder = u.journal.find((h) => h.id === e.holder);
      const etter =
        e.grunnlag.kilde === 'sammenfall'
          ? svaret
          : holder?.art === 'dokument'
            ? (brev.find((x) => x.id === holder.dokument.id) ?? null)
            : null;
      return foer && etter && foer.id !== etter.id ? [foer, etter] : [];
    };
    const enige = {
      forhold: enigeI('forhold'),
      vederlag: enigeI('vederlag'),
      frist: enigeI('frist'),
    };
    const linje = (s: Spor) => {
      const b = u
        ? brevForLinja(
            brev.filter((x) => x.art !== 'innlegg'),
            s,
            erTrukket(u, s)
          )
        : undefined;
      const sist = brev.filter((x) => x.spor.includes(s)).at(-1);
      const kode = betegnelser[s];
      // Akseptfristen i et svar som ikke er godtatt, og en aksept etter den (U-11 i BF-44, U-6 i
      // BF-46), og et innlegg etter siste brev (D-9 og D-4 i BF-03), står under betegnelsen.
      const frist = u && s !== 'forhold' ? akseptfristen(u, s)?.dato : null;
      const oversittet = kjernesak.saksbilde?.spor.find((x) => x.spor === s)?.akseptEtterFristen;
      return {
        kode,
        betegnelse: kode ? BETEGNELSE[kode] : null,
        brev:
          kode === 'enige' && enige[s].length
            ? SAKEN.brevene(enige[s])
            : kode !== 'ingen_varsel_eller_krav' && b
              ? brevref(b)
              : null,
        tillegg: [
          frist
            ? SAKEN.akseptfrist(frist)
            : oversittet
              ? SAKEN.akseptEtterFristen(oversittet)
              : null,
          sist?.art === 'innlegg' ? TRAADEN.siste(sist) : null,
        ].filter((x): x is string => !!x),
        uleste: uleste.filter((b) => b.spor.includes(s)).length,
      };
    };
    return { forhold: linje('forhold'), vederlag: linje('vederlag'), frist: linje('frist') };
  });
  // Tilstanden styrer bare blekket i panelet, aldri en farge (system.md, «Skallet»).
  const sportilstand = (kode: Betegnelse | null) =>
    kode === 'ingen_varsel_eller_krav'
      ? 'tomt'
      : kode === 'enige' || kode === 'trukket' || kode === 'paalegg_frafalt'
        ? 'avklart'
        : 'aapent';
  const catendalenke = $derived(nySak ? null : (kjernesak.sak?.catenda_lenke ?? null));
  const parter = $derived(
    (['TE', 'BH'] as const).flatMap((part) =>
      kontraktsrader(kontrakten, [part === 'TE' ? 'entreprenoer' : 'byggherre']).map(
        ([etikett, navn]) => [part, etikett, navn] as const
      )
    )
  );

  // Svarutkastet i sporet er sendt eller forkastet.
  function tomtUtkast(s: Spor) {
    tom(svaretI[s]);
    fjernUtkast(s, 'svar');
  }
  /** Kravet eller svaret i sporet er lagt til eller forkastet, og tar korrespondansen med seg. */
  function tomtLagttil(s: Spor) {
    korrespondansene[s].lagtTil = null;
    fjernUtkastene(s, erLagtTil);
    lukkKorrespondansen(ENDRES, s);
  }
  function aapneKorrespondansen(gjelder: string, valg: Partial<Lagttilvalg> = {}) {
    // Et utkast som er i gang, står.
    korrespondansene[valgt].skjemaene[gjelder] ??= { ...tomtLagtTil(valgt), ...valg };
    aapneUtkast({ art: 'korrespondanse', gjelder });
  }
  function lukkKorrespondansen(gjelder: string, s = valgt) {
    delete korrespondansene[s].skjemaene[gjelder];
    vedleggene.rydd();
    fjernUtkast(s, 'korrespondanse', gjelder);
  }

  // Brevkontrollen for BHs svar i sporet, som svarer på gjeldende krav.
  function tilSvarkontroll(s: Spor, k: TilBrevkontrollen) {
    const krav = brev.find((b) => b.id === saken?.spor[s].gjeldendeKrav?.dokument);
    melding = null;
    tilArbeid({
      art: 'kontroll',
      versjon: kjernesak.versjon,
      ...k,
      sendTekst: BREVKONTROLL.sendSvaret,
      tilbakeTil: 'utkastet',
      svarerPaa: krav ?? null,
      tilbake: { art: 'svar' },
      utkastet: s,
    });
  }

  /** Brevkontrollen for BHs svar på varselet `gjelder` som står alene (VS-U79). */
  function tilVarselsvarkontroll(gjelder: string, k: TilBrevkontrollen) {
    melding = null;
    tilArbeid({
      art: 'kontroll',
      versjon: kjernesak.versjon,
      ...k,
      sendTekst: BREVKONTROLL.sendSvaret,
      tilbakeTil: 'utkastet',
      svarerPaa: (u && brevMedUtsagn(u, gjelder)) ?? null,
      tilbake: { art: 'varselsvar', gjelder },
      utkastet: null,
    });
  }

  /**
   * «Forrige brev» i brevkontrollen, med brevnummeret som lenke til brevet (system.md, «Det samme
   * utenfor tråden»). Et brev uten tekst kan ikke vises, og står uten lenke.
   */
  const forrigeBrev = (tekst: string, b: Brevet): Brevrelasjon => ({
    hva: NYVERSJON.forrigeBrev,
    brev: tekst,
    ...(b.avsnitt ? { lenke: { tekst: brevref(b), brev: b } } : {}),
  });

  /**
   * Brevkontrollen for TEs krav i sporet, med forrige krav og svaret på det som relasjoner. Et brev
   * med bare varsler, fra `skjema` for dem, er ikke en ny versjon av kravet (BF-37).
   */
  function tilKravkontroll(
    s: Kravspor,
    k: TilBrevkontrollen & Pick<Kontroll, 'vedlegg'>,
    skjema: (typeof kravetI)[Kravspor] | 'vederlagsvarsel' = kravetI[s]
  ) {
    const brevetMed = (x: Krav | Svar | null | undefined) =>
      skjema === kravetI[s] ? brev.find((b) => b.id === x?.dokument) : undefined;
    // Et nytt krav etter et trekk er ikke en ny versjon av det som er falt bort (OV-U144 punkt 3).
    const kravet = brevetMed(u?.spor[s].gjeldendeKrav);
    const svaret = brevetMed(u?.spor[s].gjeldendeSvar);
    melding = null;
    tilArbeid({
      art: 'kontroll',
      versjon: kjernesak.versjon,
      ...k,
      sendTekst: KRAVSKJEMA.sendTekst,
      tilbakeTil: KRAVSKJEMA.tilbakeTil,
      svarerPaa: null,
      relasjoner: [
        ...(kravet ? [forrigeBrev(KRAVSKJEMA.forrigeKravet(kravet), kravet)] : []),
        ...(svaret ? [{ hva: BREVKONTROLL.viserTil, brev: NYVERSJON.viserTilBrev(svaret) }] : []),
      ],
      kvittering: KRAVSKJEMA.kvittering,
      tilbake: { art: skjema },
      utkastet: null,
    });
  }

  function velgSpor(s: Spor) {
    nyttSpor = true;
    void tick().then(() => (nyttSpor = false));
    if (valgt !== s || arbeid.art !== 'les') tilArbeid({ art: 'les' }, s);
    melding = null;
  }

  /** Lenken til et spor flytter fokus til overskriften på siden, så tastaturet ikke mister plassen. */
  async function aapneSporet(s: Spor) {
    velgSpor(s);
    await fokuser(() => arbeidsflate?.querySelector<HTMLElement>('h2[tabindex="-1"]'));
  }
  const tilForholdet = () => aapneSporet('forhold');

  async function proevIgjen() {
    proever = true;
    let hentet = false;
    try {
      hentet = await kjernesak.last();
    } finally {
      proever = false;
      sistForsoekt = new Date().toISOString();
    }
    // Knappen forsvinner når saken er hentet. Har brukeren flyttet fokus imens, blir det der.
    await tick();
    if (hentet && fokusErTapt()) await fokuser(fokuspunktet);
  }

  /**
   * Meldingen når saken ikke kunne hentes på nytt (#3380). Står kvitteringen for brevet som
   * mangler, er den i samme melding, med første setning som overskrift. Brevkontrollen er laget mot
   * saken slik den er lastet, så saken oppdateres ikke under den.
   */
  const ikkeOppdatert = $derived.by(() => {
    if (!kjernesak.utdatert || arbeid.art === 'kontroll') return null;
    const { manglerBrev } = kjernesak;
    const T = SAKEN.ikkeOppdatert;
    if (manglerBrev !== 'sendt' && manglerBrev !== 'lagtTil')
      return {
        sendt: false,
        iKvitteringen: false,
        overskrift: T.overskrift,
        resten: '',
        tekst: manglerBrev ? T.tidligere : T.kanVaereEndret,
      };
    const kvitteringen = melding?.art === 'sendt' && !kvittertBrev ? melding.tekst : null;
    const [foerste, ...resten] = (kvitteringen ?? `${T[manglerBrev]}.`).split(/(?<=\.) /);
    const overskrift = foerste.replace(/\.$/, '');
    return {
      sendt: true,
      iKvitteringen: kvitteringen !== null,
      overskrift,
      resten: resten.join(' '),
      tekst: T.vises(overskrift.split(' ', 1)[0].toLowerCase()),
    };
  });

  function sendt(k: Kontroll, s: Spor) {
    if (k.utkastet) tomtUtkast(k.utkastet);
    if (k.tilbake.art === 'varselsvar') tomtVarselsutkast(k.tilbake.gjelder);
    // Utkastet kan ha byttet mellom kravet og varselet siden brevkontrollen ble åpnet.
    else if (k.tilbake.art === 'fristkrav' && k.kommando.type === 'send_varsel')
      etterFristvarselet();
    else if (erUtkastnavn(k.tilbake.art)) {
      tom(k.tilbake.art);
      fjernSkjemautkast(s, k.tilbake.art);
    }
    // Tilbake i nettleseren viser skjemaet mens brevet sendes.
    const staarIBrevet =
      valgt === s &&
      (arbeid.art === 'kontroll'
        ? arbeid.kommando === k.kommando
        : arbeid.art !== 'les' && utkastnoekkel(arbeid) === utkastnoekkel(k.tilbake));
    if (staarIBrevet) tilArbeid({ art: 'les' }, s, true);
    melding = {
      tekst: k.kvittering ?? MOTTATT.sendtTil(kjernesak.part === 'TE' ? 'BH' : 'TE'),
      art: 'sendt',
    };
    const id = kjernesak.sistSendteHendelse;
    if (staarIBrevet && u && id) kvittert = brevet(u, id);
  }

  /** Tilbake til saken med kvitteringen `tekst`, som får fokus. */
  async function tilSaken(tekst: string, art: 'sendt' | 'forkastet') {
    tilArbeid({ art: 'les' }, valgt, true);
    melding = { tekst, art };
    await fokuser(() => meldingen);
  }

  /** Utkastet i skjemaet `n` er forkastet. Svarutkastet forkastes med `forkast`. */
  function forkastUtkast(
    n: Exclude<
      Utkastnavn,
      (typeof svaretI)[Spor] | 'varselsvar' | 'varslenesvar' | 'varselbrevsvar'
    >
  ) {
    forkastVedleggene();
    tom(n);
    fjernSkjemautkast(valgt, n);
    const tekst =
      n === 'vederlagsvarsel'
        ? MOTTATT.varseletForkastet
        : n === 'vederlagskrav' || n === 'fristkrav'
          ? MOTTATT.kravetForkastet
          : MOTTATT.forkastet;
    return forkastetISporet(tekst);
  }
  /** Når et annet utkast står i sporet, sier meldingen hvilket som er forkastet, og hva som legges til. */
  function forkastetISporet(tekst: string) {
    const { lagtTil } = korrespondansene[valgt];
    const omtale = omtalen(lagtTil?.valg);
    const staar = lagtTil && omtale ? ` ${LEGG_TIL.staar(lagtTil.kategori, omtale)}` : '';
    return tilSaken(harUtkast(valgt) ? tekst + staar : MOTTATT.forkastet, 'forkastet');
  }

  /**
   * Etter en avvist sending kan saken være lastet på nytt. Har den fått en ny versjon, kan
   * «Svarer på», «Dette sender du» og virkningene være endret, og de regnes i skjemaet. Avsenderen
   * går da tilbake dit med valgene i behold, og brevkontrollen bygges på nytt derfra (oppdragsgiver
   * 07.11, punkt 2 i #1596). Er versjonen uendret, kan en annen sak ha fått nummeret. Brevet lages
   * da igjen av den samme kommandoen, så teksten og hodet avsenderen godkjenner, er det som sendes
   * (LV-U2, LV-U51, D-5 i BF-07). Avviser kjernen kommandoen nå, står brevet og meldingen fra
   * sendingen.
   */
  async function byggPaaNytt(k: Kontroll) {
    if (arbeid.art !== 'kontroll' || arbeid.kommando !== k.kommando) return;
    if (kjernesak.versjon !== k.versjon) {
      kjernesak.fjernFeil();
      tilArbeid(k.tilbake, valgt, true);
      melding = { tekst: MOTTATT.sakenEndret, art: 'endret' };
      await fokuser(() => meldingen);
      return;
    }
    const { brevet } = brevTilKontrollen(kjernesak, k.kommando, k.vedlegg);
    if (!brevet) return;
    // LV-U2.
    tilArbeid({ ...arbeid, ...brevet }, valgt, true);
  }

  type Skjema = {
    /** Handlingsnøklene fra kjernen som åpner skjemaet. `handlinger.py` leser dem. */
    noekler: readonly string[];
    aapne?: (noekkel: string) => void;
    /** Skjemaet står i arbeidsflaten. Det første i `skjemaene` som står, vises. */
    vises: (a: Arbeid) => boolean;
    /** Komponenten, i snippeten med samme navn som skjemaet. */
    skjema: Snippet<[Utledning]>;
  };
  /**
   * Svaret i `spor` og det nye svaret som erstatter det gjeldende (HF-U29). `utkastet` leser
   * svaret utkastet erstatter, og `fyll` fyller utkastet fra et svar, eller tomt. Med `ogsaa`
   * vises skjemaet også når den gir `true`.
   */
  function svaretPaaKravet(
    spor: Spor,
    skjema: Snippet<[Utledning]>,
    utkastet: { erstatter: () => string | undefined; fyll: (forrige: Svar | null) => void },
    ogsaa: () => boolean = () => false
  ): Omit<Skjema, 'noekler'> {
    // Nøklene står i `skjemaene`, der vakten for handlingsregisteret leser dem.
    const noekler = [`svare:${spor}`, `revidere:${spor}`];
    return {
      aapne: (n) => {
        const forrige = u?.spor[spor].gjeldendeSvar;
        // Et påbegynt nytt svar på det gjeldende svaret står. Et annet utkast kan ikke sendes
        // med handlingen, så skjemaet åpner med svaret det erstatter, eller tomt. Er et annet svar
        // blitt gjeldende mens utkastet sto, erstatter utkastet det (`oppdaterErstatter`).
        const erstatter = n === `revidere:${spor}` ? forrige?.id : undefined;
        if (utkastet.erstatter() !== erstatter && !(erstatter && harSvarutkast(spor)))
          utkastet.fyll(erstatter ? forrige! : null);
        aapneUtkast({ art: 'svar' });
      },
      vises: (a) =>
        a.art === 'svar' &&
        valgt === spor &&
        (ogsaa() ||
          noekler.some((n) => kjernesak.handlinger.includes(n)) ||
          (erLagtTil(a) && !!u?.spor[spor].gjeldendeKrav)),
      skjema,
    };
  }
  /**
   * Skjemaene i arbeidsflaten, med det tomme utkastet i `tommeUtkast`. Varden åpner dem fra «Det
   * du kan gjøre nå», med hele nøkkelen fra kjernen. Bare en nøkkel her blir en knapp som åpner
   * noe; resten sier at handlingen ikke er bygget (#1636, #1663).
   */
  const skjemaene = {
    korrigering: {
      noekler: [],
      vises: (a) => a.art === 'korrigering' && kanKorrigere(a.gjelder),
      skjema: korrigering,
    },
    kunnskapsdato: {
      noekler: [],
      vises: (a) =>
        a.art === 'kunnskapsdato' &&
        kjernesak.handlinger.includes(`oppgi_kunnskapsdato:${a.gjelder}`),
      skjema: kunnskapsdato,
    },
    retting: {
      noekler: [],
      vises: (a) =>
        a.art === 'retting' && kjernesak.handlinger.includes(`rette_datoen:${a.gjelder}`),
      skjema: retting,
    },
    nyversjon: {
      noekler: ['krav:forhold'],
      // Uten påberopelse i saken er det den første, i skjemaet `paaberopelse` (#2680).
      aapne: () => {
        const krav = u?.spor.forhold.gjeldendeKrav;
        if (u && krav) utkastene.nyversjon ??= nyttVersjonsutkast(u, krav.dokument);
        aapneUtkast({ art: krav ? 'nyversjon' : 'paaberopelse' });
      },
      vises: (a) =>
        a.art === 'nyversjon' &&
        !!utkastene.nyversjon &&
        valgt === 'forhold' &&
        kjernesak.handlinger.includes('krav:forhold') &&
        !!u?.spor.forhold.gjeldendeKrav,
      skjema: nyversjon,
    },
    paaberopelse: {
      noekler: [],
      vises: (a) =>
        a.art === 'paaberopelse' &&
        valgt === 'forhold' &&
        kjernesak.handlinger.includes('krav:forhold') &&
        !u?.spor.forhold.gjeldendeKrav,
      skjema: paaberopelse,
    },
    korrespondanse: {
      // OV-U79, OV-U80: korrespondanse parten har sendt utenfor løsningen (arbeidsvalget 16.11, #807).
      noekler: ['registrere_brev'],
      aapne: () => aapneKorrespondansen(NY),
      vises: (a) => a.art === 'korrespondanse' && a.gjelder in korrespondansene[valgt].skjemaene,
      skjema: korrespondanse,
    },
    innlegg: {
      // OV-U97, MM-U47: innlegget i fritekst fra begge parter, fra hodet til tråden (BF-03).
      noekler: ['sende_innlegg'],
      aapne: () => {
        utkastene.innlegg ??= nyttInnlegg();
        // Utkastet er ett i saken, og står på siden det sist ble åpnet fra.
        for (const s of ['forhold', 'vederlag', 'frist'] as const)
          if (s !== valgt) fjernUtkast(s, 'innlegg');
        aapneUtkast({ art: 'innlegg' });
      },
      vises: (a) =>
        a.art === 'innlegg' &&
        !!utkastene.innlegg &&
        kjernesak.handlinger.includes('sende_innlegg'),
      skjema: innlegg,
    },
    vederlagskrav: {
      noekler: ['krav:vederlag'],
      aapne: () => aapneUtkast({ art: 'vederlagskrav' }),
      vises: (a) =>
        a.art === 'vederlagskrav' &&
        valgt === 'vederlag' &&
        kjernesak.handlinger.includes('krav:vederlag'),
      skjema: vederlagskrav,
    },
    vederlagsvarsel: {
      // U-1 i BF-37: varslene uten krav.
      noekler: [
        'sende_varsel:vederlag',
        'sende_varsel:34.1.3',
        'sende_varsel:34.3.3',
        'sende_varsel:34.4',
        'varsle:vederlag',
        'varsle:34.1.3',
        'varsle:34.3.3',
        'varsle:34.4',
      ],
      aapne: (n) => {
        const [type, hjemmel] = fraHandlingsnoekkel(n);
        vederlagsvarsel(hjemmel, type === 'varsle');
        aapneUtkast({ art: 'vederlagsvarsel' });
      },
      vises: (a) =>
        a.art === 'vederlagsvarsel' &&
        valgt === 'vederlag' &&
        !!utkastene.vederlagsvarsel &&
        kanVarsleIVederlaget,
      skjema: vederlagsvarselet,
    },
    fristkrav: {
      // U-13: varselet etter punkt 33.4 alene, i skjemaet for kravet (BF-20 steg 4).
      noekler: ['krav:frist', 'sende_varsel:frist', 'varsle:frist'],
      aapne: (n) =>
        n === 'krav:frist' ? fristskjema('krav') : fristskjema('varsel', n === 'varsle:frist'),
      vises: (a) => a.art === 'fristkrav' && valgt === 'frist' && fristskjemaTilbudt(erLagtTil(a)),
      skjema: fristkrav,
    },
    forholdssvar: {
      // Det nye svaret har samme skjema som svaret, utfylt med det forrige (HF-U29, U-13 i BF-08).
      noekler: ['svare:forhold', 'revidere:forhold'],
      ...svaretPaaKravet(
        'forhold',
        forholdssvar,
        {
          erstatter: () => utkastene.forholdssvar.erstatter,
          fyll: (f) =>
            (utkastene.forholdssvar = f
              ? valgFraForholdssvaret(f, varsleneSomVelgesPaaNytt(u!, 'forhold', f.dokument))
              : tomtForholdssvar()),
        },
        () => utenPaaberopelsen()
      ),
    },
    // Det nye svaret på kravet har samme skjema som svaret (HF-U29, G-8 i BF-46).
    vederlagssvar: {
      noekler: ['svare:vederlag', 'revidere:vederlag'],
      ...svaretPaaKravet('vederlag', vederlagssvar, {
        erstatter: () => utkastene.vederlagssvar.erstatter,
        fyll: (f) =>
          (utkastene.vederlagssvar = f
            ? valgFraSvaret(
                f,
                u!.spor.vederlag.gjeldendeKrav!,
                varsleneSomVelgesPaaNytt(u!, 'vederlag', f.dokument)
              )
            : tomtSvar()),
      }),
    },
    fristsvar: {
      noekler: ['svare:frist', 'revidere:frist'],
      ...svaretPaaKravet('frist', fristsvar, {
        erstatter: () => utkastene.fristsvar.erstatter,
        fyll: (f) =>
          (utkastene.fristsvar = f
            ? valgFraFristsvaret(
                f,
                u!.spor.frist.gjeldendeKrav!,
                varsleneSomVelgesPaaNytt(u!, 'frist', f.dokument)
              )
            : tomtFristsvar()),
      }),
    },
    varselsvar: {
      // G-9 i BF-14, VS-U79, VS-U96 punkt 32: svaret på et varsel som står alene, og et nytt
      // svar på det, i sporet varselet står i.
      noekler: ['svare:*', 'revidere:*'],
      aapne: (n) => {
        let gjelder = kjernesak.tilbudte.find((h) => h.noekkel === n)!.gjelder!;
        // M-5 i BF-37: varslene i et brev med flere varsler besvares i ett svar.
        const iBrevet = u && varsleneIBrevet(u, kjernesak.tilbudte, gjelder);
        if (iBrevet) {
          gjelder = iBrevet[0]!.id;
          utkastene.varselbrevsvar[gjelder] ??= {};
        }
        // VS-U96 punkt 38: svaret bare på varslene i vederlagskravet `gjelder`.
        else if (u && varsleneIVederlagskravet(u, gjelder))
          utkastene.varslenesvar[gjelder] ??= tomtVarslenesvar();
        else utkastene.varselsvar[gjelder] ??= tomtVarselsvar();
        aapneUtkast({ art: 'varselsvar', gjelder });
      },
      vises: (a) =>
        a.art === 'varselsvar' &&
        valgt === varselsporet(a.gjelder) &&
        kanSvarePaaVarselet(a.gjelder),
      skjema: varselsvar,
    },
  } satisfies Record<string, Skjema>;
  const skjemalista: Skjema[] = Object.values(skjemaene);
  // #2680: totalentreprenøren som åpner en sak uten påberopelse, som en sak fra en topic, får
  // skjemaet for den. Det avgjøres én gang, når saken er lastet, og ikke etter at leseren har
  // valgt et annet spor. Skjemaet erstatter oversikten i historikken.
  let foersteVisningVurdert = false;
  const startspor = untrack(() => valgt);
  $effect(() => {
    if (foersteVisningVurdert || !u) return;
    foersteVisningVurdert = true;
    untrack(() => {
      if (kjernesak.part !== 'TE' || arbeid.art !== 'les' || valgt !== startspor) return;
      if (saken?.spor.forhold.gjeldendeKrav || !kjernesak.handlinger.includes('krav:forhold'))
        return;
      const neste = { art: 'paaberopelse' } as const;
      utkastArbeid.forhold = [neste, ...utkastArbeid.forhold];
      tilArbeid(neste, 'forhold', true);
    });
  });
  const aktivtSkjema = $derived(skjemalista.find((s) => s.vises(arbeid))?.skjema ?? null);
  /** Et utkast vises på oversikten bare når skjemaet for det kan åpnes nå. */
  const kanAapnes = (utkast: Skjemaarbeid) => skjemalista.some((s) => s.vises(utkast));
  /** Partens egne utkast først, så korrespondansen og det som legges til fra den. */
  const utkasterekka = $derived.by(() => {
    const fraKorrespondanse = (a: Skjemaarbeid) => a.art === 'korrespondanse' || erLagtTil(a);
    const kort = utkastArbeid[valgt].filter(kanAapnes);
    return [...kort.filter((a) => !fraKorrespondanse(a)), ...kort.filter(fraKorrespondanse)];
  });
  /**
   * Kjernen avviser et svar på en trukket påberopelse (`KRAV_TRUKKET`), så utkastet står bare med
   * valget om å forkaste det (#2104).
   */
  const utenPaaberopelsen = () =>
    !!u &&
    erTrukket(u, 'forhold') &&
    (korrespondansene.forhold.lagtTil !== null || harSvarutkast('forhold'));
  /**
   * Kravet eller svaret i korrespondansen fylles ut i skjemaet for det (OV-U80). Utkastet starter
   * uten partens eget, som står for seg (svaret på spørsmål 52 i #1065), så ingenting er forhåndsvalgt
   * fra det (U-7 i BF-49). Går parten tilbake til korrespondansen og videre, står det.
   */
  function videreFraKorrespondansen(gjelder: string, kategori: 'krav' | 'svar') {
    const her = korrespondansene[valgt];
    const valg = her.skjemaene[gjelder];
    if (!valg || !u) return;
    const foer = gjelder === ENDRES ? her.lagtTil : null;
    her.lagtTil =
      foer?.kategori === kategori ? { ...foer, valg } : { kategori, valg, utkast: alleTomme() };
    lukkKorrespondansen(gjelder);
    // Svarskjemaet byggherren kom fra, er ikke et påbegynt svar når det er tomt.
    if (gjelder === SVARET_FOER && erTomtForholdssvar(utkastene.forholdssvar))
      tomtUtkast('forhold');
    aapneUtkast(lagtTilArbeid(valgt, kategori));
  }
  const lagtTilArbeid = (s: Spor, kategori: 'krav' | 'svar'): Skjemaarbeid => ({
    art: kategori === 'svar' || s === 'forhold' ? 'svar' : kravetI[s],
    lagtTil: true,
  });
  /**
   * Er byggherrens gjeldende svar et annet enn da svaret ble påbegynt, erstatter utkastet det når
   * kjernen tilbyr bare et nytt svar (HF-U29, OV-U98). Det byggherren har fylt ut, står.
   */
  function oppdaterErstatter(s: Spor, lagtTil: boolean) {
    const legges = lagtTil ? korrespondansene[s].lagtTil : null;
    if (legges && u) {
      const { dato } = legges.valg.korrespondanse;
      legges.utkast[svaretI[s]].erstatter = svaretLagtTilErstatter(kjernesak, u, s, dato);
    } else if (!lagtTil) {
      const kan = (h: 'svare' | 'revidere') => kjernesak.handlinger.includes(`${h}:${s}`);
      if (kan('revidere') && !kan('svare'))
        utkastene[svaretI[s]].erstatter = u?.spor[s].gjeldendeSvar?.id;
    }
  }
  /**
   * D-13 og U-12 i BF-49: skjemaet for korrespondansen, utfylt fra dokumentasjonen `b` og med
   * henvisningen til den (`retter`), så parten kan velge det den er etter kontrakten.
   */
  function leggTilPaaNytt(u: Utledning, b: Brevet) {
    const d = u.journal.find((h) => h.art === 'dokument' && h.dokument.id === b.id);
    if (d?.art !== 'dokument') return;
    aapneKorrespondansen(b.id, {
      avsender: b.avsender,
      spor: [...d.dokument.spor],
      korrespondanse: {
        type: b.korrespondansetype,
        sendemaate: b.sendemaate,
        dato: b.sendt ?? '',
        // Dokumentet er alt i saken; størrelsen er ikke lagret med det.
        vedlegg: d.dokument.dokumentasjon.map((v) => ({ ...v, stoerrelse: 0 })),
        beskrivelse: b.beskrivelse ?? '',
        retter: b.id,
        // OV-U133: henvisningen står til parten fjerner den. Den gjelder motpartens registrering
        // slik den står nå, helst den tråden viser (OV-U132).
        ...(d.dokument.sammeKorrespondanse
          ? {
              samme:
                [b.vistI, ...b.ogsaaLagtTil.map((o) => o.id).reverse()].find((id) => {
                  const x = brev.find((y) => y.id === id);
                  return x !== undefined && x.lagtTilAv !== b.lagtTilAv;
                }) ?? undefined,
            }
          : {}),
      },
    });
  }
  /** Tilbake til korrespondansen fra krav- eller svarskjemaet. Endringen gjelder når parten går videre. */
  function tilKorrespondansen() {
    const { skjemaene, lagtTil } = korrespondansene[valgt];
    if (!lagtTil) return;
    skjemaene[ENDRES] ??= $state.snapshot(lagtTil.valg);
    tilbakeTil({ art: 'korrespondanse', gjelder: ENDRES });
  }
  /** Tilbake til skjemaet korrespondansen ble åpnet fra, uten å legge den til. */
  function avbrytKorrespondansen(gjelder: string) {
    const { lagtTil } = korrespondansene[valgt];
    forkastVedleggene();
    lukkKorrespondansen(gjelder);
    if (gjelder === ENDRES && lagtTil) tilbakeTil(lagtTilArbeid(valgt, lagtTil.kategori));
    else tilbakeTil(harSvarutkast(valgt) ? { art: 'svar' } : { art: 'les' });
  }
  /**
   * U-9 i BF-49: korrespondansen kravet eller svaret i sporet legges til fra, lagt til som
   * dokumentasjon med merket «Skjemaet er ikke fylt ut» (D-12). Gir det som hindret, eller `null`.
   */
  async function leggTilUtenSkjemaet(): Promise<string | null> {
    const s = valgt;
    const { lagtTil } = korrespondansene[s];
    if (!lagtTil) return LEGG_TIL.ikkeLagtTilFeil;
    const v = lagtTil.valg.korrespondanse;
    const hindring = await leggTilISaken(
      kjernesak,
      utenSkjemaet(v, s, lagtTil.kategori),
      vedleggskart(v.vedlegg),
      LEGG_TIL.ikkeLagtTilFeil
    );
    if (hindring) return hindring;
    void lagtTilKvittering(LEGG_TIL.avbrudd.lagtTil, s);
    return null;
  }
  /** Kravet eller svaret, eller korrespondansen det er bundet til, er lagt til i sporet `s`. */
  function lagtTilKvittering(tekst: string, s: Spor) {
    const her = valgt === s && (erLagtTil(arbeid) || erKorrespondansen(ENDRES));
    tomtLagttil(s);
    // Et varsel TE ikke har fylt ut, kan ikke sendes når kravet er varselet.
    const varselet = utkastene.fristkrav?.hva === 'varsel' && !utkastene.fristkrav.utenfor;
    if (s === 'frist' && varselet && !kjernesak.handlinger.includes('sende_varsel:frist'))
      etterFristvarselet();
    return kvitter(tekst, her);
  }
  const erKorrespondansen = (gjelder: string) =>
    arbeid.art === 'korrespondanse' && arbeid.gjelder === gjelder;
  /** Har parten gått til noe annet mens det ble lagt til, blir parten der og ser kvitteringen. */
  function kvitter(tekst: string, tilbake: boolean) {
    if (tilbake) return tilSaken(tekst, 'sendt');
    melding = { tekst, art: 'sendt' };
  }
  // Parten kan bytte spor før serveren svarer, så sporet og korrespondansen er gitt når sendingen
  // begynner, ikke når kvitteringen kommer.
  const skjemaetErLagtTil = (s: Spor) => () =>
    lagtTilKvittering(LEGG_TIL.lagtTil[korrespondansene[s].lagtTil?.kategori ?? 'krav'], s);
  /** Korrespondansen er lagt til fra skjemaet for den, uten et eget skjema for kravet eller svaret. */
  const korrespondansenErLagtTil =
    (s: Spor, gjelder: string) => (k: keyof typeof LEGG_TIL.lagtTil) => {
      const tekst = LEGG_TIL.lagtTil[k];
      if (gjelder === ENDRES) return lagtTilKvittering(tekst, s);
      const her = valgt === s && erKorrespondansen(gjelder);
      lukkKorrespondansen(gjelder, s);
      return kvitter(tekst, her);
    };
  /** Kravet eller svaret som legges til, er forkastet. Partens eget utkast står. */
  function forkastLagtTil() {
    const { lagtTil } = korrespondansene[valgt];
    const omtale = omtalen(lagtTil?.valg);
    forkastVedleggene();
    tomtLagttil(valgt);
    return forkastetISporet(
      lagtTil && omtale ? LEGG_TIL.forkastet(lagtTil.kategori, omtale) : MOTTATT.forkastet
    );
  }
  /**
   * Skjemaet for varslene i vederlaget alene (U-1 i BF-37), med en rad for `hjemmel` når skjemaet
   * ikke har varselet, og som registrering når `registrer`. Utkastet er et annet enn utkastet til
   * kravet, så hvert av dem står til det selv er sendt eller forkastet (#3228).
   */
  function vederlagsvarsel(hjemmel: Vederlagsvarselhjemmel, registrer: boolean) {
    const forrige = utkastene.vederlagsvarsel;
    if (!forrige?.rader.length) {
      utkastene.vederlagsvarsel = startvarsling(hjemmel, registrer);
      return;
    }
    const varsling = {
      ...forrige,
      utenfor: registrer ? (forrige.utenfor ?? tomKorrespondanse()) : null,
    };
    // Varselet TE åpnet fra handlingene, får en rad når skjemaet ikke har det.
    const tilbudt = tilbudteHjemler(kjernesak.handlinger, registrer);
    if (
      !varsling.rader.some((r) => r.hjemmel === hjemmel) &&
      hjemlerForRaden(varsling, null, tilbudt).includes(hjemmel)
    )
      varsling.rader = [...varsling.rader, nyVarselrad(varsling, hjemmel)];
    utkastene.vederlagsvarsel = varsling;
  }

  /**
   * Varselet etter punkt 33.4 alene er sendt, registrert eller forkastet. Har TE skrevet i kravet,
   * står utkastet til kravet, og ellers forkastes det. Svaret er `true` når kravet står.
   */
  function etterFristvarselet(forkastet = false): boolean {
    // Kravet kan være lagt til mens varselet sto.
    const v = utkastene.fristkrav && u ? oppdatertFristkrav(utkastene.fristkrav, u) : null;
    const kravet =
      v && u ? kravetEtterVarselet(v, u, forkastet ? (v.utenforIKravet ?? null) : null) : null;
    if (kravet) {
      utkastene.fristkrav = kravet;
      vedleggene.rydd();
      return true;
    }
    tom('fristkrav');
    fjernUtkast('frist', 'fristkrav');
    return false;
  }

  /** Varselet er forkastet. TE kommer tilbake til kravet når utkastet til det står (#3223). */
  async function forkastVarselet() {
    forkastVedleggene();
    if (!etterFristvarselet(true)) return tilSaken(MOTTATT.forkastet, 'forkastet');
    melding = { tekst: MOTTATT.varseletForkastet, art: 'forkastet' };
    await fokuser(() => meldingen);
  }

  /**
   * Skjemaet for kravet om fristforlengelse, med varselet alene eller kravet valgt. Uten
   * `sende_varsel:frist` registreres varselet (VS-U16).
   */
  function fristskjema(hva: Fristkravvalg['hva'], registrer = false) {
    if (u) {
      const v = utkastene.fristkrav ?? fristkravstart(u);
      utkastene.fristkrav = hva === 'varsel' ? tilVarselet(v, registrer) : tilKravet(v);
    }
    aapneUtkast({ art: 'fristkrav' });
  }
  // U-11: svaret på forespørselen etter punkt 33.6.2 åpner skjemaet for kravet.
  const foresporselssvar = $derived(
    kjernesak.tilbudte.filter((h) => h.type === 'svare_paa_foresporsel').map((h) => h.noekkel)
  );
  /**
   * Nøkkelen `type:*` gjelder hver tilbudt handling av typen som viser til et element, som
   * nøklene i handlingsregisteret (#2003).
   */
  const noeklene = (s: Skjema) =>
    s.noekler.flatMap((n) =>
      n.endsWith(':*')
        ? kjernesak.tilbudte
            .filter((h) => h.gjelder !== null && `${h.type}:*` === n)
            .map((h) => h.noekkel)
        : [n]
    );
  const skjemanoeklene = $derived([...skjemalista.flatMap(noeklene), ...foresporselssvar]);
  function aapne(n: string) {
    const skjema = skjemalista.find((s) => noeklene(s).includes(n));
    if (skjema?.aapne) skjema.aapne(n);
    else if (foresporselssvar.includes(n)) fristskjema('krav');
  }
  /** Fristskjemaet står åpent når kjernen tilbyr en av handlingene det åpnes fra. */
  const fristskjemaTilbudt = (lagtTil: boolean) => {
    const hva = (!lagtTil && utkastene.fristkrav?.hva) || 'krav';
    return kjernesak.tilbudte.some((h) => h.spor === 'frist' && FRISTSKJEMAET[hva].has(h.type));
  };

  /**
   * Skjemaet for korrigeringen vises når kjernen tilbyr den og opplysningen står i et brev i saken
   * (#1647).
   */
  const kanKorrigere = (gjelder: string) =>
    kjernesak.handlinger.includes(`korrigere:${gjelder}`) &&
    !!u &&
    datoopplysningene(u).some((o) => o.id === gjelder);

  /**
   * Et nytt innlegg viser til motpartens siste brev på siden, ellers i saken (U-2 i BF-03). Parten
   * kan velge et annet brev i skjemaet.
   */
  function nyttInnlegg(): Innleggsvalg {
    const motpart = kjernesak.part === 'TE' ? 'BH' : 'TE';
    const fraMotparten = (liste: Brevet[]) => liste.findLast((b) => b.avsender === motpart);
    const b = fraMotparten(brevITraaden(brev, valgt)) ?? fraMotparten(brev) ?? brev.at(-1);
    return { gjelder: b?.id ?? '', tittel: '', tekst: '', vedlegg: [] };
  }

  /** Teksten står slik den sist ble sendt (S-3 B i BF-10), og vedleggene følger ikke med (U-8). */
  const nyttVersjonsutkast = (u: Utledning, dokument: string): Versjonsvalg => ({
    tekst: brevinnholdene(u).get(dokument)?.utdypning ?? '',
    vedlegg: [],
    opplasting: { venter: [], feil: [] },
  });

  /**
   * Svaret innlegget ikke endrer, og det parten fortsatt kan gjøre (U-3, D-4, D-10). Svaret er det
   * gjeldende i sporet til brevet innlegget viser til (G-7), det første sporet som har et svar.
   */
  function innleggetsVirkning(viserTil: Brevet) {
    const mottaker = kjernesak.part === 'TE' ? 'BH' : 'TE';
    const spor = viserTil.spor.find((s) => u?.spor[s].gjeldendeSvar) ?? viserTil.spor[0] ?? valgt;
    const svaret = brev.find((b) => b.id === u?.spor[spor].gjeldendeSvar?.dokument) ?? null;
    const kanGodta =
      kjernesak.handlinger.includes(`godta:${spor}`) &&
      kjernesak.handlinger.includes(`krav:${spor}`);
    const te = kjernesak.part === 'TE' && svaret && kanGodta;
    const bh = kjernesak.part === 'BH' && svaret;
    // Et nytt svar nevnes bare når kjernen tilbyr det (U-10 i BF-03).
    const nyttSvar = kjernesak.handlinger.includes(`revidere:${spor}`);
    return {
      virkninger: [
        INNLEGGET.sendesTil(mottaker, svaret, spor),
        ...(te ? [INNLEGGET.fortsattTE] : bh ? [INNLEGGET.standpunkteneBH(nyttSvar)] : []),
      ],
      kvittering: INNLEGGET.kvittering(
        mottaker,
        svaret,
        te ? INNLEGGET.kvitteringTE : bh && nyttSvar ? INNLEGGET.kvitteringBH : null
      ),
    };
  }

  function forkast() {
    if (aapentLagtTil) return forkastLagtTil();
    forkastVedleggene();
    tomtUtkast(valgt);
    return forkastetISporet(MOTTATT.svaretForkastet);
  }
</script>

<!-- Skjemaene i `skjemaene`, med utkastet i `utkastene`. -->
{#snippet ikkeOppdatertMelding(m: NonNullable<typeof ikkeOppdatert>)}
  <Melding art={m.sendt ? 'kvittering' : 'info'} ikon levende={!m.iKvitteringen}>
    <strong>{m.overskrift}</strong>
    {#if m.resten}<p>{m.resten}</p>{/if}
    <p>
      {m.tekst}
      <Knapp variant="lenke" kompakt opptatt={proever} onclick={proevIgjen}
        >{proever ? SAKEN.proever : SAKEN.oppdater}</Knapp
      >
    </p>
  </Melding>
{/snippet}

{#snippet korrigering(u: Utledning)}
  {#if arbeid.art === 'korrigering'}
    {@const gjelder = arbeid.gjelder}
    <Korrigering
      {kjernesak}
      {u}
      {gjelder}
      bind:valg={utkastene.korrigering}
      onforkast={() => forkastUtkast('korrigering')}
      onbrevkontroll={(k) => {
        const viserTil = datoopplysningene(u).find((o) => o.id === gjelder)?.brev ?? null;
        melding = null;
        tilArbeid({
          art: 'kontroll',
          versjon: kjernesak.versjon,
          ...k,
          sendTekst: KORRIGERING.sendTekst,
          tilbakeTil: KORRIGERING.tilbakeTil,
          svarerPaa: viserTil,
          henvisning: BREVKONTROLL.viserTil,
          kvittering: KORRIGERING.kvittering(
            (k.kommando.paalegg_mottatt ?? k.kommando.klar_over_forholdet) as string,
            k.kommando.paalegg_mottatt ? 'paalegg_mottatt' : 'klar_over_forholdet',
            avsluttetAvTe(u)
          ),
          tilbake: { art: 'korrigering', gjelder },
          utkastet: null,
        });
      }}
    />
  {/if}
{/snippet}

{#snippet kunnskapsdato(u: Utledning)}
  {#if arbeid.art === 'kunnskapsdato'}
    {@const gjelder = arbeid.gjelder}
    <Kunnskapsdato
      {kjernesak}
      {u}
      {gjelder}
      bind:valg={utkastene.kunnskapsdato}
      onforkast={() => forkastUtkast('kunnskapsdato')}
      onbrevkontroll={(k) => {
        melding = null;
        tilArbeid({
          art: 'kontroll',
          versjon: kjernesak.versjon,
          ...k,
          sendTekst: KUNNSKAPSDATO.sendTekst,
          tilbakeTil: KUNNSKAPSDATO.tilbakeTil,
          svarerPaa: brevMedUtsagn(u, gjelder),
          henvisning: BREVKONTROLL.viserTil,
          kvittering: KUNNSKAPSDATO.kvittering(
            k.kommando.klar_over_utgiftene as string,
            avsluttetAvTe(u)
          ),
          tilbake: { art: 'kunnskapsdato', gjelder },
          utkastet: null,
        });
      }}
    />
  {/if}
{/snippet}

{#snippet retting(u: Utledning)}
  {#if arbeid.art === 'retting'}
    {@const gjelder = arbeid.gjelder}
    <Retting
      {kjernesak}
      {u}
      {gjelder}
      endringsordre={endringsordensKode}
      bind:valg={utkastene.retting}
      onforkast={() => forkastUtkast('retting')}
      onbrevkontroll={(k) => {
        melding = null;
        tilArbeid({
          art: 'kontroll',
          versjon: kjernesak.versjon,
          ...k,
          sendTekst: RETTING.sendTekst,
          tilbakeTil: RETTING.tilbakeTil,
          svarerPaa: brevMedUtsagn(u, gjelder),
          henvisning: BREVKONTROLL.viserTil,
          kvittering: RETTING.kvittering(
            datorettingene(u, gjelder)!.det,
            k.kommando.dato as string,
            avsluttetAvTe(u),
            endringsordensKode
          ),
          tilbake: { art: 'retting', gjelder },
          utkastet: null,
        });
      }}
    />
  {/if}
{/snippet}

{#snippet nyversjon(u: Utledning)}
  {#if utkastene.nyversjon}
    <Paaberopelsesversjon
      {kjernesak}
      {grense}
      {u}
      bind:valg={utkastene.nyversjon}
      onforkast={() => forkastUtkast('nyversjon')}
      onbrevkontroll={(k) => {
        const svaret = brev.find((b) => b.id === u.spor.forhold.gjeldendeSvar?.dokument);
        const kravet = brev.find((b) => b.id === u.spor.forhold.gjeldendeKrav?.dokument);
        melding = null;
        tilArbeid({
          art: 'kontroll',
          versjon: kjernesak.versjon,
          ...k,
          sendTekst: NYVERSJON.sendTekst,
          tilbakeTil: NYVERSJON.tilbakeTil,
          svarerPaa: svaret ?? null,
          henvisning: BREVKONTROLL.viserTil,
          relasjoner: [
            ...(kravet ? [forrigeBrev(NYVERSJON.forrigeBrevet(kravet), kravet)] : []),
            ...(svaret
              ? [{ hva: BREVKONTROLL.viserTil, brev: NYVERSJON.viserTilBrev(svaret) }]
              : []),
          ],
          kvittering: NYVERSJON.kvittering,
          tilbake: { art: 'nyversjon' },
          utkastet: null,
        });
      }}
    />
  {/if}
{/snippet}

{#snippet paaberopelse(u: Utledning)}
  <NySak
    utkast={utkastene.paaberopelse}
    onendret={(utfylling) => (utkastene.paaberopelse = utfylling)}
    onavbrutt={() => forkastUtkast('paaberopelse')}
    vedleggForNySak={grense}
    onvedlegg={(v) => (paaberopelsesvedlegg = v)}
    saken={{
      kjernesak,
      u,
      onbrevkontroll: (k) => {
        melding = null;
        tilArbeid({
          art: 'kontroll',
          versjon: kjernesak.versjon,
          ...k,
          sendTekst: NYSAK.sendTekst,
          tilbakeTil: NYSAK.tilbakeTil,
          svarerPaa: null,
          kvittering: NYSAK.kvittering,
          tilbake: { art: 'paaberopelse' },
          utkastet: null,
        });
      },
    }}
  />
{/snippet}

{#snippet sendtBrev(b: Brevet)}
  <Brevpanel brev={b} journal={kjernesak.journal} iRaden />
{/snippet}

{#snippet korrespondanse(u: Utledning)}
  {#if arbeid.art === 'korrespondanse'}
    {@const gjelder = arbeid.gjelder}
    {@const { skjemaene, lagtTil } = korrespondansene[valgt]}
    {#key gjelder}
      <Korrespondanseskjema
        {kjernesak}
        {grense}
        {u}
        spor={valgt}
        bind:valg={skjemaene[gjelder]}
        iGang={gjelder !== ENDRES && lagtTil
          ? { kategori: lagtTil.kategori, omtale: omtalen(lagtTil.valg) ?? '' }
          : null}
        oniGang={() => lagtTil && aapneUtkast(lagtTilArbeid(valgt, lagtTil.kategori))}
        onneste={(k) => videreFraKorrespondansen(gjelder, k)}
        onlagttil={korrespondansenErLagtTil(valgt, gjelder)}
        onavbryt={() => avbrytKorrespondansen(gjelder)}
      />
    {/key}
  {/if}
{/snippet}

{#snippet innlegg(u: Utledning)}
  {#if utkastene.innlegg}
    <Innlegg
      {kjernesak}
      {grense}
      {u}
      spor={valgt}
      bind:valg={utkastene.innlegg}
      virkninger={(b) => innleggetsVirkning(b).virkninger}
      onforkast={() => forkastUtkast('innlegg')}
      onbrevkontroll={({ viserTil, ...k }) => {
        melding = null;
        tilArbeid({
          art: 'kontroll',
          versjon: kjernesak.versjon,
          ...k,
          sendTekst: INNLEGGET.sendTil(kjernesak.part === 'TE' ? 'BH' : 'TE'),
          tilbakeTil: INNLEGGET.tilbakeTil,
          svarerPaa: viserTil,
          henvisning: BREVKONTROLL.viserTil,
          kvittering: innleggetsVirkning(viserTil).kvittering,
          tilbake: { art: 'innlegg' },
          utkastet: null,
        });
      }}
    />
  {/if}
{/snippet}

{#snippet vederlagskrav(u: Utledning)}
  <Vederlagskrav
    {kjernesak}
    {grense}
    {u}
    lagtTil={korrespondansen}
    onavbrudd={leggTilUtenSkjemaet}
    onendre={tilKorrespondansen}
    onlagttil={skjemaetErLagtTil(valgt)}
    bind:valg={skjemautkast.vederlagskrav}
    onforkast={() => (aapentLagtTil ? forkastLagtTil() : forkastUtkast('vederlagskrav'))}
    onbrevkontroll={(k) => tilKravkontroll('vederlag', k)}
    onkunnskapsdato={(gjelder) => {
      melding = null;
      aapneUtkast({ art: 'kunnskapsdato', gjelder });
    }}
  />
{/snippet}

{#snippet vederlagsvarselet(u: Utledning)}
  {#if utkastene.vederlagsvarsel}
    <Vederlagsvarsel
      {kjernesak}
      {grense}
      {u}
      bind:valg={utkastene.vederlagsvarsel}
      onforkast={() => forkastUtkast('vederlagsvarsel')}
      onbrevkontroll={(k) => tilKravkontroll('vederlag', k, 'vederlagsvarsel')}
      onregistrert={() => {
        tom('vederlagsvarsel');
        fjernUtkast('vederlag', 'vederlagsvarsel');
        return tilSaken(VEDERLAGSVARSEL.registrert, 'sendt');
      }}
      onkunnskapsdato={(gjelder) => {
        melding = null;
        aapneUtkast({ art: 'kunnskapsdato', gjelder });
      }}
    />
  {/if}
{/snippet}

{#snippet fristkrav(u: Utledning)}
  <!-- Feilene i varselet alene følger ikke med til kravet. -->
  {#key skjemautkast.fristkrav?.hva ?? 'krav'}
    <Fristkrav
      {kjernesak}
      {grense}
      {u}
      {sakslenke}
      ontilSporet={tilSporet}
      lagtTil={korrespondansen}
      onavbrudd={leggTilUtenSkjemaet}
      onendre={tilKorrespondansen}
      onlagttil={skjemaetErLagtTil(valgt)}
      bind:valg={skjemautkast.fristkrav}
      onforkast={() =>
        aapentLagtTil
          ? forkastLagtTil()
          : utkastene.fristkrav?.hva === 'varsel'
            ? forkastVarselet()
            : forkastUtkast('fristkrav')}
      onbrevkontroll={(k) => tilKravkontroll('frist', k)}
      onregistrert={() => {
        etterFristvarselet();
        return tilSaken(FRISTKRAV.registrert, 'sendt');
      }}
      onrett={(gjelder) => {
        melding = null;
        aapneUtkast({ art: 'retting', gjelder });
      }}
    />
  {/key}
{/snippet}

{#snippet forholdssvar(u: Utledning)}
  {#if utenPaaberopelsen()}
    <div
      class="uten-paaberopelse"
      tabindex="-1"
      aria-labelledby={`${uid}-uten-paaberopelse`}
      bind:this={utenPaaberopelse}
    >
      <Melding art="info" levende={false} id={`${uid}-uten-paaberopelse`}
        >{FORHOLDET.svaretUtenPaaberopelse(!!aapentLagtTil)}</Melding
      >
      <Forkastutkast tekst={FORHOLDET.forkastSvaret} onforkast={forkast} />
    </div>
  {:else}
    <Forholdssvar
      {kjernesak}
      {u}
      lagtTil={korrespondansen}
      onendre={tilKorrespondansen}
      onavbrudd={leggTilUtenSkjemaet}
      onleggtil={() =>
        // Svaret parten har gitt før, er sendt av parten selv (U-2 i BF-49).
        aapneKorrespondansen(SVARET_FOER, { avsender: kjernesak.part, kategori: 'svar' })}
      onlagttil={skjemaetErLagtTil(valgt)}
      bind:valg={skjemautkast.forholdssvar}
      onforkast={forkast}
      onbrevkontroll={(k) => tilSvarkontroll('forhold', k)}
    />
  {/if}
{/snippet}

{#snippet vederlagssvar(u: Utledning)}
  <Vederlagssvar
    {kjernesak}
    {u}
    bind:valg={skjemautkast.vederlagssvar}
    onforkast={forkast}
    onbrevkontroll={(k) => tilSvarkontroll('vederlag', k)}
    onforholdet={tilForholdet}
    lagtTil={korrespondansen}
    onendre={tilKorrespondansen}
    onavbrudd={leggTilUtenSkjemaet}
    onlagttil={skjemaetErLagtTil(valgt)}
  />
{/snippet}

{#snippet fristsvar(u: Utledning)}
  <Fristsvar
    {kjernesak}
    {u}
    bind:valg={skjemautkast.fristsvar}
    onforkast={forkast}
    onbrevkontroll={(k) => tilSvarkontroll('frist', k)}
    onforholdet={tilForholdet}
    lagtTil={korrespondansen}
    onendre={tilKorrespondansen}
    onavbrudd={leggTilUtenSkjemaet}
    onlagttil={skjemaetErLagtTil(valgt)}
  />
{/snippet}

{#snippet varselsvar(u: Utledning)}
  {#if arbeid.art === 'varselsvar'}
    {@const gjelder = arbeid.gjelder}
    {@const varselet = varseletSvaretPaa(u, gjelder)}
    {@const varslene = varselet ? null : varsleneIVederlagskravet(u, gjelder)}
    {@const iBrevet = varsleneIBrevet(u, kjernesak.tilbudte, gjelder)}
    {#if iBrevet && utkastene.varselbrevsvar[gjelder]}
      {#key gjelder}
        <Varselbrevsvar
          {kjernesak}
          {u}
          varslene={iBrevet}
          bind:valg={utkastene.varselbrevsvar[gjelder]}
          onforkast={() => {
            tomtVarselsutkast(gjelder);
            return tilSaken(MOTTATT.forkastet, 'forkastet');
          }}
          onbrevkontroll={(k) => tilVarselsvarkontroll(gjelder, k)}
          onforholdet={tilForholdet}
        />
      {/key}
    {:else if varslene && utkastene.varslenesvar[gjelder]}
      {#key gjelder}
        <Varslenesvar
          {kjernesak}
          {u}
          {varslene}
          bind:valg={utkastene.varslenesvar[gjelder]}
          onforkast={() => {
            tomtVarselsutkast(gjelder);
            return tilSaken(MOTTATT.forkastet, 'forkastet');
          }}
          onbrevkontroll={(k) => tilVarselsvarkontroll(gjelder, k)}
          onforholdet={tilForholdet}
        />
      {/key}
    {:else if varselet && utkastene.varselsvar[gjelder]}
      {#key gjelder}
        <Varselsvar
          {kjernesak}
          {u}
          {varselet}
          bind:valg={utkastene.varselsvar[gjelder]}
          onforkast={() => {
            tomtVarselsutkast(gjelder);
            return tilSaken(MOTTATT.forkastet, 'forkastet');
          }}
          onbrevkontroll={(k) => tilVarselsvarkontroll(gjelder, k)}
          onforholdet={tilForholdet}
          nyttSvarPaaKravet={kjernesak.handlinger.includes('revidere:vederlag')
            ? () => aapne('revidere:vederlag')
            : null}
        />
      {/key}
    {/if}
  {/if}
{/snippet}

{#snippet utkastkortene()}
  {#each utkasterekka as utkast (utkastnoekkel(utkast))}
    <section class="utkastkort" aria-label={SAKEN.utkast}>
      <h2 id={`${uid}-utkast-${utkastnoekkel(utkast)}`}>{utkasttittel(utkast)}</h2>
      <Knapp
        variant="primaer"
        aria-describedby={`${uid}-utkast-${utkastnoekkel(utkast)}`}
        onclick={() => aapneUtkast(utkast)}>{SAKEN.fortsettUtkastet}</Knapp
      >
    </section>
  {/each}
{/snippet}

{#snippet sporgruppene(spor: Snippet<[Spor]>)}
  {#each SPORGRUPPENE as gruppe (gruppe.id)}
    <div class="gruppe">
      <p class="etikett" id={`spor-${gruppe.id}`}>{gruppe.etikett}</p>
      <ul class="valgene" aria-labelledby={`spor-${gruppe.id}`}>
        {#each gruppe.spor as s (s)}
          <li>{@render spor(s)}</li>
        {/each}
      </ul>
    </div>
  {/each}
{/snippet}

{#snippet sporIsaken(s: Spor)}
  {@const l = sporlinjer[s]}
  <button
    type="button"
    class="valg {sportilstand(l.kode)}"
    class:forholdet={s === 'forhold'}
    aria-current={valgt === s ? 'page' : undefined}
    onclick={() => velgSpor(s)}
  >
    <span class="navn">{s === 'forhold' ? forholdsnavn : SPORNAVN[s]}</span>
    <span class="kortnavn">{TRAADEN.sporet[s]}</span>
    <span class="ulestprikk" class:synlig={l.uleste > 0} aria-hidden="true"></span>
    {#if l.betegnelse || l.brev}<span class="st"
        >{#if l.betegnelse}<span class="betegnelse">{l.betegnelse}</span
          >{/if}{#if l.betegnelse && l.brev}<span class="prikk" aria-hidden="true">·</span><span
            class="visually-hidden">{SAKEN.skilleForSkjermleseren}</span
          >{/if}{#if l.brev}<span class="brevet">{l.brev}</span>{/if}</span
      >{/if}
    {#each l.tillegg as t (t)}<span class="st2">{t}</span>{/each}
    {#if l.uleste}<span class="uleste"
        ><span class="visually-hidden">{SAKEN.skilleForSkjermleseren}</span>{TRAADEN.antallUleste(
          l.uleste
        )}</span
      >{/if}
    {#if harUtkast(s)}{@render utkastmerket(valgt === s)}{/if}
  </button>
{/snippet}

<!-- Før sendingen er sporene ikke valg ennå, og kravene har ingen status (U-13 i BF-05). -->
{#snippet sporFoerSendingen(s: Spor)}
  {#if s === 'forhold'}
    <div class="valg utenhandling aapent forholdet" aria-current="page">
      <span class="navn" class:ikkevalgt={!iSkjemaet.forhold}
        >{iSkjemaet.forhold ?? SPORNAVN.forhold}</span
      >
      <span class="kortnavn">{TRAADEN.sporet[s]}</span>
      {@render utkastmerket(false)}
    </div>
  {:else}
    <div class="valg utenhandling tomt">
      <span class="navn">{SPORNAVN[s]}</span>
      <span class="kortnavn">{TRAADEN.sporet[s]}</span>
    </div>
  {/if}
{/snippet}

<!-- «Knyttet til» i saksomslaget, som i `grunnlagsoversikt-v2.html` (#3000). -->
{#snippet knytninger(
  rader: readonly Sakskortet[],
  overskrift: string,
  tom: string | null,
  relasjon: string | null
)}
  <section class="knyttet" aria-labelledby="knyttet-overskrift">
    <h2 class="knyttet-overskrift" id="knyttet-overskrift">{overskrift}</h2>
    {#if rader.length}
      <ul>
        {#each rader as r (r.sakId)}
          <li>
            {#snippet kortet()}
              {#if r.kode}<span class="kode">{r.kode}</span>{/if}
              <span class="knyttet-tittel">{r.tittel ?? SAKSLISTE.utenTittel}</span>
              {#if relasjon}<span class="knyttet-relasjon">{relasjon}</span>{/if}
            {/snippet}
            {#if sakslenke}
              <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
              <a href={sakslenke(r.sakId)}>{@render kortet()}</a>
            {:else}
              {@render kortet()}
            {/if}
          </li>
        {/each}
      </ul>
    {:else if tom}
      <p class="knyttet-tom">{tom}</p>
    {/if}
  </section>
{/snippet}

{#snippet partene()}
  {#if parter.length}
    <section class="parter" aria-label={SAKEN.partene}>
      <dl>
        {#each parter as [part, etikett, navn] (part)}
          <div>
            <dt>{etikett}</dt>
            <dd>
              <span class="partnavn">{navn}</span>
              <!-- Ringen er nøkkelen mot ringene i brevtråden (system.md, «Skallet»). -->
              <span class="ring" class:fylt={part === 'BH'} aria-hidden="true">{part}</span>
            </dd>
          </div>
        {/each}
      </dl>
    </section>
  {/if}
{/snippet}

<!-- Prikken for uleste i fanene. Plassen står også uten uleste, så fanenavnet og streken under
     står stille når brevet leses (#2992, oppdragsgiver 15.12). -->
{#snippet ulestprikk(antall: number)}
  <span class="ulestprikk" class:synlig={antall > 0} aria-hidden="true"></span>{#if antall}<span
      class="visually-hidden">{SAKEN.skilleForSkjermleseren}{TRAADEN.antallUleste(antall)}</span
    >{/if}
{/snippet}

<!-- Merket «Utkast» i panelet, og under 861 px pennen med samme navn (#2992). -->
{#snippet utkastmerket(skjult: boolean)}
  <span class="utkast" class:skjult
    ><span class="merke-utkast">{SAKEN.utkast}</span><span class="utkastikon"
      ><Pencil size={12} aria-hidden="true" /><span class="visually-hidden">{SAKEN.utkast}</span
      ></span
    ></span
  >
{/snippet}

{#snippet sporraden()}
  <nav class="sporrad" aria-label={SAKEN.sporene}>
    {#each SPORGRUPPENE.flatMap((g) => g.spor) as s (s)}
      <button
        type="button"
        aria-current={valgt === s ? 'page' : undefined}
        onclick={() => velgSpor(s)}
        ><span class="fanehode"
          ><span class="fanenavn" data-navn={s === 'forhold' ? TRAADEN.sporet.forhold : SPORNAVN[s]}
            >{s === 'forhold' ? TRAADEN.sporet.forhold : SPORNAVN[s]}</span
          >
          {@render ulestprikk(sporlinjer[s].uleste)}</span
        >
        {#if harUtkast(s)}<span class="merke-utkast" class:skjult={valgt === s}>{SAKEN.utkast}</span
          >{/if}</button
      >
    {/each}
  </nav>
{/snippet}

<Vardenskall
  prosjekt={prosjektet}
  catenda={catendalenke}
  {saksliste}
  {sakskode}
  {bruker}
  sporrad={!nySak && u && kjernesak.saksbilde && !erEndringsordre ? sporraden : undefined}
  {kontrakt}
  visKontrakten={false}
  bred
  toArk
  kontraktsforkortelse={kjernesak.sak?.merking?.kontraktsforkortelse ??
    iSkjemaet.kontraktsforkortelse}
  panelnavn={sakskode ? SAKEN.saksoversikt(sakskode) : undefined}
  sakstittel={nySak ? null : (kjernesak.saksbilde?.tittel ?? null)}
>
  {#snippet panel()}
    {#if nySak}
      {@const tittel = iSkjemaet.tittel.trim()}
      <header class="omslag">
        {#if saksliste}<div class="navrad"><TilSakslisten href={saksliste} /></div>{/if}
        <p class="sakstittel" class:tom={!tittel}>{tittel || SAKSLISTE.utenTittel}</p>
      </header>
      <!-- Skjemaet for endringsordren viser sakene selv, og EO-saken har ingen spor (#3000). -->
      {#if !iSkjemaet.endringsordre}
        <div class="sporene tett" role="group" aria-label={SAKEN.sporene}>
          {@render sporgruppene(sporFoerSendingen)}
        </div>
      {/if}
      {@render partene()}
    {:else if u && kjernesak.saksbilde}
      <!-- «Saker» og Catenda på én rad, midt på merket i topplinja (#2994). -->
      <header class="omslag">
        {#if saksliste || catendalenke}<div class="navrad">
            {#if saksliste}<TilSakslisten href={saksliste} />{/if}
            {#if catendalenke}<span class="catenda"><Catendalenke href={catendalenke} /></span>{/if}
          </div>{/if}
        {#if sakskode}<p class="kode">{sakskode}</p>{/if}
        <h1 class="sakstittel">{kjernesak.saksbilde.tittel ?? SAKSLISTE.utenTittel}</h1>
        {#if u.ikkeVurderteBrev.length}<p class="merknad">{SAKEN.dokumentasjonIkkeSendt}</p>{/if}
      </header>

      <!-- Forholdet og kravene som bygger på det, i hver sin gruppe, rett under saken, og partene
           under sporene (oppdragsgiver 06.11, #1631, #2994). -->
      {#if !erEndringsordre}
        <nav class="sporene tett" aria-label={SAKEN.sporene} bind:this={sporene}>
          {@render sporgruppene(sporIsaken)}
        </nav>
      {/if}
      {@render partene()}
    {/if}
  {/snippet}

  {#if nySak}
    <main class="arbeid">
      <!-- Kvitteringen etter «Avbryt» står over skjemaet, som etter sendingen. -->
      {#if melding}<div class="melding" role="status">
          <Melding art="kvittering" levende={false}>{melding.tekst}</Melding>
        </div>{/if}
      {@render nySak(iPanelet)}
    </main>
  {:else if kjernesak.lasteutfall && (!u || !kjernesak.saksbilde)}
    {@const utilgjengelig = kjernesak.lasteutfall === 'utilgjengelig'}
    {@const ugyldig = kjernesak.lasteutfall === 'ugyldig'}
    <main class="arbeid">
      <!-- Saken er opprettet og brevet sendt, selv om saken ikke kan hentes (#3380). -->
      {#if visNySakKvittering && melding}<div class="melding" role="status">
          <Melding art="kvittering" levende={false}>{melding.tekst}</Melding>
        </div>{/if}
      <div class="lastefeil" role="alert">
        <h1>{utilgjengelig ? SAKEN.finnesIkke : SAKEN.lastefeil}</h1>
        <p>
          {utilgjengelig
            ? SAKEN.finnesIkkeForklaring
            : ugyldig
              ? SAKEN.lastefeilUgyldig(!!saksliste)
              : kjernesak.lasteutfall === 'nettverk'
                ? SAKEN.lastefeilNett
                : (kjernesak.teamhindring ?? SAKEN.lastefeilBeklager)}
        </p>
        <!-- Et brev som er sendt før lastingen feilet, står som sendt (review av #2202). -->
        {#if kjernesak.utdatert && kjernesak.feil}<p role="status">{kjernesak.feil}</p>{/if}
        <div class="lastehandlinger">
          {#if !utilgjengelig && !ugyldig}
            <Knapp opptatt={proever} onclick={proevIgjen}
              >{proever ? SAKEN.proever : SAKEN.proevIgjen}</Knapp
            >
          {/if}
          {#if saksliste}<Knapp variant="lenke" iFlukt href={saksliste}>{SAKEN.tilSakslisten}</Knapp
            >{/if}
        </div>
        {#if sistForsoekt && !proever && !utilgjengelig && !ugyldig}
          <p class="sist-forsoekt">{SAKEN.sistForsoekt(sistForsoekt)}</p>
        {/if}
      </div>
    </main>
  {:else if !u || !kjernesak.saksbilde}
    <p class="laster" role="status">{SAKEN.laster}</p>
  {:else}
    <main class="arbeid" bind:this={arbeidsflate}>
      <div
        class="melding"
        class:tom={!melding || !!kvittertBrev}
        role={kvittertBrev ? undefined : 'status'}
        tabindex="-1"
        bind:this={meldingen}
      >
        {#if ikkeOppdatert?.iKvitteringen}{@render ikkeOppdatertMelding(
            ikkeOppdatert
          )}{:else if melding && !kvittertBrev}<Melding
            art={melding.art === 'endret' ? 'info' : 'kvittering'}
            levende={false}>{melding.tekst}</Melding
          >{/if}
      </div>
      {#if ikkeOppdatert && !ikkeOppdatert.iKvitteringen}<div class="melding">
          {@render ikkeOppdatertMelding(ikkeOppdatert)}
        </div>{/if}
      <!-- MM-U2: en hendelse kjernen ikke forstår, gjør saken ikke forstått (#2079). -->
      {#if !u.forstaatt}<div class="melding">
          <Melding art="info" levende={false}>{SAKEN.ikkeForstaatt}</Melding>
        </div>{/if}
      {#if !kjernesak.kontraktAktiv}<div class="melding">
          <Melding art="info" levende={false}>{SAKEN.kontraktInaktiv}</Melding>
        </div>{/if}
      {#if arbeid.art === 'kontroll' || (aktivtSkjema && arbeid.art !== 'korrespondanse')}
        {@const kontroll = arbeid.art === 'kontroll' ? arbeid : null}
        {@const neste = kontroll?.tilbake ?? { art: 'les' }}
        {@const maal = kontroll ? kontroll.tilbakeTil : SAKSDELEN[valgt]}
        <p class="tilbake">
          <Tilbakelenke
            href={page.url?.href ?? '#'}
            onclick={(e) => {
              e.preventDefault();
              kjernesak.fjernFeil();
              tilbakeTil(neste);
            }}>{BREVKONTROLL.tilbake(maal)}</Tilbakelenke
          >
        </p>
      {/if}
      {#if kvittertBrev && melding}
        <Brevkvittering
          brev={kvittertBrev}
          levering={levering.get(kvittertBrev.id)}
          journal={kjernesak.journal}
          tekst={melding.tekst}
          ontilbake={lukkKvittering}
        />
      {:else if erEndringsordre}
        <!-- EO-saken har ingen spor: sakene den omfatter til venstre og brevet til høyre, som
             på siden for et spor (#3000). -->
        <Arbeidsflate leser sporlesing>
          {#snippet hoved()}
            {@render knytninger(
              knyttet,
              ENDRINGSORDREN.sakene,
              knyttedeIder.length ? null : ENDRINGSORDREN.ingenSaker,
              null
            )}
          {/snippet}
          {#snippet hoeyre()}
            {#if brev[0]}
              <Brevpanel
                brev={brev[0]}
                journal={kjernesak.journal}
                lesbare={brev}
                hentPdf={kjernesak.hentPdf}
              />
            {/if}
          {/snippet}
        </Arbeidsflate>
      {:else if arbeid.art === 'kontroll'}
        {@const k = arbeid}
        {@const s = valgt}
        <Brevkontroll
          {...k}
          {kjernesak}
          lesBrevet={sendtBrev}
          visTilbake={false}
          ontilbake={() => tilbakeTil(k.tilbake)}
          onsendt={() => sendt(k, s)}
          onavvist={() => byggPaaNytt(k)}
        />
      {:else if aktivtSkjema}
        <!-- Partens eget utkast og det som legges til, har samme skjema, men ikke samme tilstand. -->
        {#key erLagtTil(arbeid)}{@render aktivtSkjema(u)}{/key}
      {:else}
        <!-- Resultat 4 i #3000 og U-10 i BF-06: sidene i KOE-saken viser endringsordren som
             omfatter saken, også sidene for vederlaget og fristen. -->
        {#if knyttet.length}
          {@render knytninger(
            knyttet,
            ENDRINGSORDREN.knyttetTil,
            null,
            ENDRINGSORDREN.omfatterDenne
          )}
        {/if}
        {#key valgt}
          <Sporlesing
            {kjernesak}
            {u}
            spor={valgt}
            nySak={valgt === 'forhold' && kjernesak.handlinger.includes('krav:forhold')
              ? nySakLenke
              : undefined}
            onspor={aapneSporet}
            {sakslenke}
            onkorriger={(gjelder) => {
              melding = null;
              aapneUtkast({ art: 'korrigering', gjelder });
            }}
            onkunnskapsdato={(gjelder) => {
              melding = null;
              aapneUtkast({ art: 'kunnskapsdato', gjelder });
            }}
            onrett={(gjelder) => {
              melding = null;
              aapneUtkast({ art: 'retting', gjelder });
            }}
            skjemaene={skjemanoeklene}
            utkast={harUtkast(valgt) ? utkastkortene : undefined}
            onvelg={(n) => {
              melding = null;
              aapne(n);
            }}
            onpaanytt={(b) => {
              melding = null;
              leggTilPaaNytt(u, b);
            }}
            onakseptbrev={(k) => {
              const svaret = brev.find((b) => b.id === saken!.spor[valgt].gjeldendeSvar?.dokument);
              melding = null;
              tilArbeid({
                art: 'kontroll',
                versjon: kjernesak.versjon,
                ...k,
                sendTekst: BREVKONTROLL.sendAksepten,
                tilbakeTil: 'saken',
                svarerPaa: svaret ?? null,
                tilbake: { art: 'les' },
                utkastet: null,
              });
            }}
            ontrekkbrev={(k) => {
              // Trekket viser til det gjeldende kravet i sporet det trekker (KA-U22).
              const kravet = brev.find((b) => b.id === saken!.spor[valgt].gjeldendeKrav?.dokument);
              melding = null;
              tilArbeid({
                art: 'kontroll',
                versjon: kjernesak.versjon,
                ...k,
                sendTekst: BREVKONTROLL.sendAksepten,
                tilbakeTil: 'saken',
                svarerPaa: kravet ?? null,
                henvisning: BREVKONTROLL.viserTil,
                tilbake: { art: 'les' },
                utkastet: null,
              });
            }}
            onforesporselbrev={(k) => {
              // Forespørselen svarer ikke på et brev (U-2 i BF-47).
              melding = null;
              tilArbeid({
                art: 'kontroll',
                versjon: kjernesak.versjon,
                ...k,
                sendTekst: BREVKONTROLL.sendSvaret,
                tilbakeTil: 'saken',
                svarerPaa: null,
                tilbake: { art: 'les' },
                utkastet: null,
              });
            }}
          />
        {/key}
      {/if}
    </main>
  {/if}
</Vardenskall>

<style>
  h1 {
    font-size: 24px;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: var(--sperring-24);
    text-wrap: balance;
  }
  /* Saksomslaget: saken, sporene og partene, med teksten på samme akse og et inntrukket skille
     under saken og før partene (system.md, «Skallet», #2994). */
  .omslag {
    margin: 0 var(--spacing-5);
    padding-bottom: var(--spacing-4);
    border-bottom: var(--rule-subtle);
  }
  .omslag:not(:has(.navrad)) {
    padding-top: var(--spacing-4);
  }
  /* Raden er like høy som topplinja, så «Saker» står midt på merket (#2994). */
  .navrad {
    display: flex;
    align-items: center;
    gap: var(--spacing-4);
    min-height: 60px;
  }
  .navrad .catenda {
    display: flex;
    margin-left: auto;
  }
  .kode + .sakstittel {
    margin-top: var(--spacing-1);
  }
  .sakstittel {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.35;
    letter-spacing: -0.01em;
    text-wrap: pretty;
  }
  .sakstittel.tom,
  .valg[aria-current='page'] .navn.ikkevalgt {
    color: var(--ink-3);
    font-weight: 500;
  }
  .sporene .valg.utenhandling {
    cursor: default;
  }
  .sporene .valg.utenhandling.tomt:hover {
    background: none;
  }
  .kode {
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;
  }
  .merknad {
    margin-top: var(--spacing-3);
    color: var(--ink-3);
    font-size: 12px;
  }
  /* Partene står nederst, over avsenderen, og ledig høyde står mellom sporene og partene. På en
     lav skjerm følger de sporene, og panelet ruller (#2994). */
  .knyttet {
    margin-bottom: var(--spacing-5);
  }
  .knyttet-overskrift {
    margin: 0 0 var(--spacing-2);
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
  }
  .knyttet-overskrift:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .knyttet ul {
    display: grid;
    gap: var(--spacing-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .knyttet a {
    display: grid;
    gap: 2px;
    margin: 0 calc(-1 * var(--spacing-2));
    padding: var(--spacing-2);
    border-radius: var(--r-felt);
    color: inherit;
    text-decoration: none;
  }
  .knyttet a:hover {
    background: var(--canvas);
  }
  .knyttet a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .knyttet-tittel {
    color: var(--ink);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.35;
  }
  .knyttet a:hover .knyttet-tittel {
    text-decoration: underline;
  }
  .knyttet-relasjon,
  .knyttet-tom {
    margin: 0;
    color: var(--ink-3);
    font-size: 12px;
    line-height: 1.3;
  }
  .parter {
    margin: auto var(--spacing-5) 0;
    padding: var(--spacing-4) 0;
    border-top: var(--rule-subtle);
  }
  .parter dl {
    display: grid;
    gap: var(--spacing-3);
  }
  .parter div {
    position: relative;
    min-width: 0;
    padding-right: 32px;
  }
  .parter dt {
    color: var(--ink-3);
    font-size: 12px;
    line-height: 1.3;
  }
  .partnavn {
    display: block;
    overflow: hidden;
    color: var(--ink);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .ring {
    position: absolute;
    top: 50%;
    right: 0;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border: 1px solid var(--ink-3);
    border-radius: 9999px;
    background: var(--surface);
    color: var(--ink-2);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1;
    transform: translateY(-50%);
  }
  .ring.fylt {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--surface);
  }
  /* Gruppene skilles med luft, ikke linjer (#2994). */
  .sporene {
    display: flex;
    flex-direction: column;
    padding: var(--spacing-4) 0 var(--spacing-6);
  }
  .gruppe + .gruppe {
    margin-top: var(--spacing-5);
  }
  /* 8 px fra overskriften til første rad, så flaten til valgt spor ikke når overskriften. */
  .sporene .etikett {
    margin: 0;
    padding: 0 var(--spacing-5) var(--spacing-2);
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
  }
  .navn {
    font-size: 14px;
    line-height: 1.35;
    text-wrap: pretty;
  }
  .st,
  .st2,
  .uleste {
    margin-top: var(--spacing-1);
    font-size: 12px;
    line-height: 1.4;
    font-variant-numeric: tabular-nums;
  }
  .prikk {
    margin-inline: var(--spacing-1);
    color: var(--ink-4);
  }
  .brevet,
  .st2 {
    color: var(--ink-3);
    font-weight: 400;
  }
  /* «● 1 ulest», med prikken fra fanene. Prikken er tom for skjermleseren (#2994). */
  .uleste {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--ink);
    font-weight: 600;
    line-height: 1.3;
  }
  .uleste::before {
    content: '';
    flex: none;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--brand);
  }
  .valg .utkast {
    margin-top: var(--spacing-1);
  }
  /* Panelet til venstre viser merket bare når et annet spor er valgt («Utkastet»). */
  .valg .utkast.skjult,
  .ulestprikk,
  .utkastikon {
    display: none;
  }
  /* I fanene står merket som usynlig i den valgte fanen, så bredden ikke endres (#2992). */
  .sporrad .merke-utkast.skjult {
    visibility: hidden;
  }
  /* Prikken for uleste i de vannrette fanene: 6 px i --brand, med plassen holdt av (#2992). */
  .sporrad .ulestprikk {
    display: block;
    flex: none;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--brand);
    visibility: hidden;
  }
  .ulestprikk.synlig {
    visibility: visible;
  }
  /* Blekket etter tilstanden, uten farge (system.md, «Skallet»). */
  .aapent .navn {
    color: var(--ink);
    font-weight: 600;
  }
  /* Statuslinja er sekundær, også i det valgte sporet (#2994). */
  .aapent .betegnelse {
    color: var(--ink-2);
    font-weight: 500;
  }
  .avklart .navn {
    color: var(--ink-2);
    font-weight: 500;
  }
  .avklart .betegnelse {
    color: var(--ink-3);
    font-weight: 500;
  }
  .tomt .navn {
    color: var(--ink-3);
    font-weight: 500;
  }
  .tomt .betegnelse {
    color: var(--ink-4);
    font-weight: 400;
  }
  .valg[aria-current='page'] .navn {
    color: var(--ink);
    font-weight: 600;
  }
  .valg[aria-current='page'] .betegnelse {
    color: var(--ink-2);
    font-weight: 500;
  }
  .sporrad button:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .sporrad {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-1) var(--spacing-6);
  }
  /* Streken under fanen står under navnet og prikken, ikke under plassen til merket (#2992). */
  .sporrad button {
    display: inline-flex;
    align-items: stretch;
    gap: 0 var(--spacing-2);
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: var(--ink-2);
    cursor: pointer;
  }
  .fanehode {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 10px 0;
    border-bottom: 3px solid transparent;
  }
  .sporrad .merke-utkast {
    align-self: center;
  }
  .sporrad button:hover {
    color: var(--ink);
  }
  .sporrad button:hover .fanehode {
    border-bottom-color: var(--rule-strong-color);
  }
  .sporrad button[aria-current='page'] {
    color: var(--brand);
    font-weight: 600;
  }
  .sporrad button[aria-current='page'] .fanehode {
    border-bottom-color: var(--brand);
  }
  /* Navnet setter av bredden til den fete skriften, så fanene står stille når valget flyttes. */
  .fanenavn {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
  }
  .fanenavn::after {
    content: attr(data-navn);
    height: 0;
    overflow: hidden;
    visibility: hidden;
    font-weight: 600;
  }
  .merke-utkast {
    padding: 0 var(--spacing-2);
    border-radius: var(--r-merke);
    font-size: 12px;
    font-weight: 500;
    border: 1px dashed var(--draft-border);
    background: var(--draft-bg);
    color: var(--draft);
  }
  .utkastkort {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-3);
    padding: var(--spacing-4) var(--spacing-5);
    border: 1px dashed var(--draft);
    border-radius: var(--r-kort);
    background: var(--draft-bg);
    color: var(--draft);
  }
  .utkastkort h2 {
    color: var(--ink);
    font-size: 16px;
    font-weight: 600;
    text-wrap: balance;
  }
  @media (min-width: 1181px) {
    .utkastkort {
      flex-wrap: nowrap;
    }
    .utkastkort > :global(button) {
      flex: none;
    }
  }
  .tilbake {
    margin-bottom: var(--spacing-3);
  }
  .arbeid {
    min-width: 0;
    padding: 28px var(--kant) 64px;
  }
  @media (max-width: 1180px) {
    .arbeid:has(:global(.sporlesing)) {
      padding-block: var(--spacing-5) 48px;
      background: var(--surface);
    }
  }
  /* Skillet følger midten av de to like arkene i Arbeidsflate. */
  @media (min-width: 1181px) {
    .arbeid:has(:global(.tospaltet)) {
      background: linear-gradient(to right, var(--surface) 50%, var(--canvas) 50%);
    }
  }
  .laster {
    padding: var(--spacing-6) var(--kant) var(--spacing-12);
    color: var(--ink-2);
  }
  .lastefeil {
    max-width: var(--midtpanel, var(--varden-ark));
    padding: var(--spacing-6) var(--spacing-8);
    border: var(--rule);
    border-radius: var(--r-kort);
    background: var(--surface);
  }
  .lastefeil h1 {
    font-size: 20px;
    font-weight: 700;
  }
  .lastefeil p {
    max-width: 56ch;
    margin-top: var(--spacing-2);
    color: var(--ink-2);
  }
  .lastehandlinger {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-4);
    margin-top: var(--spacing-4);
  }
  .lastefeil .sist-forsoekt {
    max-width: none;
    margin-top: var(--spacing-4);
    padding-top: var(--spacing-3);
    border-top: var(--rule);
    color: var(--ink-3);
    font-size: 12px;
  }
  .melding strong {
    font-weight: 600;
  }
  .melding strong ~ p {
    margin-top: var(--spacing-1);
  }
  .melding.tom {
    display: none;
  }
  .uten-paaberopelse:focus {
    outline: none;
  }
  .uten-paaberopelse {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-3);
  }
  /* Bredden på midtpanelet følger kolonnene i Arbeidsflate og Brevkontroll (system.md,
     «Meldinger over arbeidet», #3313). */
  .melding,
  .uten-paaberopelse,
  .arbeid > .knyttet {
    max-width: var(--midtpanel, 100%);
  }
  .melding {
    margin-bottom: var(--spacing-4);
  }
  /* Uten Arbeidsflate står meldingen rett på bakgrunnen, som i brevkontrollen. */
  .arbeid:not(:has(:global(.sporlesing), :global(.skjemaflate)))
    > :is(.melding, .uten-paaberopelse) {
    --meldingsflate: var(--surface);
  }
  .arbeid:has(:global(.kvittering)) {
    --midtpanel: var(--varden-ark);
  }
  @media (min-width: 1181px) {
    .arbeid {
      --midtpanel: min(var(--varden-ark), 100% - var(--varden-panelbredde) - var(--varden-sporrom));
    }
    .arbeid:has(:global(.tospaltet.leser:not(.sporlesing))) {
      --midtpanel: calc((100% - var(--spacing-12)) / 2);
    }
    .arbeid:has(:global(.sporlesing)) {
      --midtpanel: calc((100% - var(--varden-sporrom)) / 2);
    }
  }
  .melding:focus {
    outline: none;
  }
  /* På smal skjerm står sporene som faner over arbeidet (panel B i prototypen). */
  .kortnavn {
    display: none;
  }
  /* Der panelet står over arbeidet, er sporene tre like faner uten rulling, og bare navnet, de
     uleste og merket «Utkast» står, som i topplinja der panelet er felt inn. Partene og
     betegnelsen står i saken og i sporet. */
  @media (max-width: 860px) {
    /* «Saker» og saksnummeret på én linje, med tittelen under (#2992). */
    /* Catenda står til høyre på raden med «Saker» og nummeret, over tittelen (#2994). */
    .omslag,
    .omslag:not(:has(.navrad)) {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: var(--spacing-6);
      margin: 0;
      padding: var(--spacing-1) var(--spacing-4) var(--spacing-3);
      border-bottom: 0;
    }
    .navrad {
      display: contents;
    }
    .navrad .catenda {
      order: 1;
    }
    .omslag .sakstittel,
    .omslag .merknad {
      order: 2;
      flex-basis: 100%;
    }
    .kode + .sakstittel {
      margin-top: 0;
    }
    /* På raden med «Saker» har nummeret samme størrelse som i raden for saken (#2992). */
    .kode {
      font-size: 14px;
      font-weight: 500;
    }
    .parter,
    .merknad,
    .st,
    .st2 {
      display: none;
    }
    .sporene {
      display: grid;
      grid-template-columns: 1fr 2fr;
      padding: 0;
    }
    .sporene .gruppe {
      margin: 0;
    }
    /* Fanene har navnet, prikken for uleste og pennen for utkast på én linje, så høyden er den
       samme i alle tilstander. Antallet uleste står for skjermleseren (#2992). */
    .sporene .valg {
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 6px;
    }
    .sporene .uleste {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: 0;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .sporene .ulestprikk {
      display: block;
      flex: none;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--brand);
      visibility: hidden;
    }
    .sporene .ulestprikk.synlig {
      visibility: visible;
    }
    .sporene .utkast {
      display: inline-flex;
      margin: 0 0 0 -2px;
    }
    .sporene .utkast.skjult {
      display: inline-flex;
      visibility: hidden;
    }
    .sporene .utkast .merke-utkast {
      display: none;
    }
    .sporene .utkastikon {
      display: inline-flex;
      color: var(--draft);
    }
    .gruppe + .gruppe {
      border-left: var(--rule-subtle);
    }
    /* Den første fanen heter «Forholdet» i alle bredder med vannrette faner, som i raden der
       panelet er felt inn. Det konkrete forholdet står i panelet som står (#2994). */
    .forholdet .navn {
      display: none;
    }
    .forholdet .kortnavn {
      display: block;
    }
    .kortnavn {
      font-size: 14px;
      line-height: 1.35;
    }
    .aapent .kortnavn {
      color: var(--ink);
      font-weight: 600;
    }
    .avklart .kortnavn {
      color: var(--ink-2);
      font-weight: 500;
    }
    .tomt .kortnavn {
      color: var(--ink-3);
      font-weight: 500;
    }
    .valg[aria-current='page'] .kortnavn {
      color: var(--ink);
      font-weight: 600;
    }
  }
  /* Navnet, prikken og pennen står på én linje, så prikken og pennen aldri står alene under
     navnet. Pennen kan gå inn i polstringen til høyre. Under 375 px får fanen bryte (#2994). */
  @media (min-width: 375px) and (max-width: 860px) {
    .sporene .valg {
      flex-wrap: nowrap;
    }
    .sporene :is(.navn, .kortnavn) {
      flex-shrink: 0;
    }
  }
  @media (max-width: 560px) {
    .navn {
      display: none;
    }
    .kortnavn {
      display: block;
    }
    .arbeid,
    .laster {
      padding: var(--spacing-4);
    }
  }

  .arbeid:has(:global(.skjemaflate)) {
    background: var(--surface);
  }
  @media (min-width: 1181px) {
    .arbeid:has(:global(.skjemaflate:not(.leser))) {
      background: linear-gradient(
        to left,
        var(--canvas) calc(var(--kant) + var(--varden-panelbredde) + var(--varden-sporrom) / 2),
        var(--surface) 0
      );
    }
  }
  @media (max-width: 640px) {
    .arbeid:has(:global(.skjemaflate)) {
      padding: var(--spacing-4);
    }
  }
</style>
