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
    IKKE_SENDT,
    type Kjernesakkontekst,
    type Ventende,
    slikDenVises,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import {
    ENDRINGSORDRE,
    VARSELSPOR,
    type Krav,
    type Part,
    type Spor,
    type Svar,
  } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Betegnelse } from '#kjerne/utledning/visning.ts';
  import { page } from '$app/state';
  import { Pencil } from 'lucide-svelte';
  import { arbeidshistorikk } from './arbeidshistorikk.svelte';
  import { onDestroy, tick, untrack, type Snippet } from 'svelte';
  import { medietreff } from './medie.svelte';
  import { fokuser, fokusErTapt } from './mangler';
  import { brevTilKontrollen } from './sendeflyt.svelte';
  import {
    KRAVTITTEL,
    SVARTITTEL,
    SVARTITTEL_PAA_VARSELET,
    UTSAGNSTITTEL,
    korrigeringstittel,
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
  import Melding from './Melding.svelte';
  import Sporlesing from './Sporlesing.svelte';
  import Usendtutkast from './Usendtutkast.svelte';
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
    skrevet,
    svaretLagtTilErstatter,
    tomKorrespondanse,
    tomtLagtTil,
    utenSkjemaet,
    type Lagttilvalg,
  } from './korrespondansen';
  import { erTomtPaaberopelsesskjema, tomtPaaberopelsesskjema, vedleggskart } from './nysak';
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
  import { eldreKrav } from '#lib/kjernesak/eldrekrav.ts';
  import { oppdatertFristkrav, oppdatertVederlagskrav } from './oppdatertkrav';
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
    type Sending,
    type Skjemaart,
    type Utkast,
    type UtkastAv,
    type Utkastvalg,
  } from './utkastene';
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
    USENDT,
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
    utkastlager,
  }: {
    kjernesak: Kjernesakkontekst;
    /** Lageret for utkastene i nettleseren (#3465). Uten det står de bare i den åpne siden. */
    utkastlager?: (part: Part) => Utkastlager<Utkast> | null;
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
    /** Utkastet brevet er laget av, eller `null` når det ikke har noe skjema. */
    utkast: string | null;
    /** Sakens versjon da brevkontrollen ble åpnet. */
    versjon: number | null;
    /** Vedleggene kommandoen viser til, som kjernen trenger for brevet (VS-U53). */
    vedlegg?: ReadonlyMap<string, { vedlegg_id: string; filnavn: string; innhold_sha256: string }>;
  };
  type Kravspor = Exclude<Spor, 'forhold'>;
  type Arbeid = { art: 'les' } | { art: 'utkast'; id: string } | ({ art: 'kontroll' } & Kontroll);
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
    arbeid = sendesEller(neste);
    melding = null;
    lukkKvittering();
    if (arbeid.art === 'utkast') void fokuserOverskriften();
  });
  const LES = { art: 'les' } as const;
  const utkastet = (id: string | null) => utkastene.find((x) => x.id === id);
  const tilUtkastet = (id: string | null): Arbeid =>
    utkastet(id) ? { art: 'utkast', id: id! } : LES;
  /** Historikken viser til utkastet, og har aldri brevet (#3352). */
  const iHistorikken = (a: Arbeid) => (a.art === 'kontroll' ? tilUtkastet(a.utkast) : a);

  /** Brevkontrollen for brevet som sendes nå. */
  let sendes = $state.raw<Kontroll | null>(null);
  /** Korrespondansen har ikke noe brev, så skjemaet står, uten å kunne endres, mens den legges til. */
  let leggesTil = $state.raw<{ id: string; fra: Arbeid } | null>(null);
  /** Utkastet som sendes, og sendingen før denne, når utfallet av den heller ikke er kjent. */
  let sendingen: { id: string; foer?: Sending } | null = null;
  $effect.pre(() => {
    const { sender } = kjernesak;
    untrack(() => {
      if (sender) {
        leggesTil = sendes || !aapent ? null : { id: aapent.id, fra: arbeid };
        // Brevet kan bli lagret uten at svaret kommer fram, også når siden lastes på nytt imens.
        const x = utkastet(sendes ? sendes.utkast : (leggesTil?.id ?? null));
        const { forsoeket } = kjernesak;
        if (x && forsoeket) {
          sendingen = { id: x.id, foer: x.sendes };
          x.sendes = { forsoek: forsoeket, valg: valgeneI(x) };
        }
        return;
      }
      // Serveren avviste sendingen. Utfallet av den før kan fortsatt være ukjent.
      const avvist = sendingen && kjernesak.feil && !kjernesak.usikkertUtfall;
      const x = avvist ? utkastet(sendingen!.id) : undefined;
      if (x) x.sendes = sendingen!.foer;
      sendingen = null;
      // Har parten gått ut av skjemaet, står feilen på siden, som for et brev.
      if (kjernesak.feil && leggesTil && leggesTil.fra !== arbeid) {
        melding = { tekst: kjernesak.feil, art: 'feil' };
        void tick().then(() => {
          if (fokusErTapt()) meldingen?.focus();
        });
      }
      leggesTil = null;
    });
  });
  /** Utkastet kan ikke endres før det er sendt eller lagt til (svaret 24.12 i #3344). */
  const erLaast = (x: Utkast) =>
    x.id === sendes?.utkast || x.id === leggesTil?.id || undersoekes.includes(x.id);
  /** Utkastene der serveren spørres om brevet er lagret. */
  let undersoekes = $state<string[]>([]);
  const sendesEller = (a: Arbeid): Arbeid =>
    sendes && a.art === 'utkast' && a.id === sendes.utkast ? { art: 'kontroll', ...sendes } : a;

  async function fokuserOverskriften() {
    await tick();
    arbeidsflate?.querySelector<HTMLElement>('form[aria-labelledby] h2[tabindex="-1"]')?.focus();
  }

  function tilArbeid(neste: Arbeid, s = valgt, erstatt = false) {
    const forrige = { spor: valgt, arbeid: iHistorikken(arbeid) };
    lukkKvittering();
    valgt = s;
    arbeid = sendesEller(neste);
    historikk.lagre(forrige, { spor: s, arbeid: iHistorikken(neste) }, erstatt);
    if (arbeid.art === 'utkast') void fokuserOverskriften();
  }

  function tilKontroll(k: Omit<Kontroll, 'versjon'>) {
    melding = null;
    // Er sendingen fra før siden ble lastet, ikke avklart, spørres det igjen før brevet sendes på nytt.
    const x = utkastet(k.utkast);
    if (x) oppdater(x);
    tilArbeid({ art: 'kontroll', versjon: kjernesak.versjon, ...k });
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
    vederlagsvarsel: (): Varslingsvalg => ({ rader: [], utenfor: null, nye: 0 }),
    fristkrav: (): Fristkravvalg | null => null,
    korrigering: (): Korrigeringsvalg => ({ dato: '', forklaring: '' }),
    kunnskapsdato: (): Korrigeringsvalg => ({ dato: '', forklaring: '' }),
    retting: (): Korrigeringsvalg => ({ dato: '', forklaring: '' }),
    nyversjon: (): Versjonsvalg => ({
      tekst: '',
      vedlegg: [],
      opplasting: { venter: [], feil: [] },
    }),
    paaberopelse: () => tomtPaaberopelsesskjema(),
    varselsvar: tomtVarselsvar,
    varslenesvar: tomtVarslenesvar,
    varselbrevsvar: (): Varselbrevvalg => ({}),
    innlegg: (): Innleggsvalg => nyttInnlegg(),
    korrespondanse: (): Lagttilvalg => tomtLagtTil(valgt),
  } satisfies { [A in Skjemaart]: () => Utkastvalg[A] };
  const svaretI = {
    forhold: 'forholdssvar',
    vederlag: 'vederlagssvar',
    frist: 'fristsvar',
  } as const satisfies Record<Spor, Art>;
  const kravetI = {
    vederlag: 'vederlagskrav',
    frist: 'fristkrav',
  } as const satisfies Record<Kravspor, Art>;
  type Svaret = Extract<Utkast, { art: (typeof svaretI)[Spor] }>;
  const erSvar = (x: Utkast): x is Svaret => x.art === svaretI[x.spor];
  const kategorien = (x: Utkast) => (erSvar(x) ? 'svar' : 'krav');
  /** `gjelder` for ny korrespondanse og et svar gitt før (U-2 i BF-49). Ellers er det ID-en til kravet
   * eller svaret korrespondansen endres for, eller til brevet som legges til på nytt (U-12). */
  const NY = 'ny';
  const SVARET_FOER = 'svaret-foer';
  const kanRegistrere = $derived(kjernesak.handlinger.includes('registrere_brev'));
  /** Det utkastet er, i forklaringen på at det ikke kan sendes. Ellers er det et brev. */
  const DET: Partial<Record<Art, keyof typeof USENDT.det>> = {
    forholdssvar: 'svar',
    vederlagssvar: 'svar',
    fristsvar: 'svar',
    varselsvar: 'svar',
    varslenesvar: 'svar',
    varselbrevsvar: 'svar',
    vederlagskrav: 'krav',
    fristkrav: 'krav',
    vederlagsvarsel: 'varsel',
    korrespondanse: 'korrespondanse',
  };
  // Ett i saken, på siden det sist ble åpnet fra.
  const I_SAKEN: readonly Art[] = ['innlegg', 'korrigering', 'kunnskapsdato', 'retting'];

  /** Det sist åpnede først. */
  let utkastene = $state<Utkast[]>([]);
  const finn = <A extends Art>(art: A, gjelder = '', s = valgt) =>
    utkastene.find(
      (x) =>
        x.art === art &&
        x.gjelder === gjelder &&
        !x.lagtTil &&
        (x.spor === s || I_SAKEN.includes(art))
    ) as UtkastAv<A> | undefined;
  const lagtTilI = (s: Spor) => utkastene.find((x) => x.spor === s && x.lagtTil);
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
  /** Utkastet er sendt, lagt til eller forkastet. Korrespondansen som endres, følger det. */
  function fjern(x: Utkast) {
    const endringen = finn('korrespondanse', x.id, x.spor);
    utkastene = utkastene.filter((y) => y.id !== x.id && y.id !== endringen?.id);
    for (const y of [x, endringen]) {
      if (!y) continue;
      vedleggene.forkast(y.id);
      lager?.fjern(y.id);
    }
  }
  const aapent = $derived(arbeid.art === 'utkast' ? (utkastet(arbeid.id) ?? null) : null);
  let usendtFlate = $state<HTMLElement | null>(null);
  /** Kjernen tilbyr svaret på varselet `gjelder` eller et nytt svar på det (VS-U77 punkt 33). */
  const kanSvarePaaVarselet = (gjelder: string) =>
    kjernesak.handlinger.includes(`svare:${gjelder}`) ||
    kjernesak.handlinger.includes(`revidere:${gjelder}`);
  /** Kjernen tilbyr et varsel i vederlaget, sendt herfra eller registrert (`kanVarsle`). */
  const kanVarsleIVederlaget = $derived(
    Object.values(kanVarsle(kjernesak.handlinger)).some(Boolean)
  );
  /** Et utkast som ikke kan sendes lenger, står til parten forkaster det, når noe er valgt i det. */
  const staar = (x: Utkast) =>
    kanAapnes(x) || (x.art === 'paaberopelse' ? !erTomtPaaberopelsesskjema(x.valg) : !!x.valg);
  const harUtkast = (s: Spor) => utkastene.some((x) => x.spor === s && staar(x));

  /** `endre` får utkastet i skjemaet handlingen gjelder, når det kan endres. */
  function aapneUtkast<X extends Utkast>(valgtUtkast: X, endre?: (x: X) => void) {
    if (!erLaast(valgtUtkast)) {
      endre?.(valgtUtkast);
      foelgSaken(valgtUtkast);
    }
    // Er korrespondansen ikke ferdig endret, fortsetter parten der.
    const x = (kanAapnes(valgtUtkast) && finn('korrespondanse', valgtUtkast.id)) || valgtUtkast;
    x.spor = valgt;
    utkastene = [x, ...utkastene.filter((y) => y.id !== x.id)];
    tilArbeid({ art: 'utkast', id: x.id });
  }

  /**
   * Utkastet følger svaret eller kravet som gjelder i sporet nå. Det parten har fylt ut, står
   * (svarene på spørsmål 52 og 53 i #1065).
   */
  function foelgSaken(x: Utkast) {
    if (!u) return;
    const uendret = x.sendes?.valg === valgeneI(x);
    if (erSvar(x)) oppdaterErstatter(x);
    const sendt = x.lagtTil?.korrespondanse.dato || null;
    if (x.art === 'vederlagssvar') foelgVederlagskravet(x.valg, u, sendt);
    if (x.art === 'fristsvar') foelgFristkravet(x.valg, u, sendt);
    if (x.art === 'vederlagskrav' && x.valg)
      x.valg = oppdatertVederlagskrav(
        x.valg,
        u,
        eldreKrav(u, 'vederlag', x.lagtTil?.korrespondanse.dato)
      );
    if (x.art === 'fristkrav' && x.valg)
      x.valg = oppdatertFristkrav(x.valg, u, eldreKrav(u, 'frist', x.lagtTil?.korrespondanse.dato));
    // Tilpasningen er ikke noe parten har endret i brevet som er sendt.
    if (x.sendes && uendret) x.sendes.valg = valgeneI(x);
  }

  const vedleggene = utkastvedlegg(
    untrack(() => kjernesak),
    () => [utkastene, u?.journal]
  );

  /** Sporet svaret på varselet `gjelder` står i, eller `null` når det ikke er et slikt varsel. */
  const varselsporet = (gjelder: string) => {
    const h = u && hjemmelenForVarselet(u, gjelder);
    return h ? VARSELSPOR[h] : u && varsleneIVederlagskravet(u, gjelder) ? 'vederlag' : null;
  };

  function utkasttittel(x: Utkast) {
    const omtale = omtalen(x.art === 'korrespondanse' ? x.valg : x.lagtTil);
    if (!omtale) return skjematittel(x);
    return x.art === 'korrespondanse'
      ? LEGG_TIL.korrespondansetittel(skjematittel(x), omtale)
      : LEGG_TIL.utkasttittel(skjematittel(x), omtale);
  }
  /** Korrespondansen slik kortene og kvitteringene viser til den, når parten har fylt ut nok. */
  const omtalen = (v: Lagttilvalg | undefined) =>
    v?.avsender && v.korrespondanse.type && v.korrespondanse.dato
      ? omtalenAvKorrespondansen(v.avsender, v.korrespondanse.type, v.korrespondanse.dato)
      : null;
  function korrespondansetittelen(gjelder: string) {
    if (utkastet(gjelder)) return LEGG_TIL.endre;
    if (gjelder === SVARET_FOER) return FORHOLDSSVAR.leggTilSvar;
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
      case 'retting':
        return RETTING.utkastet((u && datorettingene(u, x.gjelder)?.det) ?? null);
      case 'nyversjon':
        return FORHOLDET.oppdater;
      case 'paaberopelse':
        return NYSAK.iSaken.tittel;
      case 'vederlagsvarsel':
        return x.valg.utenfor ? VEDERLAGSVARSEL.tittelRegistrert : VEDERLAGSVARSEL.tittel;
      case 'korrespondanse':
        return korrespondansetittelen(x.gjelder);
      case 'innlegg':
        return x.valg.tittel.trim() || INNLEGGET.tittel;
      case 'varselbrevsvar': {
        const brevet = u && brevMedUtsagn(u, x.gjelder);
        return brevet ? VARSELSVARET.svarPaaVarsleneI(brevet) : USENDT.svarPaaVarselet;
      }
      case 'varslenesvar': {
        const varslene = u && varsleneIVederlagskravet(u, x.gjelder);
        return varslene
          ? VARSELSVARET.tittel(postenITittelen(x.valg, varslene.poster))
          : USENDT.svarPaaVarselet;
      }
      case 'varselsvar': {
        const h = u && hjemmelenForVarselet(u, x.gjelder);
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

  function aapneKorrespondansen(gjelder: string, valg: Partial<Lagttilvalg> = {}) {
    // Et utkast som er i gang, står.
    aapneUtkast(
      finn('korrespondanse', gjelder) ??
        nytt('korrespondanse', { gjelder, valg: { ...tomtLagtTil(valgt), ...valg } })
    );
  }

  /** Brevkontrollen for BHs svar på det gjeldende kravet, eller på varselet som står alene (VS-U79). */
  function tilSvarkontroll(x: Utkast, k: TilBrevkontrollen) {
    const kravet = saken?.spor[x.spor].gjeldendeKrav?.dokument;
    tilKontroll({
      ...k,
      sendTekst: BREVKONTROLL.sendSvaret,
      tilbakeTil: 'utkastet',
      svarerPaa:
        (erSvar(x) ? brev.find((b) => b.id === kravet) : u && brevMedUtsagn(u, x.gjelder)) ?? null,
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
    x: Extract<Utkast, { art: (typeof kravetI)[Kravspor] | 'vederlagsvarsel' }>,
    k: TilBrevkontrollen & Pick<Kontroll, 'vedlegg'>
  ) {
    const s = x.spor;
    const brevetMed = (y: Krav | Svar | null | undefined) =>
      x.art === 'vederlagsvarsel' ? undefined : brev.find((b) => b.id === y?.dokument);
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

  function sendingenStarter(k: Kontroll) {
    sendes = k;
    const foer = utkastet(k.utkast)?.sendes?.forsoek;
    if (foer?.versjon === kjernesak.versjon) kjernesak.gjenoppta(foer);
  }

  /** Feilet sendingen, står feilen i brevkontrollen. Har parten gått ut av den, står den på siden. */
  function sendingenErFerdig(k: Kontroll) {
    sendes = null;
    const iBrevet = arbeid.art === 'kontroll' && arbeid.kommando === k.kommando;
    if (kjernesak.feil && !iBrevet) melding = { tekst: kjernesak.feil, art: 'feil' };
  }

  function brevetErSendt(x: Utkast, type: unknown) {
    // Utkastet kan ha byttet mellom kravet og varselet siden brevkontrollen ble åpnet.
    if (x.art === 'fristkrav' && type === 'send_varsel') etterFristvarselet(x);
    else fjern(x);
  }

  /**
   * Utkastet følger saken. Er saken endret etter en sending uten kjent utfall, spørres serveren først.
   * I siden der utfallet er usikkert, står utkastet til «Prøv igjen» har fått svar (#3466).
   */
  function oppdater(x: Utkast) {
    const { forsoek } = x.sendes ?? {};
    if (!u || !forsoek || kjernesak.usikkertUtfall || u.versjon <= forsoek.versjon)
      return foelgSaken(x);
    if (!undersoekes.includes(x.id)) void undersoek(x.id, forsoek);
  }
  async function undersoek(id: string, forsoek: Ventende) {
    undersoekes.push(id);
    const erSendt = await kjernesak.erSendt(forsoek);
    undersoekes = undersoekes.filter((y) => y !== id);
    const x = utkastet(id);
    if (!x?.sendes) return;
    if (erSendt === null) return foelgSaken(x);
    const uendret = valgeneI(x) === x.sendes.valg;
    x.sendes = undefined;
    if (!erSendt || !uendret) return foelgSaken(x);
    const aapnet = aapneId === id;
    brevetErSendt(x, forsoek.kommando.type);
    if (!aapnet) return;
    tilArbeid(LES, valgt, true);
    melding = { tekst: MOTTATT.sendtTil(kjernesak.part === 'TE' ? 'BH' : 'TE'), art: 'sendt' };
  }

  function sendt(k: Kontroll) {
    const x = utkastet(k.utkast);
    const fokusIKortet = !!document.activeElement?.closest('.utkastkort');
    if (x) brevetErSendt(x, k.kommando.type);
    const staarIBrevet = arbeid.art === 'kontroll' && arbeid.kommando === k.kommando;
    if (staarIBrevet) tilArbeid(LES, valgt, true);
    melding = {
      tekst: k.kvittering ?? MOTTATT.sendtTil(kjernesak.part === 'TE' ? 'BH' : 'TE'),
      art: 'sendt',
    };
    const id = kjernesak.sistSendteHendelse;
    if (staarIBrevet && u && id) kvittert = brevet(u, id);
    if (fokusIKortet)
      void tick().then(() => {
        if (fokusErTapt()) meldingen?.focus();
      });
  }

  /** Tilbake til saken med kvitteringen `tekst`, som får fokus. */
  async function tilSaken(tekst: string, art: 'sendt' | 'forkastet') {
    tilArbeid({ art: 'les' }, valgt, true);
    melding = { tekst, art };
    await fokuser(() => meldingen);
  }

  function forkast(x: Utkast) {
    fjern(x);
    const omtale = omtalen(x.lagtTil);
    if (omtale) return forkastetISporet(LEGG_TIL.forkastet(kategorien(x), omtale));
    if (x.lagtTil) return forkastetISporet(MOTTATT.forkastet);
    if (x.art === 'vederlagsvarsel') return forkastetISporet(MOTTATT.varseletForkastet);
    if (x.art === 'vederlagskrav' || x.art === 'fristkrav')
      return forkastetISporet(MOTTATT.kravetForkastet);
    return forkastetISporet(erSvar(x) ? MOTTATT.svaretForkastet : MOTTATT.forkastet);
  }
  /** Når et annet utkast står i sporet, sier meldingen hvilket som er forkastet, og hva som legges til. */
  function forkastetISporet(tekst: string) {
    const x = lagtTilI(valgt);
    const omtale = omtalen(x?.lagtTil);
    const staar = x && omtale ? ` ${LEGG_TIL.staar(kategorien(x), omtale)}` : '';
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
      tilArbeid(tilUtkastet(k.utkast), valgt, true);
      melding = { tekst: usendt ? IKKE_SENDT : MOTTATT.sakenEndret, art: 'endret' };
      await fokuser(() => meldingen);
      return;
    }
    const { brevet } = brevTilKontrollen(kjernesak, k.kommando, k.vedlegg);
    if (!brevet) return;
    // LV-U2.
    tilArbeid({ ...arbeid, ...brevet }, valgt, true);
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
      vises: (x) =>
        noekler.some((n) => kjernesak.handlinger.includes(n)) ||
        // Kjernen avviser et svar på en trukket påberopelse (`KRAV_TRUKKET`, #2104).
        (!!x.lagtTil && kanRegistrere && !!u?.spor[spor].gjeldendeKrav && !erTrukket(u, 'forhold')),
    };
  }
  /** Skjemaet for en dato, som gjelder ett varsel, krav eller opplysning. */
  function aapneFor(art: 'korrigering' | 'kunnskapsdato' | 'retting', gjelder: string) {
    melding = null;
    aapneUtkast(finn(art, gjelder) ?? nytt(art, { gjelder }));
  }
  const varselsvaret = (x: { spor: Spor; gjelder: string }) =>
    x.spor === varselsporet(x.gjelder) && kanSvarePaaVarselet(x.gjelder);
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
    retting: {
      noekler: [],
      vises: (x) => kjernesak.handlinger.includes(`rette_datoen:${x.gjelder}`),
      skjema: retting,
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
        'varsle:vederlag',
        'varsle:34.1.3',
        'varsle:34.3.3',
        'varsle:34.4',
      ],
      aapne: (n) => {
        const [type, hjemmel] = fraHandlingsnoekkel(n);
        aapneVederlagsvarselet(hjemmel, type === 'varsle');
      },
      vises: () => kanVarsleIVederlaget,
      skjema: vederlagsvarselet,
    },
    fristkrav: {
      // U-13: varselet etter punkt 33.4 alene, i skjemaet for kravet (BF-20 steg 4).
      noekler: ['krav:frist', 'sende_varsel:frist', 'varsle:frist'],
      aapne: (n) =>
        n === 'krav:frist' ? fristskjema('krav') : fristskjema('varsel', n === 'varsle:frist'),
      vises: (x) => fristskjemaTilbudt(x),
      skjema: fristkrav,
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
        const gjelder = kjernesak.tilbudte.find((h) => h.noekkel === n)!.gjelder!;
        // M-5 i BF-37: varslene i et brev med flere varsler besvares i ett svar.
        const foerste = (u && varsleneIBrevet(u, kjernesak.tilbudte, gjelder))?.[0]?.id;
        // VS-U96 punkt 38: svaret bare på varslene i vederlagskravet `gjelder`.
        const art = foerste
          ? 'varselbrevsvar'
          : u && varsleneIVederlagskravet(u, gjelder)
            ? 'varslenesvar'
            : 'varselsvar';
        const det = foerste ?? gjelder;
        aapneUtkast((finn(art, det) ?? nytt(art, { gjelder: det })) as Utkast);
      },
      vises: varselsvaret,
      skjema: varselsvar,
    },
    varslenesvar: { noekler: [], vises: varselsvaret, skjema: varslenesvar },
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
  /** Utkastet i skjemaet eller brevkontrollen. */
  const aapneId = $derived(
    arbeid.art === 'utkast' ? arbeid.id : arbeid.art === 'kontroll' ? arbeid.utkast : null
  );
  /** Utkastene denne fanen har, og dem en annen fane har. Bare én fane om gangen endrer et utkast. */
  let mine = $state<string[]>([]);
  let andres = $state<string[]>([]);
  const uten = (liste: string[], id: string) => liste.filter((y) => y !== id);
  const lasterOpp = (x: Utkast) =>
    x.art === 'paaberopelse' || x.art === 'nyversjon' ? x.valg.opplasting.venter.length > 0 : false;
  const holdes = $derived(
    utkastene
      .filter((x) => {
        const korrespondansen = aapent?.art === 'korrespondanse' && aapent.gjelder === x.id;
        return x.id === aapneId || korrespondansen || erLaast(x) || lasterOpp(x);
      })
      .map((x) => x.id)
      .join(' ')
  );
  const lagre = () =>
    lager?.lagre(
      ($state.snapshot(utkastene.filter(skalLagres)) as Utkast[]).map(utenOpplasting),
      (id) => mine.includes(id)
    );
  /** Funksjonen som gir utkastet fra seg, for hvert utkast fanen har bedt om. */
  const laasene: Record<string, () => void> = {};
  $effect.pre(() => {
    const idene = holdes ? holdes.split(' ') : [];
    if (!lager) return;
    const l = lager;
    untrack(() => {
      const ferdige = Object.keys(laasene).filter((id) => !idene.includes(id));
      // Det som er endret nå, lagres før en annen fane kan få utkastet.
      if (ferdige.length) lagre();
      for (const id of ferdige) {
        laasene[id]!();
        delete laasene[id];
        mine = uten(mine, id);
        andres = uten(andres, id);
      }
      for (const id of idene) {
        laasene[id] ??= l.hold(id, (min) => {
          andres = min ? uten(andres, id) : [...andres, id];
          if (!min) return;
          const x = utkastet(id);
          const nyere = l.nyere(id);
          if (x && nyere) {
            Object.assign(x, nyere);
            oppdater(x);
          }
          mine = [...mine, id];
        });
      }
    });
  });
  onDestroy(() => Object.values(laasene).forEach((giFraSeg) => giFraSeg()));
  // Utkastene denne fanen ikke har åpne, følger de andre fanene.
  $effect(() =>
    lager?.foelg((id, utkast) => {
      const naa = utkastet(id);
      if (naa && (erLaast(naa) || (utkast && mine.includes(id)))) return;
      if (!utkast) {
        utkastene = utkastene.filter((x) => x.id !== id);
        return;
      }
      vedleggene.gjenoppta(utkast);
      if (naa) Object.assign(naa, utkast);
      else utkastene.push(utkast);
      oppdater(utkastet(id)!);
    })
  );
  $effect(() => lagre());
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
    void sendes;
    void leggesTil;
    untrack(() => {
      for (const x of [...utkastene]) if (!erLaast(x)) oppdater(x);
    });
  });
  /** Skjemaet for utkastet kan åpnes nå. Ellers viser siden hvorfor det ikke kan sendes. */
  function kanAapnes(x: Utkast) {
    return (
      x.art !== 'eldre' &&
      !andres.includes(x.id) &&
      (skjemaene[x.art] as Skjema<Skjemaart>).vises(x)
    );
  }
  const aktivt = $derived(
    aapent && kanAapnes(aapent) ? (aapent as Exclude<Utkast, { art: 'eldre' }>) : null
  );
  /** Partens egne utkast først, så korrespondansen og det som legges til fra den. */
  const utkasterekka = $derived.by(() => {
    const fraKorrespondanse = (x: Utkast) => x.art === 'korrespondanse' || !!x.lagtTil;
    const kort = utkastene.filter((x) => x.spor === valgt && staar(x));
    return [...kort.filter((x) => !fraKorrespondanse(x)), ...kort.filter(fraKorrespondanse)];
  });
  /** Fristutkastet har bare varselet etter punkt 33.4. Kravet TE har skrevet, står i det samme utkastet. */
  const bareVarselet = (x: Utkast): x is UtkastAv<'fristkrav'> =>
    x.art === 'fristkrav' && x.valg?.hva === 'varsel' && !x.lagtTil;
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
    if (avsluttetAvTe(u)) return T.avslagetGodtatt;
    return kjernesak.part === 'BH' && erTrukket(u, x.spor) ? T.kravetTrukket : T.endret;
  }
  const usendt = $derived(
    aapent && !aktivt && staar(aapent)
      ? {
          x: aapent,
          forklaring: andres.includes(aapent.id)
            ? USENDT.annenFane
            : USENDT.forklaring(
                aarsaken(aapent),
                USENDT.det[bareVarselet(aapent) ? 'varsel' : (DET[aapent.art] ?? 'brev')],
                !!aapent.lagtTil || aapent.art === 'korrespondanse'
              ),
        }
      : null
  );
  /**
   * Kravet eller svaret i korrespondansen fylles ut i skjemaet for det (OV-U80). Utkastet starter
   * uten partens eget, som står for seg (svaret på spørsmål 52 i #1065), så ingenting er forhåndsvalgt
   * fra det (U-7 i BF-49). Går parten tilbake til korrespondansen og videre, står det.
   */
  function videreFraKorrespondansen(k: UtkastAv<'korrespondanse'>, kategori: 'krav' | 'svar') {
    const s = k.spor;
    const art = kategori === 'svar' || s === 'forhold' ? svaretI[s] : kravetI[s];
    const lagtTil = $state.snapshot(k.valg) as Lagttilvalg;
    fjern(k);
    let x = lagtTilI(s);
    if (x?.art === art) x.lagtTil = lagtTil;
    else {
      if (x) fjern(x);
      x = nytt(art, { lagtTil }) as Utkast;
    }
    // Svarskjemaet byggherren kom fra, er ikke et påbegynt svar når det er tomt.
    const svaret = k.gjelder === SVARET_FOER && finn('forholdssvar');
    if (svaret && erTomtForholdssvar(svaret.valg)) fjern(svaret);
    aapneUtkast(x);
  }
  /**
   * Er byggherrens gjeldende svar et annet enn da svaret ble påbegynt, erstatter utkastet det når
   * kjernen tilbyr bare et nytt svar (HF-U29, OV-U98). Det byggherren har fylt ut, står.
   */
  function oppdaterErstatter({ lagtTil, valg, spor: s }: Svaret) {
    const kan = (h: 'svare' | 'revidere') => kjernesak.handlinger.includes(`${h}:${s}`);
    if (lagtTil && u)
      valg.erstatter = svaretLagtTilErstatter(kjernesak, u, s, lagtTil.korrespondanse.dato);
    else if (kan('revidere') && !kan('svare')) valg.erstatter = u?.spor[s].gjeldendeSvar?.id;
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
  function tilKorrespondansen(x: Utkast) {
    const valg = $state.snapshot(x.lagtTil) as Lagttilvalg;
    const k = finn('korrespondanse', x.id) ?? nytt('korrespondanse', { gjelder: x.id, valg });
    tilbakeTil(k.id);
  }
  /** Tilbake til skjemaet korrespondansen ble åpnet fra, uten å legge den til. */
  function avbrytKorrespondansen(k: Utkast) {
    fjern(k);
    tilbakeTil((utkastet(k.gjelder) ?? finn(svaretI[valgt]))?.id ?? null);
  }
  /**
   * U-9 i BF-49: korrespondansen kravet eller svaret i sporet legges til fra, lagt til som
   * dokumentasjon med merket «Skjemaet er ikke fylt ut» (D-12). Gir det som hindret, eller `null`.
   */
  async function leggTilUtenSkjemaet(x: Utkast): Promise<string | null> {
    const v = x.lagtTil!.korrespondanse;
    const hindring = await leggTilISaken(
      kjernesak,
      utenSkjemaet(v, x.spor, kategorien(x)),
      vedleggskart(v.vedlegg),
      LEGG_TIL.ikkeLagtTilFeil
    );
    if (!hindring) void lagtTilKvittering(x, LEGG_TIL.avbrudd.lagtTil);
    return hindring;
  }
  const lagtTilProps = (x: Utkast) => ({
    lagtTil: x.lagtTil?.korrespondanse ?? null,
    onendre: () => tilKorrespondansen(x),
    onavbrudd: () => leggTilUtenSkjemaet(x),
    onlagttil: () => lagtTilKvittering(x, LEGG_TIL.lagtTil[kategorien(x)]),
  });
  /** Kravet, svaret eller korrespondansen `x` er lagt til, sammen med det den er bundet til. */
  function lagtTilKvittering(x: Utkast, tekst: string) {
    const lagt = utkastet(x.gjelder) ?? x;
    const her = aapent?.id === x.id || aapent?.gjelder === lagt.id;
    fjern(lagt);
    // Et varsel TE ikke har fylt ut, kan ikke sendes når kravet er varselet.
    const eget = finn('fristkrav', '', 'frist');
    if (lagt.lagtTil && x.spor === 'frist' && eget?.valg?.hva === 'varsel' && !eget.valg.utenfor)
      if (!kjernesak.handlinger.includes('sende_varsel:frist')) etterFristvarselet(eget);
    // Har parten gått til noe annet imens, blir parten der og ser kvitteringen.
    if (her) return tilSaken(tekst, 'sendt');
    melding = { tekst, art: 'sendt' };
  }
  /**
   * Skjemaet for varslene i vederlaget alene (U-1 i BF-37), med en rad for `hjemmel` når skjemaet
   * ikke har varselet, og som registrering når `registrer` eller en registrering er påbegynt.
   * Utkastet er et annet enn utkastet til kravet, så hvert av dem står til det selv er sendt eller
   * forkastet (#3228).
   */
  function aapneVederlagsvarselet(hjemmel: Vederlagsvarselhjemmel, registrer: boolean) {
    aapneUtkast(finn('vederlagsvarsel') ?? nytt('vederlagsvarsel'), (x) => {
      if (!x.valg.rader.length) x.valg = startvarsling(hjemmel, registrer);
      const v = x.valg;
      v.utenfor = registrer ? (v.utenfor ?? tomKorrespondanse()) : skrevet(v.utenfor);
      // Varselet TE åpnet fra handlingene, får en rad når skjemaet ikke har det.
      const tilbudt = tilbudteHjemler(kjernesak.handlinger, v.utenfor !== null);
      if (
        !v.rader.some((r) => r.hjemmel === hjemmel) &&
        hjemlerForRaden(v, null, tilbudt).includes(hjemmel)
      )
        v.rader = [...v.rader, nyVarselrad(v, hjemmel)];
    });
  }

  /**
   * Varselet etter punkt 33.4 alene er sendt, registrert eller forkastet. Har TE skrevet i kravet,
   * står kravet som et eget utkast, som gis tilbake.
   */
  function etterFristvarselet(x: UtkastAv<'fristkrav'>, forkastet = false) {
    // Kravet kan være lagt til mens varselet sto.
    const v = x.valg && u ? oppdatertFristkrav(x.valg, u) : null;
    const kravet =
      v && u ? kravetEtterVarselet(v, u, forkastet ? (v.utenforIKravet ?? null) : null) : null;
    fjern(x);
    return kravet && nytt('fristkrav', { spor: 'frist', valg: kravet });
  }

  const forkastUtkastet = (x: Utkast) => (bareVarselet(x) ? forkastVarselet(x) : forkast(x));

  /** Varselet er forkastet. TE kommer tilbake til kravet når utkastet til det står (#3223). */
  async function forkastVarselet(x: UtkastAv<'fristkrav'>) {
    const kravet = etterFristvarselet(x, true);
    if (!kravet) return tilSaken(MOTTATT.forkastet, 'forkastet');
    tilArbeid({ art: 'utkast', id: kravet.id }, valgt, true);
    melding = { tekst: MOTTATT.varseletForkastet, art: 'forkastet' };
    await fokuser(() => meldingen);
  }

  /**
   * Skjemaet for kravet om fristforlengelse, med varselet alene eller kravet valgt. Uten
   * `sende_varsel:frist` registreres varselet (VS-U16).
   */
  function fristskjema(hva: Fristkravvalg['hva'], registrer = false) {
    aapneUtkast(finn('fristkrav') ?? nytt('fristkrav'), (x) => {
      if (!u) return;
      const v = x.valg ?? fristkravstart(u);
      x.valg = hva === 'varsel' ? tilVarselet(v, registrer) : tilKravet(v);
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
  const fristskjemaTilbudt = ({ lagtTil, valg }: UtkastAv<'fristkrav'>) => {
    const hva = (!lagtTil && valg?.hva) || 'krav';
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
          avsluttetAvTe(u)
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
          avsluttetAvTe(u)
        ),
        utkast: x.id,
      });
    }}
  />
{/snippet}

{#snippet retting(u: Utledning, x: UtkastAv<'retting'>)}
  {@const gjelder = x.gjelder}
  <Retting
    {kjernesak}
    {u}
    {gjelder}
    endringsordre={endringsordensKode}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => {
      tilKontroll({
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
  {@const lagt = utkastet(x.gjelder) ? undefined : lagtTilI(x.spor)}
  <Korrespondanseskjema
    {kjernesak}
    grense={vedleggene.grense(x.id)}
    {u}
    spor={x.spor}
    bind:valg={x.valg}
    iGang={lagt ? { kategori: kategorien(lagt), omtale: omtalen(lagt.lagtTil) ?? '' } : null}
    oniGang={() => lagt && aapneUtkast(lagt)}
    onneste={(k) => videreFraKorrespondansen(x, k)}
    onlagttil={(k) => lagtTilKvittering(x, LEGG_TIL.lagtTil[k])}
    onavbryt={() => avbrytKorrespondansen(x)}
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
    grense={vedleggene.grense(x.id)}
    {u}
    {...lagtTilProps(x)}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => tilKravkontroll(x, k)}
    onkunnskapsdato={(gjelder) => aapneFor('kunnskapsdato', gjelder)}
  />
{/snippet}

{#snippet vederlagsvarselet(u: Utledning, x: UtkastAv<'vederlagsvarsel'>)}
  <Vederlagsvarsel
    {kjernesak}
    grense={vedleggene.grense(x.id)}
    {u}
    bind:valg={x.valg}
    onforkast={() => forkast(x)}
    onbrevkontroll={(k) => tilKravkontroll(x, k)}
    onregistrert={() => {
      fjern(x);
      return tilSaken(VEDERLAGSVARSEL.registrert, 'sendt');
    }}
    onkunnskapsdato={(gjelder) => aapneFor('kunnskapsdato', gjelder)}
  />
{/snippet}

{#snippet fristkrav(u: Utledning, x: UtkastAv<'fristkrav'>)}
  <!-- Feilene i varselet alene følger ikke med til kravet. -->
  {#key x.valg?.hva ?? 'krav'}
    <Fristkrav
      {kjernesak}
      grense={vedleggene.grense(x.id)}
      {u}
      {sakslenke}
      ontilSporet={tilSporet}
      {...lagtTilProps(x)}
      bind:valg={x.valg}
      onforkast={() => forkastUtkastet(x)}
      onbrevkontroll={(k) => tilKravkontroll(x, k)}
      onregistrert={() => {
        etterFristvarselet(x);
        return tilSaken(FRISTKRAV.registrert, 'sendt');
      }}
      onrett={(gjelder) => aapneFor('retting', gjelder)}
    />
  {/key}
{/snippet}

{#snippet forholdssvar(u: Utledning, x: UtkastAv<'forholdssvar'>)}
  <Forholdssvar
    {kjernesak}
    {u}
    {...lagtTilProps(x)}
    onleggtil={() =>
      // Svaret parten har gitt før, er sendt av parten selv (U-2 i BF-49).
      aapneKorrespondansen(SVARET_FOER, { avsender: kjernesak.part, kategori: 'svar' })}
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
    {...lagtTilProps(x)}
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
    {...lagtTilProps(x)}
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

{#snippet varslenesvar(u: Utledning, x: UtkastAv<'varslenesvar'>)}
  {@const varslene = varsleneIVederlagskravet(u, x.gjelder)}
  {#if varslene}
    <Varslenesvar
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
  {@const varselet = varseletSvaretPaa(u, x.gjelder)}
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
        {@const underSending = !!kontroll && sendes?.kommando === kontroll.kommando}
        {@const maal = kontroll && !underSending ? kontroll.tilbakeTil : SAKSDELEN[valgt]}
        <p class="tilbake">
          <Tilbakelenke
            href={page.url?.href ?? '#'}
            onclick={(e) => {
              e.preventDefault();
              kjernesak.fjernFeil();
              tilbakeTil(underSending ? null : (kontroll?.utkast ?? null));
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
        <Brevkontroll
          {...k}
          {kjernesak}
          lesBrevet={sendtBrev}
          visTilbake={false}
          ontilbake={() => tilbakeTil(k.utkast)}
          sendes={sendes?.kommando === k.kommando}
          onsending={(paagaar) => (paagaar ? sendingenStarter(k) : sendingenErFerdig(k))}
          onsendt={() => sendt(k)}
          onavvist={() => byggPaaNytt(k)}
          utdatert={k.versjon !== kjernesak.versjon}
        />
      {:else if aktivt}
        <!-- Nøkkelen er utkastet, så en opplasting som blir ferdig etterpå, havner i utkastet den ble valgt i. -->
        {#each [aktivt] as x (x.id)}
          <div class="skjemaet" inert={erLaast(x)}>
            {@render (skjemaene[x.art] as Skjema<Skjemaart>).skjema(u, x)}
          </div>
        {/each}
      {:else if usendt}
        <Usendtutkast
          tittel={utkasttittel(usendt.x)}
          forklaring={usendt.forklaring}
          tekstene={tekstene([usendt.x.lagtTil, usendt.x.valg])}
          bind:element={usendtFlate}
          onforkast={andres.includes(usendt.x.id) ? undefined : () => forkastUtkastet(usendt.x)}
        />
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
            onkorriger={(gjelder) => aapneFor('korrigering', gjelder)}
            onkunnskapsdato={(gjelder) => aapneFor('kunnskapsdato', gjelder)}
            onrett={(gjelder) => aapneFor('retting', gjelder)}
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
            onforesporselbrev={(k) => {
              // Forespørselen svarer ikke på et brev (U-2 i BF-47).
              tilKontroll({
                ...k,
                sendTekst: BREVKONTROLL.sendSvaret,
                tilbakeTil: 'saken',
                svarerPaa: null,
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
