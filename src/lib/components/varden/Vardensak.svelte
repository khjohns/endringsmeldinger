<!--
  Varden: eksperimentell saksvisning (#1331, konseptet i docs/design/konsept-varden/). Panelet
  til venstre har logoen, saken og sporene, som i dagens visning (oppdragsgiver 29.10, #1391).
  Arbeidet i sporet står under topplinja, med tidslinja og panelene i høyre kolonne (valget 27.10). Saken er den samme `lagKjernesak` gir dagens
  visning: brevteksten, handlingene og avvisningene kommer fra kjernen.
-->
<script lang="ts">
  import {
    avsluttetAvTe,
    sakenErAapen,
    erTrukket,
    IKKE_SENDT,
    type Kjernesakkontekst,
    type Sendeavvisning,
    slikDenVises,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import {
    ENDRINGSORDRE,
    erKravspor,
    type Krav,
    type Part,
    type Spor,
    type Svar,
    type Vederlagsvarselhjemmel,
  } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { page } from '$app/state';
  import { arbeidshistorikk } from './arbeidshistorikk.svelte';
  import { tick, untrack, type Snippet } from 'svelte';
  import { fokuser, fokusErTapt } from './mangler';
  import { brevTilKontrollen } from './sendeflyt.svelte';
  import {
    KRAVTITTEL,
    SVARTITTEL,
    SVARTITTEL_PAA_VARSELET,
    UTSAGNSTITTEL,
    henvisningstittel,
    korrigeringstittel,
  } from '#kjerne/frosset/brevtittel.ts';
  import {
    hjemmelenForVarselet,
    skjemahandling,
    kravposteneMedVarselet,
    varseletSvaretPaa,
    varsleneIBrevet,
  } from '#lib/kjernesak/vederlagskrav.ts';
  import { sakensKode } from '#kjerne/format/brevet.ts';
  import Brevkvittering from './Brevkvittering.svelte';
  import Brevkontroll, {
    kontrollbrev,
    type Brevrelasjon,
    type TilBrevkontrollen,
  } from './Brevkontroll.svelte';
  import type { Sakskortet } from '#lib/kjernesak/endringsordre.ts';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brevpanel from './Brevpanel.svelte';
  import Knapp from './Knapp.svelte';
  import Melding from './Melding.svelte';
  import Sporlesing from './Sporlesing.svelte';
  import Usendtutkast from './Usendtutkast.svelte';
  import Vardenskall from './Vardenskall.svelte';
  // Etter skallet, som har stilen for valgene i panelet med samme spesifisitet.
  import Saksomslag, { type NySakIPanelet } from './Saksomslag.svelte';
  import { SPORGRUPPENE, sporlinjene } from './sporlinjer';
  import Tilbakelenke from './Tilbakelenke.svelte';
  import Vederlagssvar from './Vederlagssvar.svelte';
  import Varselsvar from './Varselsvar.svelte';
  import Varselbrevsvar from './Varselbrevsvar.svelte';
  import Fristsvar from './Fristsvar.svelte';
  import { varsleneSomVelgesPaaNytt } from './innsigelser';
  import { tomtFristsvar, valgFraFristsvaret } from './fristsvar';
  import { parteneI } from './avsendere';
  import Forholdssvar from './Forholdssvar.svelte';
  import { tomtForholdssvar, valgFraForholdssvaret } from './forholdssvar';
  import Vederlagskrav from './Vederlagskrav.svelte';
  import { nyVarselrad } from './varselrader';
  import Vederlagsvarsel from './Vederlagsvarsel.svelte';
  import {
    fraHandlingsnoekkel,
    hjemlerForRaden,
    startvarsling,
    tilbudteHjemler,
    type Varslingsvalg,
  } from './vederlagsvarsel';
  import Fristkrav from './Fristkrav.svelte';
  import {
    kravetEtterVarselet,
    startvalg as fristkravstart,
    type Fristkravvalg,
  } from './fristkrav';
  import { leggTilISaken, tomtLagtTil, utfyltFra, type Lagttilvalg } from './korrespondansen';
  import { erTomtPaaberopelsesskjema, tomtPaaberopelsesskjema } from './nysak';
  import NySak from './NySak.svelte';
  import Korrespondanseskjema from './Korrespondanseskjema.svelte';
  import { fraOpprettelsen, medEndringsordren, type Knytning } from './knyttedesaker';
  import Foresporselsskjema from './Foresporselsskjema.svelte';
  import Innlegg from './Innlegg.svelte';
  /** Handlingene i fristen som åpner skjemaet for kravet (BF-20). */
  // Handlingstypene i fristen som holder kravskjemaet åpent, med varselet alene eller kravet valgt.
  const FRISTSKJEMAET: Record<Fristkravvalg['hva'], ReadonlySet<string>> = {
    varsel: new Set(['sende_varsel']),
    krav: new Set(['krav', 'svare_paa_foresporsel']),
  };
  import { type Kravvalg } from './vederlagskrav';
  import { oppdatertFristkrav, oppdatertVederlagskrav } from './oppdatertkrav';
  import Korrigering from './Korrigering.svelte';
  import Varselbytte from './Varselbytte.svelte';
  import Kravvarselbytte from './Kravvarselbytte.svelte';
  import Varselhenvisning from './Varselhenvisning.svelte';
  import Varselretting from './Varselretting.svelte';
  import Kunnskapsdato from './Kunnskapsdato.svelte';
  import Paaberopelsesversjon from './Paaberopelsesversjon.svelte';
  import {
    type Foresporselsvalg,
    tomtSvar,
    tomtVarselsvar,
    valgFraSvaret,
    type Innleggsvalg,
    type Byttevalg,
    type Henvisningsbrevvalg,
    type Korrigeringsvalg,
    type Varselbrevvalg,
    type Versjonsvalg,
  } from './kommandoer';
  import { tekstene } from './usendt';
  import type { Utkastlager } from './lagredeutkast';
  import { foelgFristkravet, foelgVederlagskravet } from './oppdatertsvar';
  import {
    eldreUtkast,
    skalLagres,
    utenOpplasting,
    valgeneI,
    type Art,
    type Skjemaart,
    type Utkast,
    type UtkastAv,
    type Sending,
    type Utkastvalg,
    sendtKrav,
  } from './utkastene';
  import { varselbrevtittel, varseletIBrevet } from './varselbrevet';
  import { utkastvedlegg } from './utkastvedlegg';
  import { kontraktFraProsjektet, type Kontrakt } from './kontrakt';
  import {
    brevMedUtsagn,
    brevene,
    brevet,
    brevinnholdene,
    brevITraaden,
    type Brevet,
    datoopplysningene,
    type Brevref,
    leveringene,
  } from './lesing';
  import {
    BREVKONTROLL,
    ENDRINGSORDREN,
    GODKJENNINGEN,
    VEDERLAGSVARSEL,
    LEGG_TIL,
    KORRIGERING,
    KUNNSKAPSDATO,
    KRAVSKJEMA,
    MOTTATT,
    NYVERSJON,
    NYSAK,
    FORHOLDET,
    INNLEGGET,
    REGISTRERT,
    SAKEN,
    SAKSLISTE,
    SPORNAVN,
    TRAADEN,
    USENDT,
    VARSELBYTTE,
    VARSELBYTTE_I_KRAVET,
    VARSELHENVISNING,
    VARSELRETTING,
    VARSELSVARET,
    brevref,
    brevrefStor,
    omtalenAvKorrespondansen,
  } from './tekster';
  import { SAKSDELEN } from './tekster/felles';
  import { oppramset } from './tekster/format';
  import { brevAvFeltene, harTekst } from '#lib/kjernesak/brevtekst.ts';
  import type { ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
  import Godkjenningshistorikk from '#lib/components/godkjenning/Godkjenningshistorikk.svelte';
  import { svaretISaken } from '#lib/components/godkjenning/svaretnaa.ts';
  import Godkjenningskort from '#lib/components/godkjenning/Godkjenningskort.svelte';
  import {
    forrigePakke,
    kortpakkene,
    sporet,
    sporeneSomVenter,
  } from '#lib/components/godkjenning/pakkene.ts';
  import type {
    Saksgodkjenning,
    Sakspakke,
  } from '#lib/components/godkjenning/saksgodkjenning.svelte.ts';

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
    oppslag,
    utkastlager,
    godkjenning = null,
  }: {
    kjernesak: Kjernesakkontekst;
    /** Godkjenningen av byggherrens svar (GFK-U34). Uten den, som i demoruta, sendes svaret direkte. */
    godkjenning?: Saksgodkjenning | null;
    /** Lageret for utkastene i nettleseren (#3465). Uten det står de bare i den åpne siden. */
    utkastlager?: (part: Part) => Utkastlager<Utkast> | null;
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
    /** Utkastet brevet er laget av, eller `null` når det ikke har noe skjema. */
    utkast: string | null;
    /** Brevet legges fram for en godkjenner i stedet for å sendes (GFK-U34). */
    tilGodkjenning?: boolean;
    /** Sakens versjon da brevkontrollen ble åpnet. */
    versjon: number | null;
    /** Vedleggene kommandoen viser til, som kjernen trenger for brevet (VS-U53). */
    vedlegg?: ReadonlyMap<string, { vedlegg_id: string; filnavn: string; innhold_sha256: string }>;
  };
  type Arbeid = { art: 'les' } | { art: 'utkast'; id: string } | ({ art: 'kontroll' } & Kontroll);
  type Visning = { spor: Spor; arbeid: Arbeid };

  // Saken slik den blir etter sendingen, uten saksnummer før den finnes (U-13 i BF-05, KT-U12).
  let iSkjemaet = $state<NySakIPanelet>({ tittel: '', forhold: null, kontraktsforkortelse: null });
  const iPanelet = (skjemaet: NySakIPanelet) => (iSkjemaet = skjemaet);

  // Etter opprettelsen står saken i forholdet, med påberopelsen (BF-05 steg 6).
  let valgt = $state<Spor>(untrack(() => spor ?? (kvittering ? 'forhold' : 'vederlag')));
  let arbeid = $state<Arbeid>({ art: 'les' });
  let arbeidsflate = $state<HTMLElement | null>(null);
  const historikk = arbeidshistorikk<Visning>(
    ({ spor, arbeid: neste }) => {
      valgt = spor;
      arbeid = neste;
      melding = null;
      lukkKvittering();
      if (arbeid.art === 'utkast') void fokuserOverskriften();
    },
    () => sendes()
  );
  const LES = { art: 'les' } as const;
  const utkastet = (id: string | null) => utkastene.find((x) => x.id === id);
  const tilUtkastet = (id: string | null): Arbeid =>
    utkastet(id) ? { art: 'utkast', id: id! } : LES;
  /** Historikken viser til utkastet, og har aldri brevet (#3352). */
  const iHistorikken = (a: Arbeid) => (a.art === 'kontroll' ? tilUtkastet(a.utkast) : a);

  /** Brevkontrollen sender, til den har behandlet svaret. */
  let brevetSendes = $state(false);
  /** Et brev sendes, eller korrespondanse legges til. Parten blir der til serveren har svart (8 A i #3670). */
  const sendes = () => brevetSendes || kjernesak.sender;
  $effect.pre(() => {
    const { sender } = kjernesak;
    untrack(() => {
      const { forsoeket } = kjernesak;
      if (!forsoeket) return;
      const { kommandoId } = forsoeket;
      if (sender) {
        // Brevet kan bli lagret uten at svaret kommer fram, også når siden lastes på nytt imens.
        const x = arbeid.art === 'kontroll' && utkastet(arbeid.utkast);
        if (x && !x.sendes?.some((s) => s.forsoek.kommandoId === kommandoId))
          x.sendes = [...(x.sendes ?? []), { forsoek: forsoeket, valg: valgeneI(x) }];
        return;
      }
      if (!kjernesak.feil) return;
      if (!kjernesak.usikkertUtfall) for (const x of utkastene) utenSending(x, [kommandoId]);
      // Skjemaet for korrespondansen vises ikke lenger når et utkast er endret i en annen fane.
      if (foreldet && aapent) {
        melding = { tekst: kjernesak.feil, art: 'feil' };
        void tick().then(() => {
          if (fokusErTapt()) meldingen?.focus();
        });
      }
    });
  });
  /**
   * Et utkast i saken er endret, sendt eller forkastet i en annen fane. Ingen av utkastene kan endres,
   * sendes eller forkastes her før siden er lastet på nytt.
   */
  let foreldet = $state(false);
  /** Utkastene der serveren spørres om brevet er lagret. */
  let undersoekes = $state<string[]>([]);
  /** Utkastene der serveren ikke har svart. Brevet vises i stedet for skjemaet til den har det. */
  let utenSvar = $state<string[]>([]);
  /** Utkastet sendes, legges til eller blir undersøkt nå. */
  const erUnderveis = (x: Utkast) => sendes() || undersoekes.includes(x.id);
  /** Utkastet kan ikke endres før det er sendt eller lagt til (svaret 24.12 i #3344). */
  const erLaast = (x: Utkast) => foreldet || erUnderveis(x) || uavklarte(x).length > 0;

  async function fokuserOverskriften() {
    await tick();
    arbeidsflate?.querySelector<HTMLElement>('form[aria-labelledby] h2[tabindex="-1"]')?.focus();
  }

  function tilArbeid(neste: Arbeid, s = valgt, erstatt = false) {
    if (sendes()) return;
    const forrige = { spor: valgt, arbeid: iHistorikken(arbeid) };
    lukkKvittering();
    valgt = s;
    arbeid = neste;
    historikk.lagre(forrige, { spor: s, arbeid: iHistorikken(neste) }, erstatt);
    if (arbeid.art === 'utkast') void fokuserOverskriften();
  }

  function tilKontroll(k: Omit<Kontroll, 'versjon'>, spor = valgt) {
    melding = null;
    const x = utkastet(k.utkast);
    if (x && uavklarte(x).length) return oppdater(x);
    const tilGodkjenning = !!godkjenning && kjernesak.maaGodkjennes(k.kommando, k.vedlegg);
    tilArbeid({ art: 'kontroll', versjon: kjernesak.versjon, tilGodkjenning, ...k }, spor);
  }

  /** Til utkastet `id`, eller til siden for sporet når det ikke finnes. */
  function tilbakeTil(id: string | null) {
    const neste = tilUtkastet(id);
    const idI = (a: Arbeid) => (a.art === 'utkast' ? utkastet(a.id)?.id : undefined);
    const samme = (v: Visning) => v.spor === valgt && idI(v.arbeid) === idI(neste);
    if (!historikk.tilbake(samme)) tilArbeid(neste, valgt, true);
  }

  /** Fra kravskjemaet til siden for sporet, der varselet sendes, og utkastet står (svar 1 A i #2697). */
  function tilSporet() {
    kjernesak.fjernFeil();
    tilbakeTil(null);
  }

  /**
   * Valgene et nytt utkast starter med, per skjema. Utkastet står når parten går til
   * brevkontrollen og tilbake, og når parten velger et annet spor (BF-01 S-8).
   */
  const tommeUtkast = {
    forholdssvar: tomtForholdssvar,
    vederlagssvar: tomtSvar,
    fristsvar: tomtFristsvar,
    vederlagskrav: (): Kravvalg | null => null,
    vederlagsvarsel: (): Varslingsvalg => ({ rader: [], nye: 0 }),
    fristkrav: (): Fristkravvalg | null => null,
    korrigering: (): Korrigeringsvalg => ({ dato: '', forklaring: '' }),
    kunnskapsdato: (): Korrigeringsvalg => ({ dato: '', forklaring: '' }),
    varselbytte: (): Byttevalg => ({ varsler: [], forklaring: '' }),
    varselretting: (): Korrigeringsvalg => ({ dato: '', forklaring: '' }),
    varselhenvisning: (): Henvisningsbrevvalg => ({ varsler: [], forklaring: '' }),
    nyversjon: (): Versjonsvalg => ({
      tekst: '',
      vedlegg: [],
      opplasting: { venter: [], feil: [] },
    }),
    paaberopelse: () => tomtPaaberopelsesskjema(),
    varselsvar: tomtVarselsvar,
    varselbrevsvar: (): Varselbrevvalg => ({}),
    innlegg: (): Innleggsvalg => nyttInnlegg(),
    foresporsel: (): Foresporselsvalg => ({ hvaGjelder: '', begrunnelse: '' }),
    korrespondanse: (): Lagttilvalg => tomtLagtTil(valgt),
  } satisfies { [A in Skjemaart]: () => Utkastvalg[A] };
  const svaretI = {
    forhold: 'forholdssvar',
    vederlag: 'vederlagssvar',
    frist: 'fristsvar',
  } as const satisfies Record<Spor, Art>;
  type Svaret = Extract<Utkast, { art: (typeof svaretI)[Spor] }>;
  const erSvar = (x: Utkast): x is Svaret => x.art === svaretI[x.spor];
  /** `gjelder` for et nytt dokument. Ellers er det ID-en til dokumentet som legges til på nytt (U-12). */
  const NY = 'ny';
  const kanRegistrere = $derived(kjernesak.handlinger.includes('registrere_brev'));
  /** Det utkastet er, i forklaringen på at det ikke kan sendes. Ellers er det et brev. */
  const DET: Partial<Record<Art, keyof typeof USENDT.det>> = {
    forholdssvar: 'svar',
    vederlagssvar: 'svar',
    fristsvar: 'svar',
    varselsvar: 'svar',
    varselbrevsvar: 'svar',
    vederlagskrav: 'krav',
    fristkrav: 'krav',
    vederlagsvarsel: 'varsel',
    korrespondanse: 'korrespondanse',
  };
  // Ett i saken, på siden det sist ble åpnet fra.
  const I_SAKEN: readonly Art[] = [
    'innlegg',
    'korrigering',
    'kunnskapsdato',
    'varselbytte',
    'varselretting',
  ];

  /** Det sist åpnede først. */
  let utkastene = $state<Utkast[]>([]);
  const finn = <A extends Art>(art: A, gjelder = '', s = valgt) =>
    utkastene.find(
      (x) => x.art === art && x.gjelder === gjelder && (x.spor === s || I_SAKEN.includes(art))
    ) as UtkastAv<A> | undefined;
  function nytt<A extends Skjemaart>(art: A, start: Partial<UtkastAv<A>> = {}): UtkastAv<A> {
    const valg = start.valg ?? tommeUtkast[art]();
    utkastene.unshift({
      gjelder: '',
      spor: valgt,
      ...start,
      id: crypto.randomUUID(),
      art,
      valg,
    } as Utkast);
    return utkastene[0] as UtkastAv<A>;
  }
  /** `undefined` til utkastene er hentet, og `null` uten et lager. */
  let lager = $state.raw<Utkastlager<Utkast> | null | undefined>();
  /** Utkastet er sendt, lagt til eller forkastet. */
  function fjern({ id }: Utkast) {
    lager?.fjern(id);
    utkastene = utkastene.filter((y) => y.id !== id);
    vedleggene.forkast(id);
  }
  const aapent = $derived(arbeid.art === 'utkast' ? (utkastet(arbeid.id) ?? null) : null);
  let usendtFlate = $state<HTMLElement | null>(null);
  const tilbud = $derived(kjernesak.tilbudte.map(skjemahandling));
  /** Kjernen tilbyr et varsel i vederlaget. */
  const kanVarsleIVederlaget = $derived(
    kjernesak.tilbudte.some((h) => h.type === 'sende_varsel' && h.spor === 'vederlag')
  );
  /** Et utkast som ikke kan sendes lenger, står til parten forkaster det, når noe er valgt i det. */
  const staar = (x: Utkast) =>
    kanAapnes(x) || (x.art === 'paaberopelse' ? !erTomtPaaberopelsesskjema(x.valg) : !!x.valg);
  const harUtkast = (s: Spor) => utkastene.some((x) => x.spor === s && staar(x));

  /** `endre` får utkastet i skjemaet handlingen gjelder, når det kan endres. */
  function aapneUtkast<X extends Utkast>(x: X, endre?: (x: X) => void) {
    if (!erLaast(x)) endre?.(x);
    oppdater(x);
    x.spor = valgt;
    utkastene = [x, ...utkastene.filter((y) => y.id !== x.id)];
    tilArbeid({ art: 'utkast', id: x.id });
  }

  /**
   * Utkastet følger svaret eller kravet som gjelder i sporet nå. Det parten har fylt ut, står
   * (svarene på spørsmål 52 og 53 i #1065). `sendt` er brevet fra utkastet som er lagret.
   */
  function foelgSaken(x: Utkast, sendt?: Sending) {
    if (!u) return;
    const foer = valgeneI(x);
    const lagret = sendtKrav(sendt);
    if (erSvar(x)) oppdaterErstatter(x);
    if (x.art === 'vederlagssvar') foelgVederlagskravet(x.valg, u);
    if (x.art === 'fristsvar') foelgFristkravet(x.valg, u);
    if (x.art === 'vederlagskrav' && x.valg) x.valg = oppdatertVederlagskrav(x.valg, u, lagret);
    if (x.art === 'fristkrav' && x.valg) x.valg = oppdatertFristkrav(x.valg, u, lagret);
    // Tilpasningen er ikke noe parten har endret i brevet som er lagt fram.
    for (const f of x.framlagt ?? []) if (f.valg === foer) f.valg = valgeneI(x);
  }

  const vedleggene = utkastvedlegg(
    untrack(() => kjernesak),
    () => [utkastene, u?.journal]
  );

  function utkasttittel(x: Utkast) {
    const omtale = x.art === 'korrespondanse' ? omtalen(x.valg) : null;
    return omtale ? LEGG_TIL.korrespondansetittel(skjematittel(x), omtale) : skjematittel(x);
  }
  /** Korrespondansen slik kortene viser til den, når parten har fylt ut nok. */
  const omtalen = (v: Lagttilvalg) =>
    parteneI(v.punkter).length && v.korrespondanse.type && v.korrespondanse.dato
      ? omtalenAvKorrespondansen(parteneI(v.punkter), v.korrespondanse.type, v.korrespondanse.dato)
      : null;
  function korrespondansetittelen(gjelder: string) {
    return gjelder === NY ? LEGG_TIL.tittel : LEGG_TIL.tittelPaaNytt;
  }
  function skjematittel(x: Utkast): string {
    switch (x.art) {
      case 'eldre':
        return USENDT.eldre;
      case 'forholdssvar':
      case 'vederlagssvar':
      case 'fristsvar':
        return SVARTITTEL[x.spor];
      case 'vederlagskrav':
        return KRAVTITTEL.vederlag;
      case 'fristkrav':
        return KRAVTITTEL.frist;
      case 'korrigering': {
        const o = u && datoopplysningene(u).find((d) => d.id === x.gjelder);
        return o ? korrigeringstittel(o.hva) : FORHOLDET.korriger;
      }
      case 'kunnskapsdato':
        return UTSAGNSTITTEL.kunnskapsdato;
      case 'varselbytte':
        return varselbrevtittel(u, UTSAGNSTITTEL.bytte_av_varsel, x.gjelder);
      case 'varselretting':
        return varselbrevtittel(u, UTSAGNSTITTEL.retting_av_varseldato, x.gjelder);
      case 'varselhenvisning':
        return henvisningstittel(x.spor === 'frist' ? '33.4' : '34.1.2');
      case 'nyversjon':
        return FORHOLDET.oppdater;
      case 'paaberopelse':
        return NYSAK.iSaken.tittel;
      case 'vederlagsvarsel':
        return VEDERLAGSVARSEL.tittel;
      case 'korrespondanse':
        return korrespondansetittelen(x.gjelder);
      case 'foresporsel':
        return UTSAGNSTITTEL.foresporsel;
      case 'innlegg':
        return x.valg.tittel.trim() || INNLEGGET.tittel;
      case 'varselbrevsvar': {
        const brevet = u && brevMedUtsagn(u, x.gjelder);
        return brevet ? VARSELSVARET.svarPaaVarsleneI(brevet) : USENDT.svarPaaVarselet;
      }
      case 'varselsvar': {
        const h = x.valg.hjemmel ?? (u && hjemmelenForVarselet(u, x.gjelder));
        return h ? SVARTITTEL_PAA_VARSELET[h] : USENDT.svarPaaVarselet;
      }
    }
  }

  let melding = $state<{ tekst: string; art: 'sendt' | 'forkastet' | 'endret' | 'feil' } | null>(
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
  // Fokus flyttes til forklaringen på at utkastet ikke kan sendes når fokuset forsvant med skjemaet, ikke
  // når brukeren velger sporet eller står et annet sted (#2104).
  let nyttSpor = false;
  $effect(() => {
    if (!usendtFlate) return;
    if (fokusErTapt() && !nyttSpor) usendtFlate.focus();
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
  const endringsordren = $derived.by(() => {
    const sakId = u?.inngaarIEndringsordre?.sak;
    const kode = knyttet.find((k) => k.sakId === sakId)?.kode;
    return sakId && kode ? { kode, href: sakslenke?.(sakId) ?? null } : null;
  });
  const knyttetTil = $derived([...fraOpprettelsen(kjernesak.sak), ...medEndringsordren(knyttet)]);

  /** Opplysningene om sporene, som panelet og raden i topplinja leser. EO-saken har ingen spor. */
  const linjer = $derived(erEndringsordre ? null : sporlinjene(kjernesak, saken, brev, harUtkast));
  const catendalenke = $derived(nySak ? null : (kjernesak.sak?.catenda_lenke ?? null));
  function aapneKorrespondansen(gjelder: string, valg: Partial<Lagttilvalg> = {}) {
    // Et utkast som er i gang, står.
    aapneUtkast(
      finn('korrespondanse', gjelder) ??
        nytt('korrespondanse', { gjelder, valg: { ...tomtLagtTil(valgt), ...valg } })
    );
  }

  /** Brevene i hodet på brevet: «Svarer på: Brev 2 og brev 3». */
  const breveneIHodet = (k: TilBrevkontrollen): Brevrelasjon[] =>
    (k.blankettramme?.viser_til ?? []).flatMap(({ etikett, linjer }) => {
      const ider = linjer
        .flat()
        .flatMap((l) => (l.art === 'brevhenvisning' ? [l.kilde.dokument] : []));
      const vist = brev.filter((b) => ider.includes(b.id));
      return vist.length
        ? [{ hva: etikett, brev: oppramset(vist.map((b, i) => (i ? brevref(b) : brevrefStor(b)))) }]
        : [];
    });

  /** Brevkontrollen for BHs svar på det gjeldende kravet, eller på varselet som står alene (VS-U79). */
  function tilSvarkontroll(x: Utkast, k: TilBrevkontrollen) {
    const kravet = saken?.spor[x.spor].gjeldendeKrav?.dokument;
    tilKontroll({
      ...k,
      sendTekst: BREVKONTROLL.sendSvaret,
      tilbakeTil: 'utkastet',
      svarerPaa:
        (erSvar(x) ? brev.find((b) => b.id === kravet) : u && brevMedUtsagn(u, x.gjelder)) ?? null,
      relasjoner: breveneIHodet(k),
      utkast: x.id,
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
   * med bare varsler er ikke en ny versjon av kravet (BF-37).
   */
  function tilKravkontroll(
    x: Extract<Utkast, { art: 'vederlagskrav' | 'fristkrav' | 'vederlagsvarsel' }>,
    k: TilBrevkontrollen & Pick<Kontroll, 'vedlegg'>
  ) {
    const s = x.spor;
    const brevetMed = (y: Krav | Svar | null | undefined) =>
      x.art === 'vederlagsvarsel' || k.kommando.type === 'foresporselssvar'
        ? undefined
        : brev.find((b) => b.id === y?.dokument);
    // Et nytt krav etter et trekk er ikke en ny versjon av det som er falt bort (OV-U144 punkt 3).
    const kravet = brevetMed(u?.spor[s].gjeldendeKrav);
    const svaret = brevetMed(u?.spor[s].gjeldendeSvar);
    tilKontroll({
      ...k,
      sendTekst: KRAVSKJEMA.sendTekst,
      tilbakeTil: KRAVSKJEMA.tilbakeTil,
      svarerPaa: null,
      relasjoner: [
        ...(kravet ? [forrigeBrev(KRAVSKJEMA.forrigeKravet(kravet), kravet)] : []),
        ...(svaret ? [{ hva: BREVKONTROLL.viserTil, brev: NYVERSJON.viserTilBrev(svaret) }] : []),
      ],
      kvittering: KRAVSKJEMA.kvittering,
      utkast: x.id,
    });
  }

  function velgSpor(s: Spor) {
    if (sendes()) return;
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

  function brevetErSendt(x: Utkast, type: unknown) {
    // Utkastet kan ha byttet mellom kravet og varselet siden brevkontrollen ble åpnet.
    if (x.art === 'fristkrav' && type === 'send_varsel') etterFristvarselet(x);
    else fjern(x);
  }

  /** Kommandoene i `avslaatt` er ikke lagret. */
  function utenSending(x: Utkast, avslaatt: string[]) {
    const resten = x.sendes?.filter((s) => !avslaatt.includes(s.forsoek.kommandoId));
    x.sendes = resten?.length ? resten : undefined;
  }
  /** Sendingene uten kjent utfall der saken er endret siden, så serveren kan si om de er lagret. */
  const uavklarte = (x: Utkast) =>
    (x.sendes ?? []).filter((s) => !!u && s.forsoek.versjon < u.versjon);
  /**
   * Utkastet følger saken. Er en sending ikke avklart, spørres serveren først, for tilpasningen er en
   * annen når brevet er lagret (#3466, #3748).
   */
  function oppdater(x: Utkast) {
    if (foreldet || erUnderveis(x)) return;
    if (uavklarte(x).length) void undersoek(x.id);
    else foelgSaken(x);
  }
  async function undersoek(id: string) {
    await spoerServeren(id);
    await tick();
    // Brevet er byttet ut med skjemaet eller saken når det er avklart.
    if (arbeid.art !== 'kontroll' && fokusErTapt()) await fokuser(fokuspunktet);
  }
  /** Parten kan ikke endre utkastet før det er avklart. Svarer ikke serveren, står det uendret. */
  async function spoerServeren(id: string) {
    undersoekes.push(id);
    // Et raskt svar lukker ikke skjemaet parten skriver i.
    const klokka = setTimeout(() => utenSvar.push(id), 1000);
    let lagret: string | undefined;
    const avslaatt: string[] = [];
    for (const { forsoek } of $state.snapshot(uavklarte(utkastet(id)!))) {
      const erSendt = await kjernesak.erSendt(forsoek);
      if (erSendt) lagret = forsoek.kommandoId;
      if (erSendt === false) avslaatt.push(forsoek.kommandoId);
    }
    clearTimeout(klokka);
    undersoekes = undersoekes.filter((y) => y !== id);
    const x = utkastet(id);
    if (!x) return;
    const aapnet =
      arbeid.art !== 'les' && (arbeid.art === 'utkast' ? arbeid.id : arbeid.utkast) === id;
    const brevetVistes = aapnet && utenSvar.includes(id);
    utenSvar = utenSvar.filter((y) => y !== id);
    const sendt = x.sendes?.find((s) => s.forsoek.kommandoId === lagret);
    if (sendt?.valg !== valgeneI(x)) {
      if (sendt) x.sendes = undefined;
      else utenSending(x, avslaatt);
      if (uavklarte(x).length) return void utenSvar.push(id);
      foelgSaken(x, sendt);
      if (brevetVistes)
        melding = sendt ? sendtmeldingen() : { tekst: MOTTATT.sakenEndret, art: 'endret' };
      return;
    }
    brevetErSendt(x, sendt.forsoek.kommando.type);
    // Arbeider parten med noe annet, blir parten der. Etter en ny lasting står saken åpen.
    if (aapnet) tilArbeid(LES, valgt, true);
    else if (arbeid.art !== 'les') return;
    melding = sendtmeldingen();
  }
  const sendtmeldingen = () =>
    ({ tekst: MOTTATT.sendtTil(kjernesak.part === 'TE' ? 'BH' : 'TE'), art: 'sendt' }) as const;
  /** Brevet i utkastet til brevkontrollen, slik det ble sendt, til serveren har svart. */
  function brevetUtenSvar({ id }: Utkast, { forsoek: { kommando } }: Sending) {
    return {
      ...kontrollbrev(brevAvFeltene(kommando as unknown as ForhaandsvistBrev))!,
      kommando,
      virkninger: [],
      svarerPaa: null,
      sendTekst: '',
      tilbakeTil: '',
      kjernesak: {
        part: kjernesak.part,
        saksbilde: kjernesak.saksbilde,
        sender: undersoekes.includes(id),
        feil: null,
        venterPaa: () => true,
        async provIgjen() {
          await undersoek(id);
          return false;
        },
        send: async () => false,
        fjernFeil() {},
      },
    };
  }

  function sendt(k: Kontroll) {
    const x = utkastet(k.utkast);
    if (x) brevetErSendt(x, k.kommando.type);
    tilArbeid(LES, valgt, true);
    melding = {
      tekst: k.kvittering ?? sendtmeldingen().tekst,
      art: 'sendt',
    };
    const id = kjernesak.sistSendteHendelse;
    if (u && id) kvittert = brevet(u, id);
  }

  /** Tilbake til saken med kvitteringen `tekst`, som får fokus. */
  async function tilSaken(tekst: string, art: 'sendt' | 'forkastet') {
    tilArbeid({ art: 'les' }, valgt, true);
    melding = { tekst, art };
    await fokuser(() => meldingen);
  }

  function forkast(x: Utkast) {
    fjern(x);
    if (x.art === 'vederlagsvarsel') return forkastetISporet(MOTTATT.varseletForkastet);
    if (x.art === 'vederlagskrav' || x.art === 'fristkrav')
      return forkastetISporet(MOTTATT.kravetForkastet);
    return forkastetISporet(erSvar(x) ? MOTTATT.svaretForkastet : MOTTATT.forkastet);
  }
  /** Når et annet utkast står i sporet, sier meldingen hvilket som er forkastet. */
  const forkastetISporet = (tekst: string) =>
    tilSaken(harUtkast(valgt) ? tekst : MOTTATT.forkastet, 'forkastet');

  /**
   * Etter en avvist sending står brevkontrollen bare når brevet er laget på nytt mot saken slik den er
   * hentet nå, så teksten og hodet avsenderen godkjenner, er det som sendes (LV-U2, LV-U51, D-5 i
   * BF-07). Ellers går avsenderen tilbake til skjemaet med valgene i behold og grunnen: saken har fått
   * en ny versjon, så virkningene regnes i skjemaet (oppdragsgiver 07.11, punkt 2 i #1596), eller
   * brevet kan ikke lages på nytt.
   */
  async function byggPaaNytt(
    k: Kontroll,
    avvist: Sendeavvisning | null,
    endret: string = MOTTATT.sakenEndret
  ) {
    if (arbeid.art !== 'kontroll' || arbeid.kommando !== k.kommando) return;
    const nyVersjon = kjernesak.versjon !== k.versjon;
    // DL-U17 punkt 10.
    const kanSendes = kjernesak.kontraktAktiv || k.kommando.type === 'innlegg';
    const { brevet } =
      nyVersjon || !kanSendes || (kjernesak.utdatert && avvist?.grunnen)
        ? { brevet: null }
        : brevTilKontrollen(kjernesak, k.kommando, k.vedlegg);
    if (brevet) return tilArbeid({ ...arbeid, ...brevet }, valgt, true);
    kjernesak.fjernFeil();
    tilArbeid(tilUtkastet(k.utkast), valgt, true);
    const erEndret = !avvist || (nyVersjon && avvist.versjonskonflikt);
    const avvisningen = avvist?.grunnen ? `${IKKE_SENDT} ${avvist.grunnen}` : IKKE_SENDT;
    const tekst = !erEndret ? avvisningen : usendt ? IKKE_SENDT : endret;
    melding = { tekst, art: 'endret' };
    await fokuser(() => meldingen);
  }

  // Godkjenningen av byggherrens svar (#3533, BF-56).
  $effect(() => {
    if (kjernesak.versjon === null || kjernesak.part !== 'BH') return;
    untrack(() => void godkjenning?.hent());
  });
  const pakkene = $derived(kjernesak.part === 'BH' ? (godkjenning?.pakker ?? []) : []);
  const kortene = $derived(kortpakkene(pakkene, (kommando) => harTekst(kjernesak.brev(kommando))));
  /** Den siste pakken utkastet ble lagt fram i. */
  const pakkenTil = (x: Utkast) =>
    pakkene.find((p) => x.framlagt?.some((f) => f.pakke === p.pakke_id));
  /** Utkastet er ikke endret etter at pakken ble lagt fram. */
  const erSomIPakken = (x: Utkast) => {
    const p = pakkenTil(x);
    return x.framlagt?.find((f) => f.pakke === p?.pakke_id)?.valg === valgeneI(x);
  };
  const utkastetTil = (p: Sakspakke) => utkastene.find((x) => pakkenTil(x) === p);
  /** I en inaktiv kontrakt har kortet ingen knapper, så teksten leses fra utkastkortet. */
  const visesIKortet = (x: Utkast) =>
    kortene.includes(pakkenTil(x)!) && (kjernesak.kontraktAktiv || venter(x));
  const venter = (x: Utkast) => pakkenTil(x)?.handling === null;
  // Utkastet står til brevet er sendt, så det kan rettes etter en retur eller når brevet er tatt tilbake.
  $effect(() => {
    if (!pakkene.some((p) => p.handling?.handling === 'godkjent')) return;
    void lager;
    untrack(() => {
      for (const x of [...utkastene]) {
        if (pakkenTil(x)?.handling?.handling !== 'godkjent') continue;
        if (erSomIPakken(x)) fjern(x);
        else x.framlagt = undefined;
      }
    });
  });

  function framleggingen(k: Kontroll) {
    return {
      kjernesak,
      godkjenning: godkjenning!,
      versjon: k.versjon,
      forrige: forrigePakke(pakkene, k.kommando),
      onleggerfram(pakkeId: string) {
        const x = utkastet(k.utkast);
        if (!x) return;
        const andre = (x.framlagt ?? []).filter((f) => f.pakke !== pakkeId);
        x.framlagt = [...andre, { pakke: pakkeId, valg: valgeneI(x) }];
      },
      onlagtfram: (navn: string) => {
        if (arbeid.art === 'kontroll' && arbeid.kommando === k.kommando)
          void tilSaken(GODKJENNINGEN.lagtFramFor(navn), 'sendt');
      },
      onendret: () => byggPaaNytt(k, null, GODKJENNINGEN.ikkeLagtFramSaken),
      ontilsaken: () => {
        tilArbeid(LES, valgt, true);
        void fokuser(() => kortflate);
      },
    };
  }

  let tarTilbake = $state<string | null>(null);
  async function taTilbake(p: Sakspakke) {
    if (tarTilbake) return;
    tarTilbake = p.pakke_id;
    melding = null;
    const foer = arbeid;
    const avvist = await godkjenning!.taTilbake(p.pakke_id);
    tarTilbake = null;
    if (!avvist) {
      // Kortet er byttet ut, så saksbehandleren kan alt ha åpnet utkastet derfra.
      if (arbeid !== foer) return;
      if (arbeid.art === 'utkast') tilArbeid(LES, valgt, true);
      return fokuser(() => kortflate);
    }
    melding = avvist.melding;
    if (avvist.erSendt) await kjernesak.last();
    await fokuser(() => meldingen);
  }
  let kortflate = $state<HTMLElement | null>(null);

  /** Utkastet åpnes på siden for sporet det gjelder, også når kortet står på en annen side. */
  function aapneFramlagt(x: Utkast) {
    melding = null;
    oppdater(x);
    tilArbeid({ art: 'utkast', id: x.id }, x.spor);
  }
  /** Det samme brevet legges fram for en annen. Har parten endret utkastet siden, åpnes det. */
  function velgNyGodkjenner(p: Sakspakke) {
    const x = utkastetTil(p);
    if (x && !erSomIPakken(x)) return aapneFramlagt(x);
    const { brevet } = brevTilKontrollen(
      kjernesak,
      p.kommando as Parameters<typeof brevTilKontrollen>[1]
    );
    if (!brevet) return;
    tilKontroll(
      {
        ...brevet,
        kommando: p.kommando,
        virkninger: [],
        sendTekst: BREVKONTROLL.sendSvaret,
        tilbakeTil: x ? 'utkastet' : 'saken',
        svarerPaa: null,
        utkast: x?.id ?? null,
      },
      x?.spor ?? sporet(p)
    );
  }

  type Skjema<A extends Skjemaart> = {
    /** Handlingsnøklene fra kjernen som åpner skjemaet. `handlinger.py` leser dem. */
    noekler: readonly string[];
    aapne?: (noekkel: string) => void;
    /** Skjemaet kan åpnes for utkastet nå. */
    vises: (x: UtkastAv<A>) => boolean;
    /** Komponenten, i snippeten med samme navn som skjemaet. */
    skjema: Snippet<[Utledning, UtkastAv<A>]>;
  };
  /** Svaret i `spor` og det nye svaret som erstatter det gjeldende (HF-U29), utfylt med `fra`. */
  function svaretPaaKravet<A extends (typeof svaretI)[Spor]>(
    spor: Spor,
    art: A,
    fra: (forrige: Svar) => UtkastAv<A>['valg']
  ): Omit<Skjema<A>, 'noekler' | 'skjema'> {
    const noekler = [`svare:${spor}`, `revidere:${spor}`];
    return {
      aapne: (n) => {
        const forrige = n === `revidere:${spor}` ? u?.spor[spor].gjeldendeSvar : null;
        aapneUtkast(
          (finn(art) ?? nytt(art, forrige ? { valg: fra(forrige) } : {})) as Svaret,
          (x) => {
            // Et påbegynt nytt svar blir svaret på det nye kravet, med det byggherren har fylt ut.
            if (!forrige) x.valg.erstatter = undefined;
          }
        );
      },
      vises: () => noekler.some((n) => kjernesak.handlinger.includes(n)),
    };
  }
  /** Skjemaet for en dato, som gjelder ett varsel, krav eller opplysning. */
  function aapneFor(
    art: 'korrigering' | 'kunnskapsdato' | 'varselbytte' | 'varselretting',
    gjelder: string
  ) {
    melding = null;
    aapneUtkast((finn(art, gjelder) ?? nytt(art, { gjelder })) as Utkast);
  }
  /** Elementet handlingen `n` gjelder. */
  const gjelderI = (n: string) => tilbud.find((h) => h.noekkel === n)!.gjelder!;
  type Varselutkast = UtkastAv<'varselsvar'> | UtkastAv<'varselbrevsvar'>;
  const sammeVarsel = (x: Varselutkast, h: (typeof tilbud)[number]) =>
    h.spor === x.spor &&
    h.gjelder === x.gjelder &&
    h.hjemmel ===
      ((x.art === 'varselsvar' && x.valg.hjemmel) || (x.spor === 'frist' ? '33.4' : null));
  const varselsvaret = (x: Varselutkast) =>
    tilbud.some((h) => (h.type === 'svare' || h.type === 'revidere') && sammeVarsel(x, h));
  /**
   * Skjemaene i arbeidsflaten, med arten utkastet har. Varden åpner dem fra «Det du kan gjøre nå»,
   * med hele nøkkelen fra kjernen. Bare en nøkkel her blir en knapp som åpner noe; resten sier at
   * handlingen ikke er bygget (#1636, #1663).
   */
  const skjemaene = {
    korrigering: {
      noekler: [],
      vises: (x) => kanKorrigere(x.gjelder),
      skjema: korrigering,
    },
    kunnskapsdato: {
      noekler: [],
      vises: (x) => kjernesak.handlinger.includes(`oppgi_kunnskapsdato:${x.gjelder}`),
      skjema: kunnskapsdato,
    },
    // VS-U146 punkt 11: det korte brevet om varselet påberopelsen bygger på.
    varselbytte: {
      noekler: ['bytte_varsel:*'],
      aapne: (n) => aapneFor('varselbytte', gjelderI(n)),
      vises: (x) => kjernesak.handlinger.includes(`bytte_varsel:${x.gjelder}`),
      skjema: varselbytte,
    },
    varselretting: {
      noekler: ['rette_varseldato:*'],
      aapne: (n) => aapneFor('varselretting', gjelderI(n)),
      vises: (x) => kjernesak.handlinger.includes(`rette_varseldato:${x.gjelder}`),
      skjema: varselretting,
    },
    // VS-U163 punkt 2, VS-U164: ett utkast per kravspor.
    varselhenvisning: {
      noekler: ['vise_til_varsel', 'vise_til_varsel:frist'],
      aapne: () => {
        melding = null;
        aapneUtkast(finn('varselhenvisning') ?? nytt('varselhenvisning'));
      },
      vises: (x) =>
        kjernesak.tilbudte.some((h) => h.type === 'vise_til_varsel' && h.spor === x.spor),
      skjema: varselhenvisning,
    },
    nyversjon: {
      noekler: ['krav:forhold'],
      // Uten påberopelse i saken er det den første, i skjemaet `paaberopelse` (#2680).
      aapne: () => {
        const krav = u?.spor.forhold.gjeldendeKrav;
        if (u && krav)
          aapneUtkast(
            finn('nyversjon') ?? nytt('nyversjon', { valg: nyttVersjonsutkast(u, krav.dokument) })
          );
        else aapneUtkast(finn('paaberopelse') ?? nytt('paaberopelse'));
      },
      vises: () => kjernesak.handlinger.includes('krav:forhold') && !!u?.spor.forhold.gjeldendeKrav,
      skjema: nyversjon,
    },
    paaberopelse: {
      noekler: [],
      vises: () => kjernesak.handlinger.includes('krav:forhold') && !u?.spor.forhold.gjeldendeKrav,
      skjema: paaberopelse,
    },
    korrespondanse: {
      // OV-U79, OV-U80: korrespondanse parten har sendt utenfor løsningen (arbeidsvalget 16.11, #807).
      noekler: ['registrere_brev'],
      aapne: () => aapneKorrespondansen(NY),
      vises: () => kanRegistrere,
      skjema: korrespondanse,
    },
    innlegg: {
      // OV-U97, MM-U47: innlegget i fritekst fra begge parter, fra hodet til tråden (BF-03).
      noekler: ['sende_innlegg'],
      aapne: () => aapneUtkast(finn('innlegg') ?? nytt('innlegg')),
      vises: () => kjernesak.handlinger.includes('sende_innlegg'),
      skjema: innlegg,
    },
    vederlagskrav: {
      noekler: ['krav:vederlag'],
      aapne: () => aapneUtkast(finn('vederlagskrav') ?? nytt('vederlagskrav')),
      vises: () => kjernesak.handlinger.includes('krav:vederlag'),
      skjema: vederlagskrav,
    },
    vederlagsvarsel: {
      // U-1 i BF-37: varslene uten krav.
      noekler: [
        'sende_varsel:vederlag',
        'sende_varsel:34.1.3',
        'sende_varsel:34.3.3',
        'sende_varsel:34.4',
      ],
      aapne: (n) => aapneVederlagsvarselet(fraHandlingsnoekkel(n)),
      vises: () => kanVarsleIVederlaget,
      skjema: vederlagsvarselet,
    },
    fristkrav: {
      // U-13: varselet etter punkt 33.4 alene, i skjemaet for kravet (BF-20 steg 4).
      noekler: ['krav:frist', 'sende_varsel:frist'],
      aapne: (n) => fristskjema(n === 'krav:frist' ? 'krav' : 'varsel'),
      vises: (x) => fristskjemaTilbudt(x),
      skjema: fristkrav,
    },
    foresporsel: {
      noekler: ['sende_foresporsel:frist'],
      aapne: () => aapneUtkast(finn('foresporsel') ?? nytt('foresporsel')),
      vises: () => kjernesak.handlinger.includes('sende_foresporsel:frist'),
      skjema: foresporsel,
    },
    forholdssvar: {
      // Det nye svaret har samme skjema som svaret, utfylt med det forrige (HF-U29, U-13 i BF-08).
      noekler: ['svare:forhold', 'revidere:forhold'],
      ...svaretPaaKravet('forhold', 'forholdssvar', (f) =>
        valgFraForholdssvaret(f, varsleneSomVelgesPaaNytt(u!, 'forhold', f.dokument))
      ),
      skjema: forholdssvar,
    },
    // Det nye svaret på kravet har samme skjema som svaret (HF-U29, G-8 i BF-46).
    vederlagssvar: {
      noekler: ['svare:vederlag', 'revidere:vederlag'],
      ...svaretPaaKravet('vederlag', 'vederlagssvar', (f) =>
        valgFraSvaret(
          f,
          u!.spor.vederlag.gjeldendeKrav!,
          varsleneSomVelgesPaaNytt(u!, 'vederlag', f.dokument)
        )
      ),
      skjema: vederlagssvar,
    },
    fristsvar: {
      noekler: ['svare:frist', 'revidere:frist'],
      ...svaretPaaKravet('frist', 'fristsvar', (f) =>
        valgFraFristsvaret(
          f,
          u!.spor.frist.gjeldendeKrav!,
          varsleneSomVelgesPaaNytt(u!, 'frist', f.dokument)
        )
      ),
      skjema: fristsvar,
    },
    varselsvar: {
      // G-9 i BF-14, VS-U79, VS-U96 punkt 32: svaret på et varsel som står alene, og et nytt
      // svar på det, i sporet varselet står i.
      noekler: ['svare:*', 'revidere:*'],
      aapne: (n) => {
        const handling = tilbud.find((h) => h.noekkel === n)!;
        const gjelder = handling.gjelder!;
        // M-5 i BF-37: varslene i et brev med flere varsler besvares i ett svar.
        const foerste = (u && varsleneIBrevet(u, kjernesak.tilbudte, gjelder))?.[0]?.id;
        if (foerste) {
          aapneUtkast(
            finn('varselbrevsvar', foerste) ?? nytt('varselbrevsvar', { gjelder: foerste })
          );
          return;
        }
        const utkast = utkastene.find((x) => x.art === 'varselsvar' && sammeVarsel(x, handling));
        const { hjemmel } = handling;
        const valg = tomtVarselsvar();
        aapneUtkast(
          utkast ??
            nytt('varselsvar', {
              gjelder,
              valg: hjemmel === '33.6.1' || hjemmel === '33.6.2' ? { ...valg, hjemmel } : valg,
            })
        );
      },
      vises: varselsvaret,
      skjema: varselsvar,
    },
    varselbrevsvar: {
      noekler: [],
      // Er ett av varslene besvart imens, har varslene ikke lenger ett felles svar.
      vises: (x) => varselsvaret(x) && !!u && !!varsleneIBrevet(u, kjernesak.tilbudte, x.gjelder),
      skjema: varselbrevsvar,
    },
  } satisfies { [A in Skjemaart]: Skjema<A> };
  const skjemalista: Skjema<Skjemaart>[] = Object.values(skjemaene) as never;
  // Utkastene hentes når saken er lastet første gang, før skjemaet som åpnes av seg selv, og på nytt
  // når parten har fått en annen kontraktsside.
  let lagersiden: Part | null = null;
  $effect.pre(() => {
    const { part } = kjernesak;
    if (!u || !part || part === lagersiden) return;
    untrack(() => {
      if (lagersiden) arbeid = LES;
      lagersiden = part;
      foreldet = false;
      const nytt = utkastlager?.(part) ?? null;
      utkastene = (nytt?.les() ?? []).map((l) => (l.forstaatt ? l.utkast : eldreUtkast(l)));
      for (const x of [...utkastene]) {
        vedleggene.gjenoppta(x);
        try {
          oppdater(utenOpplasting(x));
        } catch (e) {
          // Et utkast med ødelagt innhold hindrer ikke resten av saken.
          console.error(e);
          nytt?.behold(x.id);
          utkastene = utkastene.map((y) =>
            y.id === x.id ? eldreUtkast({ id: x.id, utkast: x }) : y
          );
        }
      }
      lager = nytt;
    });
  });
  $effect(() => lager?.foelg(() => (foreldet = true)));
  $effect(() => {
    const lageret = lager;
    const naa = $state.snapshot(utkastene.filter(skalLagres)) as Utkast[];
    untrack(() => lageret?.lagre(naa.map(utenOpplasting)));
  });
  // Brevet fra et utkast kan ikke sendes herfra lenger. En sending som er i gang, fullføres.
  $effect.pre(() => {
    if (!foreldet || sendes() || arbeid.art !== 'kontroll' || !arbeid.utkast) return;
    const { utkast } = arbeid;
    untrack(() => {
      tilArbeid(tilUtkastet(utkast), valgt, true);
      if (kjernesak.feil) melding = { tekst: kjernesak.feil, art: 'feil' };
    });
  });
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
      const x = finn('paaberopelse', '', 'forhold') ?? nytt('paaberopelse', { spor: 'forhold' });
      tilArbeid(tilUtkastet(x.id), 'forhold', true);
    });
  });
  // Saken kan endres mens skjemaet står åpent, og Tilbake åpner det uten `aapneUtkast`.
  $effect.pre(() => {
    void u;
    void sendes();
    untrack(() => {
      for (const x of [...utkastene]) oppdater(x);
    });
  });
  /** Skjemaet for utkastet kan åpnes nå. Ellers viser siden hvorfor det ikke kan sendes. */
  function kanAapnes(x: Utkast) {
    return (
      x.art !== 'eldre' &&
      (!foreldet || erUnderveis(x)) &&
      (skjemaene[x.art] as Skjema<Skjemaart>).vises(x)
    );
  }
  const aktivt = $derived(
    aapent && kanAapnes(aapent) ? (aapent as Exclude<Utkast, { art: 'eldre' }>) : null
  );
  /** Partens egne utkast først, så korrespondansen og det som legges til fra den. */
  const utkasterekka = $derived.by(() => {
    const fraKorrespondanse = (x: Utkast) => x.art === 'korrespondanse';
    const kort = utkastene.filter((x) => x.spor === valgt && staar(x) && !visesIKortet(x));
    return [...kort.filter((x) => !fraKorrespondanse(x)), ...kort.filter(fraKorrespondanse)];
  });
  /** Fristutkastet har bare varselet etter punkt 33.4. Kravet TE har skrevet, står i det samme utkastet. */
  const bareVarselet = (x: Utkast): x is UtkastAv<'fristkrav'> =>
    x.art === 'fristkrav' && x.valg?.hva === 'varsel';
  /** Saken er avsluttet, eller et krav sendt etter aksepten av avslaget holder den åpen, men ikke for forholdet. */
  const erAvgjortAvTe = (u: Utledning, spor: Spor): boolean =>
    avsluttetAvTe(u) || (spor === 'forhold' && u.forholdAvvist);
  /** Årsaken til at utkastet ikke kan sendes, når saken viser den. */
  function aarsaken(x: Utkast): string {
    const T = USENDT.aarsak;
    if (x.art === 'eldre') return T.skjemaet;
    if (!u?.forstaatt) return T.ikkeForstaatt;
    if (!kjernesak.kontraktAktiv) return T.inaktiv;
    // Et innlegg og et brev om en dato er ikke avhengige av kravet og svaret i sporet.
    if (I_SAKEN.includes(x.art)) return T.endret;
    if (u.inngaarIEndringsordre) return T.endringsordre;
    if (erTrukket(u, 'forhold')) return T.paaberopelsenTrukket;
    if (erAvgjortAvTe(u, x.spor)) return T.avslagetGodtatt;
    return kjernesak.part === 'BH' && erTrukket(u, x.spor) ? T.kravetTrukket : T.endret;
  }
  const usendt = $derived(
    aapent && !aktivt && (foreldet || staar(aapent))
      ? {
          x: aapent,
          forklaring: foreldet
            ? USENDT.annenFane
            : USENDT.forklaring(
                aarsaken(aapent),
                USENDT.det[bareVarselet(aapent) ? 'varsel' : (DET[aapent.art] ?? 'brev')],
                aapent.art === 'korrespondanse'
              ),
        }
      : null
  );
  /**
   * Er byggherrens gjeldende svar et annet enn da svaret ble påbegynt, erstatter utkastet det når
   * kjernen tilbyr bare et nytt svar (HF-U29, OV-U98). Det byggherren har fylt ut, står.
   */
  function oppdaterErstatter({ valg, spor: s }: Svaret) {
    const kan = (h: 'svare' | 'revidere') => kjernesak.handlinger.includes(`${h}:${s}`);
    if (kan('revidere') && !kan('svare')) valg.erstatter = u?.spor[s].gjeldendeSvar?.id;
  }
  /** U-12 i BF-49: skjemaet utfylt fra dokumentet `b`, som legges til på nytt i stedet for det (OV-U17). */
  function leggTilPaaNytt(u: Utledning, b: Brevet) {
    const d = u.dokumentene.find((x) => x.id === b.id);
    if (!d) return;
    // OV-U133: henvisningen står til parten fjerner den. Den gjelder motpartens dokument slik det
    // står nå, helst det tråden viser (OV-U132).
    const samme =
      d.sammeKorrespondanse === null
        ? undefined
        : [b.vistI, ...b.ogsaaLagtTil.map((o) => o.id).reverse()].find((id) => {
            const x = brev.find((y) => y.id === id);
            return x !== undefined && x.lagtTilAv !== b.lagtTilAv;
          });
    aapneKorrespondansen(b.id, utfyltFra(d, samme ?? undefined));
  }
  /** Dokumentet hører ikke til saken (OV-U150 punkt 2). Det har ikke noe skjema, så svaret står på siden. */
  async function rettBort(b: Brevet) {
    melding = null;
    const feil = await leggTilISaken(
      kjernesak,
      { type: 'ikke_i_saken', retter: b.id },
      undefined,
      REGISTRERT.boert.feil
    );
    melding =
      feil === null
        ? { tekst: REGISTRERT.boert.kvittering, art: 'sendt' }
        : { tekst: feil, art: 'feil' };
    await tick();
    if (fokusErTapt()) meldingen?.focus();
  }
  /** Dokumentet er lagt til. */
  function lagtTilKvittering(x: Utkast) {
    const her = aapent?.id === x.id;
    fjern(x);
    // Har parten gått til noe annet imens, blir parten der og ser kvitteringen.
    if (her) return tilSaken(LEGG_TIL.lagtTil, 'sendt');
    melding = { tekst: LEGG_TIL.lagtTil, art: 'sendt' };
  }
  /**
   * Skjemaet for varslene i vederlaget alene (U-1 i BF-37), med en rad for `hjemmel` når skjemaet
   * ikke har varselet. Utkastet er et annet enn utkastet til kravet, så hvert av dem står til det selv er sendt eller
   * forkastet (#3228).
   */
  function aapneVederlagsvarselet(hjemmel: Vederlagsvarselhjemmel) {
    aapneUtkast(finn('vederlagsvarsel') ?? nytt('vederlagsvarsel'), (x) => {
      if (!x.valg.rader.length) x.valg = startvarsling(hjemmel);
      const v = x.valg;
      // Varselet TE åpnet fra handlingene, får en rad når skjemaet ikke har det.
      const tilbudt = tilbudteHjemler(kjernesak.handlinger);
      if (
        !v.rader.some((r) => r.hjemmel === hjemmel) &&
        hjemlerForRaden(v, null, tilbudt).includes(hjemmel)
      )
        v.rader = [...v.rader, nyVarselrad(v, hjemmel)];
    });
  }

  /**
   * Varselet etter punkt 33.4 alene er sendt eller forkastet. Har TE skrevet i kravet,
   * står kravet som et eget utkast, som gis tilbake.
   */
  function etterFristvarselet(x: UtkastAv<'fristkrav'>) {
    // Kravet kan være lagt til mens varselet sto.
    const v = x.valg && u ? oppdatertFristkrav(x.valg, u, null) : null;
    const kravet = v && u ? kravetEtterVarselet(v, u) : null;
    // Kravet lagres ikke herfra når et utkast er endret i en annen fane, så det som er lagret, står.
    if (kravet && lager?.erForeldet()) utkastene = utkastene.filter((y) => y.id !== x.id);
    else fjern(x);
    return kravet && nytt('fristkrav', { spor: 'frist', valg: kravet });
  }

  const forkastUtkastet = (x: Utkast) => (bareVarselet(x) ? forkastVarselet(x) : forkast(x));

  /** Varselet er forkastet. TE kommer tilbake til kravet når utkastet til det står (#3223). */
  async function forkastVarselet(x: UtkastAv<'fristkrav'>) {
    const kravet = etterFristvarselet(x);
    if (!kravet) return tilSaken(MOTTATT.forkastet, 'forkastet');
    tilArbeid({ art: 'utkast', id: kravet.id }, valgt, true);
    melding = { tekst: MOTTATT.varseletForkastet, art: 'forkastet' };
    await fokuser(() => meldingen);
  }

  /** Skjemaet for kravet om fristforlengelse, med varselet alene eller kravet valgt. */
  function fristskjema(hva: Fristkravvalg['hva']) {
    aapneUtkast(finn('fristkrav') ?? nytt('fristkrav'), (x) => {
      if (!u) return;
      x.valg = { ...(x.valg ?? fristkravstart(u)), hva };
    });
  }
  // U-11: svaret på forespørselen etter punkt 33.6.2 åpner skjemaet for kravet.
  const foresporselssvar = $derived(
    kjernesak.tilbudte.filter((h) => h.type === 'svare_paa_foresporsel').map((h) => h.noekkel)
  );
  /**
   * Nøkkelen `type:*` gjelder hver tilbudt handling av typen som viser til et element, som
   * nøklene i handlingsregisteret (#2003).
   */
  const noeklene = (s: Skjema<Skjemaart>) =>
    s.noekler.flatMap((n) =>
      n.endsWith(':*')
        ? tilbud.filter((h) => h.gjelder !== null && `${h.type}:*` === n).map((h) => h.noekkel)
        : [n]
    );
  const skjemanoeklene = $derived([...skjemalista.flatMap(noeklene), ...foresporselssvar]);
  function aapne(n: string) {
    const skjema = skjemalista.find((s) => noeklene(s).includes(n));
    if (skjema?.aapne) skjema.aapne(n);
    else if (foresporselssvar.includes(n)) fristskjema('krav');
  }
  /** Fristskjemaet står åpent når kjernen tilbyr en av handlingene det åpnes fra. */
  const fristskjemaTilbudt = ({ valg }: UtkastAv<'fristkrav'>) => {
    const hva = valg?.hva || 'krav';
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

  function innleggOm(gjelder: string) {
    melding = null;
    const paabegynt = utkastene.find((x) => x.art === 'innlegg' && x.valg.gjelder === gjelder);
    aapneUtkast(paabegynt ?? nytt('innlegg', { valg: nyttInnlegg(gjelder) }));
  }

  /**
   * Et nytt innlegg viser til motpartens siste brev på siden, ellers i saken (U-2 i BF-03). Parten
   * kan velge et annet brev i skjemaet.
   */
  function nyttInnlegg(gjelder?: string): Innleggsvalg {
    const motpart = kjernesak.part === 'TE' ? 'BH' : 'TE';
    const fraMotparten = (liste: Brevet[]) => liste.findLast((b) => b.avsender === motpart);
    const b = fraMotparten(brevITraaden(brev, valgt)) ?? fraMotparten(brev) ?? brev.at(-1);
    return { gjelder: gjelder ?? b?.id ?? '', tittel: '', tekst: '', vedlegg: [] };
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

{#snippet korrigering(u: Utledning, x: UtkastAv<'korrigering'>)}
  {@const gjelder = x.gjelder}
  <Korrigering
    {kjernesak}
    {u}
    {gjelder}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => {
      const viserTil = datoopplysningene(u).find((o) => o.id === gjelder)?.brev ?? null;
      tilKontroll({
        ...k,
        sendTekst: KORRIGERING.sendTekst,
        tilbakeTil: KORRIGERING.tilbakeTil,
        svarerPaa: viserTil,
        henvisning: BREVKONTROLL.viserTil,
        kvittering: KORRIGERING.kvittering(
          (k.kommando.paalegg_mottatt ?? k.kommando.klar_over_forholdet) as string,
          k.kommando.paalegg_mottatt ? 'paalegg_mottatt' : 'klar_over_forholdet',
          !sakenErAapen(u)
        ),
        utkast: x.id,
      });
    }}
  />
{/snippet}

{#snippet kunnskapsdato(u: Utledning, x: UtkastAv<'kunnskapsdato'>)}
  {@const gjelder = x.gjelder}
  <Kunnskapsdato
    {kjernesak}
    {u}
    {gjelder}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => {
      tilKontroll({
        ...k,
        sendTekst: KUNNSKAPSDATO.sendTekst,
        tilbakeTil: KUNNSKAPSDATO.tilbakeTil,
        svarerPaa: brevMedUtsagn(u, gjelder),
        henvisning: BREVKONTROLL.viserTil,
        kvittering: KUNNSKAPSDATO.kvittering(
          k.kommando.klar_over_utgiftene as string,
          !sakenErAapen(u)
        ),
        utkast: x.id,
      });
    }}
  />
{/snippet}

{#snippet varselbytte(u: Utledning, x: UtkastAv<'varselbytte'>)}
  {#if kravposteneMedVarselet(u, x.gjelder).length}
    <Kravvarselbytte
      {kjernesak}
      {u}
      tittel={skjematittel(x)}
      gjelder={x.gjelder}
      bind:valg={x.valg}
      onforkast={() => forkast(x)}
      onbrevkontroll={(k) => {
        tilKontroll({
          ...k,
          sendTekst: VARSELBYTTE_I_KRAVET.sendTekst,
          tilbakeTil: VARSELBYTTE_I_KRAVET.tilbakeTil,
          svarerPaa: brevet(u, u.spor.vederlag.gjeldendeKrav!.dokument),
          henvisning: BREVKONTROLL.viserTil,
          utkast: x.id,
        });
      }}
    />
  {:else}
    <Varselbytte
      {kjernesak}
      {u}
      tittel={skjematittel(x)}
      gjelder={x.gjelder}
      bind:valg={x.valg}
      onforkast={() => forkast(x)}
      onbrevkontroll={(k) => {
        tilKontroll({
          ...k,
          sendTekst: VARSELBYTTE.sendTekst,
          tilbakeTil: VARSELBYTTE.tilbakeTil,
          svarerPaa: brevet(u, u.spor.forhold.gjeldendeKrav!.dokument),
          henvisning: BREVKONTROLL.viserTil,
          utkast: x.id,
        });
      }}
    />
  {/if}
{/snippet}

{#snippet varselhenvisning(u: Utledning, x: UtkastAv<'varselhenvisning'>)}
  {#if erKravspor(x.spor)}
    <Varselhenvisning
      {kjernesak}
      {u}
      spor={x.spor}
      tittel={skjematittel(x)}
      bind:valg={x.valg}
      onforkast={() => forkast(x)}
      onbrevkontroll={(k) => {
        tilKontroll({
          ...k,
          sendTekst: VARSELHENVISNING.sendTekst,
          tilbakeTil: VARSELHENVISNING.tilbakeTil,
          svarerPaa: brevet(u, u.spor[x.spor].gjeldendeKrav!.dokument),
          henvisning: BREVKONTROLL.viserTil,
          utkast: x.id,
        });
      }}
    />
  {/if}
{/snippet}

{#snippet varselretting(u: Utledning, x: UtkastAv<'varselretting'>)}
  <Varselretting
    {kjernesak}
    {u}
    tittel={skjematittel(x)}
    gjelder={x.gjelder}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => {
      tilKontroll({
        ...k,
        sendTekst: VARSELRETTING.sendTekst,
        tilbakeTil: VARSELRETTING.tilbakeTil,
        svarerPaa: varseletIBrevet(u, x.gjelder)!.paaberopelsen.brev as Brevet,
        henvisning: BREVKONTROLL.viserTil,
        kvittering: VARSELRETTING.kvittering(x.valg.dato, !sakenErAapen(u)),
        utkast: x.id,
      });
    }}
  />
{/snippet}

{#snippet nyversjon(u: Utledning, x: UtkastAv<'nyversjon'>)}
  <Paaberopelsesversjon
    {kjernesak}
    grense={vedleggene.grense(x.id)}
    {u}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => {
      const svaret = brev.find((b) => b.id === u.spor.forhold.gjeldendeSvar?.dokument);
      const kravet = brev.find((b) => b.id === u.spor.forhold.gjeldendeKrav?.dokument);
      tilKontroll({
        ...k,
        sendTekst: NYVERSJON.sendTekst,
        tilbakeTil: NYVERSJON.tilbakeTil,
        svarerPaa: svaret ?? null,
        henvisning: BREVKONTROLL.viserTil,
        relasjoner: [
          ...(kravet ? [forrigeBrev(NYVERSJON.forrigeBrevet(kravet), kravet)] : []),
          ...(svaret ? [{ hva: BREVKONTROLL.viserTil, brev: NYVERSJON.viserTilBrev(svaret) }] : []),
        ],
        kvittering: NYVERSJON.kvittering,
        utkast: x.id,
      });
    }}
  />
{/snippet}

{#snippet paaberopelse(u: Utledning, x: UtkastAv<'paaberopelse'>)}
  <NySak
    bind:skjema={x.valg}
    onavbrutt={() => forkast(x)}
    vedleggForNySak={vedleggene.grense(x.id)}
    saken={{
      kjernesak,
      u,
      onbrevkontroll: (k) => {
        tilKontroll({
          ...k,
          sendTekst: NYSAK.sendTekst,
          tilbakeTil: NYSAK.tilbakeTil,
          svarerPaa: null,
          kvittering: NYSAK.kvittering,
          utkast: x.id,
        });
      },
    }}
  />
{/snippet}

{#snippet sendtBrev(b: Brevet)}
  <Brevpanel brev={b} journal={kjernesak.journal} iRaden />
{/snippet}

{#snippet korrespondanse(u: Utledning, x: UtkastAv<'korrespondanse'>)}
  <Korrespondanseskjema
    {kjernesak}
    grense={vedleggene.grense(x.id)}
    {u}
    spor={x.spor}
    bind:valg={x.valg}
    onlagttil={() => lagtTilKvittering(x)}
    onavbryt={() => {
      fjern(x);
      tilbakeTil(null);
    }}
  />
{/snippet}

{#snippet innlegg(u: Utledning, x: UtkastAv<'innlegg'>)}
  <Innlegg
    {kjernesak}
    grense={vedleggene.grense(x.id)}
    {u}
    spor={valgt}
    bind:valg={x.valg}
    virkninger={(b) => innleggetsVirkning(b).virkninger}
    onforkast={() => forkast(x)}
    onbrevkontroll={({ viserTil, ...k }) => {
      tilKontroll({
        ...k,
        sendTekst: INNLEGGET.sendTil(kjernesak.part === 'TE' ? 'BH' : 'TE'),
        tilbakeTil: INNLEGGET.tilbakeTil,
        svarerPaa: viserTil,
        henvisning: BREVKONTROLL.viserTil,
        kvittering: innleggetsVirkning(viserTil).kvittering,
        utkast: x.id,
      });
    }}
  />
{/snippet}

{#snippet vederlagskrav(u: Utledning, x: UtkastAv<'vederlagskrav'>)}
  <Vederlagskrav
    {kjernesak}
    {u}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => tilKravkontroll(x, k)}
    onkunnskapsdato={(gjelder) => aapneFor('kunnskapsdato', gjelder)}
  />
{/snippet}

{#snippet vederlagsvarselet(u: Utledning, x: UtkastAv<'vederlagsvarsel'>)}
  <Vederlagsvarsel
    {kjernesak}
    {u}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => tilKravkontroll(x, k)}
  />
{/snippet}

{#snippet fristkrav(u: Utledning, x: UtkastAv<'fristkrav'>)}
  <!-- Feilene i varselet alene følger ikke med til kravet. -->
  {#key x.valg?.hva ?? 'krav'}
    <Fristkrav
      {kjernesak}
      {u}
      {sakslenke}
      ontilSporet={tilSporet}
      bind:valg={x.valg}
      onforkast={() => forkastUtkastet(x)}
      onbrevkontroll={(k) => tilKravkontroll(x, k)}
    />
  {/key}
{/snippet}

{#snippet foresporsel(u: Utledning, x: UtkastAv<'foresporsel'>)}
  <Foresporselsskjema
    {kjernesak}
    {u}
    tittel={skjematittel(x)}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => {
      // Forespørselen svarer ikke på et brev (U-2 i BF-47).
      tilKontroll({
        ...k,
        sendTekst: BREVKONTROLL.sendSvaret,
        tilbakeTil: 'utkastet',
        svarerPaa: null,
        utkast: x.id,
      });
    }}
  />
{/snippet}

{#snippet forholdssvar(u: Utledning, x: UtkastAv<'forholdssvar'>)}
  <Forholdssvar
    {kjernesak}
    {u}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => tilSvarkontroll(x, k)}
  />
{/snippet}

{#snippet vederlagssvar(u: Utledning, x: UtkastAv<'vederlagssvar'>)}
  <Vederlagssvar
    {kjernesak}
    {u}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => tilSvarkontroll(x, k)}
    onforholdet={tilForholdet}
  />
{/snippet}

{#snippet fristsvar(u: Utledning, x: UtkastAv<'fristsvar'>)}
  <Fristsvar
    {kjernesak}
    {u}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => tilSvarkontroll(x, k)}
    onforholdet={tilForholdet}
  />
{/snippet}

{#snippet varselbrevsvar(u: Utledning, x: UtkastAv<'varselbrevsvar'>)}
  {@const varslene = varsleneIBrevet(u, kjernesak.tilbudte, x.gjelder)}
  {#if varslene}
    <Varselbrevsvar
      {kjernesak}
      {u}
      {varslene}
      bind:valg={x.valg}
      onforkast={() => forkast(x)}
      onbrevkontroll={(k) => tilSvarkontroll(x, k)}
      onforholdet={tilForholdet}
    />
  {/if}
{/snippet}

{#snippet varselsvar(u: Utledning, x: UtkastAv<'varselsvar'>)}
  {@const varselet = varseletSvaretPaa(u, x.gjelder, x.valg.hjemmel)}
  {#if varselet}
    <Varselsvar
      {kjernesak}
      {u}
      {varselet}
      bind:valg={x.valg}
      onforkast={() => forkast(x)}
      onbrevkontroll={(k) => tilSvarkontroll(x, k)}
      onforholdet={tilForholdet}
      nyttSvarPaaKravet={kjernesak.handlinger.includes('revidere:vederlag')
        ? () => aapne('revidere:vederlag')
        : null}
    />
  {/if}
{/snippet}

{#snippet godkjenningskortene()}
  <div
    class="godkjenningen"
    role="group"
    aria-label={GODKJENNINGEN.omBrevet}
    tabindex="-1"
    bind:this={kortflate}
  >
    {#if godkjenning?.feilet}
      <Melding art="info" ikon>
        <p>{GODKJENNINGEN.kunneIkkeHentes}</p>
        <Knapp variant="lenke" onclick={() => godkjenning?.hent()}>{SAKEN.proevIgjen}</Knapp>
      </Melding>
    {/if}
    {#each kortene as p (p.pakke_id)}
      {@const x = utkastetTil(p)}
      <Godkjenningskort
        pakke={p}
        u={u!}
        svaret={svaretISaken(kjernesak, p)}
        lenken={godkjenning!.lenken(p.pakke_id)}
        kontraktAktiv={kjernesak.kontraktAktiv}
        tarTilbake={tarTilbake === p.pakke_id}
        ontatilbake={() => taTilbake(p)}
        onutkastet={x ? () => aapneFramlagt(x) : null}
        onnygodkjenner={() => velgNyGodkjenner(p)}
      />
    {/each}
  </div>
{/snippet}

{#snippet godkjenningshistorikken()}
  <Godkjenningshistorikk pakker={pakkene} />
{/snippet}

{#snippet utkastkortene()}
  {#each utkasterekka as utkast (utkast.id)}
    <section class="utkastkort" aria-label={SAKEN.utkast}>
      <h2 id={`${uid}-utkast-${utkast.id}`}>{utkasttittel(utkast)}</h2>
      <Knapp
        variant={kanAapnes(utkast) ? 'primaer' : 'sekundaer'}
        aria-describedby={`${uid}-utkast-${utkast.id}`}
        onclick={() => aapneUtkast(utkast)}
        >{kanAapnes(utkast) ? SAKEN.fortsettUtkastet : USENDT.se}</Knapp
      >
    </section>
  {/each}
{/snippet}

<!-- «Knyttet til» i saksomslaget, som i `grunnlagsoversikt-v2.html` (#3000). -->
{#snippet knytninger(
  rader: readonly (Sakskortet & Partial<Knytning>)[],
  overskrift: string,
  tom: string | null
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
              {#each r.linjer ?? [] as linje (linje)}<span class="knyttet-relasjon">{linje}</span
                >{/each}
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

<!-- Prikken for uleste i fanene. Plassen står også uten uleste, så fanenavnet og streken under
     står stille når brevet leses (#2992, oppdragsgiver 15.12). -->
{#snippet ulestprikk(antall: number)}
  <span class="ulestprikk" class:synlig={antall > 0} aria-hidden="true"></span>{#if antall}<span
      class="visually-hidden">{SAKEN.skilleForSkjermleseren}{TRAADEN.antallUleste(antall)}</span
    >{/if}
{/snippet}

{#snippet sporraden()}
  <nav class="sporrad" aria-label={SAKEN.sporene}>
    {#each SPORGRUPPENE.flatMap((g) => g.spor) as s (s)}
      {@const l = linjer![s]}
      <button
        type="button"
        aria-current={valgt === s ? 'page' : undefined}
        aria-disabled={sendes() ? 'true' : undefined}
        onclick={() => velgSpor(s)}
        ><span class="fanehode"
          ><span class="fanenavn" data-navn={s === 'forhold' ? TRAADEN.sporet.forhold : SPORNAVN[s]}
            >{s === 'forhold' ? TRAADEN.sporet.forhold : SPORNAVN[s]}</span
          >
          {@render ulestprikk(l.uleste)}</span
        >
        {#if l.utkast}<span class="merke-utkast" class:skjult={valgt === s}>{SAKEN.utkast}</span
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
  sporrad={!nySak && u && kjernesak.saksbilde && linjer ? sporraden : undefined}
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
    <Saksomslag
      {kjernesak}
      skjemaet={nySak ? iSkjemaet : null}
      {linjer}
      {valgt}
      sendes={sendes()}
      kontrakt={kontrakten}
      {sakskode}
      {saksliste}
      onvelg={velgSpor}
    />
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
            art={melding.art === 'endret' ? 'info' : melding.art === 'feil' ? 'feil' : 'kvittering'}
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
      {#if arbeid.art === 'kontroll' || (aapent && (usendt || aapent.art !== 'korrespondanse'))}
        {@const kontroll = arbeid.art === 'kontroll' ? arbeid : null}
        <p class="tilbake" style:visibility={sendes() ? 'hidden' : undefined}>
          <Tilbakelenke
            href={page.url?.href ?? '#'}
            onclick={(e) => {
              e.preventDefault();
              kjernesak.fjernFeil();
              tilbakeTil(kontroll?.utkast ?? null);
            }}>{BREVKONTROLL.tilbake(kontroll?.tilbakeTil ?? SAKSDELEN[valgt])}</Tilbakelenke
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
              knyttedeIder.length ? null : ENDRINGSORDREN.ingenSaker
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
        <Brevkontroll
          {...k}
          {kjernesak}
          lesBrevet={sendtBrev}
          visTilbake={false}
          ontilbake={() => tilbakeTil(k.utkast)}
          onsending={(paagaar) => {
            brevetSendes = paagaar;
            if (paagaar) melding = null;
          }}
          onsendt={() => sendt(k)}
          onavvist={(avvist) => byggPaaNytt(k, avvist)}
          utdatert={k.versjon !== kjernesak.versjon}
          framlegging={k.tilGodkjenning ? framleggingen(k) : null}
        />
      {:else if aapent && venter(aapent)}
        {@render godkjenningskortene()}
      {:else if aktivt}
        <!-- Nøkkelen er utkastet, så en opplasting som blir ferdig etterpå, havner i utkastet den ble valgt i. -->
        {#each [aktivt] as x (x.id)}
          {@const sending = utenSvar.includes(x.id) ? uavklarte(x)[0] : undefined}
          {#if sending}
            <Brevkontroll
              {...brevetUtenSvar(x, sending)}
              gjenopptar
              visTilbake={false}
              ontilbake={() => {}}
              onsendt={() => {}}
            />
          {:else}
            <div class="skjemaet" inert={erLaast(x)}>
              {@render (skjemaene[x.art] as Skjema<Skjemaart>).skjema(u, x)}
            </div>
          {/if}
        {/each}
      {:else if usendt}
        <Usendtutkast
          tittel={utkasttittel(usendt.x)}
          forklaring={usendt.forklaring}
          tekstene={tekstene(usendt.x.valg)}
          bind:element={usendtFlate}
          onforkast={foreldet ? undefined : () => forkastUtkastet(usendt.x)}
        />
      {:else}
        <!-- Resultat 4 i #3000 og U-10 i BF-06: sidene i KOE-saken viser endringsordren som
             omfatter saken, også sidene for vederlaget og fristen. -->
        {#if knyttetTil.length}
          {@render knytninger(knyttetTil, ENDRINGSORDREN.knyttetTil, null)}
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
            {endringsordren}
            onkorriger={(gjelder) => aapneFor('korrigering', gjelder)}
            onkunnskapsdato={(gjelder) => aapneFor('kunnskapsdato', gjelder)}
            oninnlegg={innleggOm}
            skjemaene={skjemanoeklene}
            utkast={harUtkast(valgt) ? utkastkortene : undefined}
            godkjenning={kortene.length || godkjenning?.feilet ? godkjenningskortene : undefined}
            venterISpor={sporeneSomVenter(pakkene)}
            historikk={pakkene.length ? godkjenningshistorikken : undefined}
            onvelg={(n) => {
              melding = null;
              aapne(n);
            }}
            onpaanytt={(b) => {
              melding = null;
              leggTilPaaNytt(u, b);
            }}
            onikkeisaken={rettBort}
            onakseptbrev={(k) => {
              const svaret = brev.find((b) => b.id === saken!.spor[valgt].gjeldendeSvar?.dokument);
              tilKontroll({
                ...k,
                sendTekst: BREVKONTROLL.sendAksepten,
                tilbakeTil: 'saken',
                svarerPaa: svaret ?? null,
                utkast: null,
              });
            }}
            ontrekkbrev={(k) => {
              // Trekket viser til det gjeldende kravet i sporet det trekker (KA-U22).
              const kravet = brev.find((b) => b.id === saken!.spor[valgt].gjeldendeKrav?.dokument);
              tilKontroll({
                ...k,
                sendTekst: BREVKONTROLL.sendAksepten,
                tilbakeTil: 'saken',
                svarerPaa: kravet ?? null,
                henvisning: BREVKONTROLL.viserTil,
                utkast: null,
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
  .skjemaet {
    display: contents;
  }
  .kode {
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;
  }
  .knyttet {
    margin-bottom: var(--spacing-5);
  }
  @media (max-width: 860px) {
    .kode {
      font-size: 14px;
      font-weight: 500;
    }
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
  .godkjenningen:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 4px;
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
  /* Bredden på midtpanelet følger kolonnene i Arbeidsflate og Brevkontroll (system.md,
     «Meldinger over arbeidet», #3313). */
  .melding,
  .arbeid > .knyttet {
    max-width: var(--midtpanel, 100%);
  }
  .melding {
    margin-bottom: var(--spacing-4);
  }
  /* Uten Arbeidsflate står meldingen rett på bakgrunnen, som i brevkontrollen. */
  .arbeid:not(:has(:global(.sporlesing), :global(.skjemaflate))) > :is(.melding, :global(.usendt)) {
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
  @media (max-width: 560px) {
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
