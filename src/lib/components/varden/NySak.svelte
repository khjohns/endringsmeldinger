<!--
  Skjemaet for ny sak (BF-05, #1481): TE velger forholdet, skriver tittelen og beskrivelsen,
  oppgir datoen og kontrollerer brevet før det sendes. Saken finnes først når påberopelsen
  er sendt (KT-U11), så skjemaet sender gjennom grensen `send` og ikke gjennom en sak.
  Feilene står ved feltet før brevkontrollen (F-4, MM-U32). «Se brevet før sending» står
  nederst i skjemaet, som i de andre skjemaene i Varden (#3065). Er varselet etter punkt 32.2 gitt
  før, legger TE ved dokumentet, som sendes med saken (VS-U146 punkt 10).
  Vedleggene lastes opp før saken finnes og bindes av påberopelsen (#1037).
  Med `saken` er det skjemaet for den første påberopelsen i en sak som finnes, som en sak fra en
  topic (KT-U12 punkt 4, #2680): uten feltet for tittelen, og brevet går til brevkontrollen i saken.
  Varselet velges da blant det som står i saken.
-->
<script lang="ts">
  import { KJERNE } from '#kjerne/versjon.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Saksmerking } from '#lib/kjernesak/brevtekst.ts';
  import type { NySakIPanelet } from './Saksomslag.svelte';
  import { PROGRAMFEIL } from '#lib/kjernesak/kontekst.svelte.ts';
  import { Nysaksending } from './nysaksending.svelte';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brevkontroll, {
    detSomKontrolleres,
    kontrollbrev,
    type TilBrevkontrollen,
  } from './Brevkontroll.svelte';
  import Hovedlinjer from './Hovedlinjer.svelte';
  import Tidslinje from './Tidslinje.svelte';
  import Knapp from './Knapp.svelte';
  import Filvalg from './Filvalg.svelte';
  import Datofelt from './Datofelt.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import Forkastutkast from './Forkastutkast.svelte';
  import Korrespondansen from './Korrespondansen.svelte';
  import {
    KORRESPONDANSEFELTENE,
    korrespondansefeilene,
    korrespondansenoekkel,
    tomKorrespondanse,
  } from './korrespondansen';
  import Nedtrekk from './Nedtrekk.svelte';
  import { sakensNavn, type Kandidat } from './endringsordre';
  import Linjefelt from './Linjefelt.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import { paaberopelsenAv } from '#kjerne/spor/forhold/ordlyd.ts';
  import { utkastetsHode } from './utkastetsHode';
  import Utkastkort from './Utkastkort.svelte';
  import { faarPlass } from './fastlinje.svelte';
  import { fokuser } from './mangler';
  import Manglene from './Manglene.svelte';
  import { SMAL, medietreff } from './medie.svelte';
  import Panelramme from './Panelramme.svelte';
  import Skjemafot from './Skjemafot.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Valgfrittvarsel from './Valgfrittvarsel.svelte';
  import Varselvalg from './Varselvalg.svelte';
  import { datokontrollen, valgteVarsler, varselvalgene, varslerIKommandoen } from './varselvalget';
  import { ChevronDown } from 'lucide-svelte';
  import { untrack } from 'svelte';
  import {
    FELTENE_UTEN_FORHOLD,
    FORHOLDENE,
    brevet,
    feltene,
    forholdet,
    kategoriFor,
    kommandoene,
    tomtPaaberopelsesskjema,
    type Forholdsvalg,
    type Kontrollbrev,
    type NySak,
    type NySakGrunnlag,
    type Paaberopelsesskjema,
    type SendNySak,
    type Utfylling,
    type VedleggForNySak,
    vedleggskart,
  } from './nysak';
  import { NYSAK, SAKSLISTE, USENDT, VARSELVALGET, haerdet, medSkille, punkt } from './tekster';
  import { iDagIOslo } from './dagen.svelte';

  let {
    sakId,
    send,
    hentMerking,
    vedleggForNySak,
    kandidater = [],
    utkast = null,
    gjenoppta = null,
    onsendt,
    onavbrutt,
    onendret,
    skjema = $bindable(),
    onpanel,
    tillegg,
    saken = null,
  }: {
    /** ID-en saken får (`NySak.sakId`). Ikke med `saken`, og heller ikke de tre under. */
    sakId?: string;
    /** Utprøving i demoruta. Tillegget har egen brevkontroll og lokal sending. */
    tillegg?: {
      felt: import('svelte').Snippet<[Forholdsvalg | null]>;
      linjer: { lag: string; tekst: string }[];
      gyldig: () => boolean;
      kontroll: import('svelte').Snippet<
        [Omit<TilBrevkontrollen, 'virkninger'>, Utfylling, () => void]
      >;
    };
    send?: SendNySak;
    /** Koden saken vil få og kontraktsforkortelsen, lest før brevet vises (LV-U46). */
    hentMerking?: () => Promise<Saksmerking>;
    vedleggForNySak?: VedleggForNySak;
    /** KOE-sakene i prosjektet, som den nye saken kan komme fra (GR-U40 punkt 9). */
    kandidater?: readonly Kandidat[];
    /** Skjemaet slik TE forlot det, eller fra et forsøk som ikke ble lagret (#1508, #1526). */
    utkast?: Utfylling | null;
    gjenoppta?: NySak | null;
    onsendt?: (sakId: string) => void;
    onavbrutt: () => void;
    /** Skjemaet hver gang det endres, når forholdet er valgt (#1508). */
    onendret?: (utkast: Utfylling) => void;
    /** Skjemaet i utkastet til kalleren, som også har det før forholdet er valgt. */
    skjema?: Paaberopelsesskjema;
    /**
     * Tittelen, forholdet og kontraktsforkortelsen hver gang de endres, til panelet til venstre
     * (U-13 i BF-05). Forkortelsen er lest med `hentMerking` (LV-U46).
     */
    onpanel?: (skjemaet: NySakIPanelet) => void;
    /** Saken påberopelsen sendes i, og brevkontrollen i den. `onsendt` brukes ikke da. */
    saken?: {
      kjernesak: Kjernesakkontekst;
      u: Utledning;
      onbrevkontroll: (k: TilBrevkontrollen & { vedlegg: ReturnType<typeof vedleggskart> }) => void;
    } | null;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  // Skjemaet starter fra utkastet én gang; det følger ikke propen etterpå.
  const startForsok = (() => (gjenoppta?.kontrollertBrev ? gjenoppta : null))();
  const start = (() => gjenoppta?.utkast ?? utkast)();
  const eget = $state(tomtPaaberopelsesskjema(start ?? {}));
  const s = $derived(skjema ?? eget);
  let velgerAapen = $state(untrack(() => !s.forhold));
  let aapenGruppe = $state<string | null>(null);
  let sok = $state('');
  const tittel = $derived(saken?.kjernesak.saksbilde?.tittel ?? s.tittel);
  const lasterOpp = $derived(s.opplasting.venter.length > 0);
  let feil = $state<Record<string, string>>({});
  let oppsummering = $state<HTMLElement | null>(null);
  /** Alt brevkontrollen viser og sender, laget samtidig, også om skjemaet endres mens nummeret hentes. */
  let kontroll = $state.raw<{ brevet: Kontrollbrev; grunnlag: NySakGrunnlag } | null>(
    startForsok?.kontrollertBrev
      ? { brevet: startForsok.kontrollertBrev, grunnlag: startForsok }
      : null
  );

  const felt = $derived(s.forhold ? feltene(s.forhold, KJERNE, s.datofelt) : FELTENE_UTEN_FORHOLD);
  const oppgitt = $derived(felt.dato && { felt: felt.dato, dato: s.dato });
  // I en sak som finnes, velges varselet når noe annet enn brevet selv kan velges.
  // Krever forholdet ikke et varsel, er det valgfritt å vise til et (VS-U167).
  const andreVarsler = $derived(!!saken && varselvalgene(saken.u).length > 1);
  const velgerVarsel = $derived(
    andreVarsler && !!s.forhold && (felt.punkt322 || s.varsler !== undefined)
  );
  /** Varselet gitt før. */
  const gittFoer = $derived((!saken && s.varsel) || null);
  /** Saken den nye kommer fra. Et valg fra utkastet som ikke lenger er i lista, sendes ikke. */
  const fraSaken = $derived(kandidater.find((k) => k.sakId === s.fraSak) ?? null);
  const sakvalgene = $derived(
    kandidater.map((k) => ({
      verdi: k.sakId,
      tekst: k.sakskode
        ? medSkille(sakensNavn(k), k.tittel ?? SAKSLISTE.utenTittel)
        : sakensNavn(k),
    }))
  );
  let merking = $state<Saksmerking | null>(null);
  const valgt = $derived(s.forhold ? forholdet(s.forhold) : null);
  const hode = $derived(
    saken
      ? utkastetsHode(saken.u, valgt ? paaberopelsenAv(valgt.navn) : NYSAK.iSaken.tittel)
      : utkastetsHode(null, valgt ? paaberopelsenAv(valgt.navn) : NYSAK.tittel, true)
  );
  const iDag = $derived(iDagIOslo());
  // Panelet og tidslinja står fast når de får plass i vinduet, som panelet i vederlagssvaret.
  // Ellers står bare panelet fast, og tidslinja ruller under det (oppdragsgiver 02.11).
  let panel = $state<HTMLElement | null>(null);
  let linja = $state<HTMLElement | null>(null);
  const plass = faarPlass(() => [panel, linja]);
  // Under 1181 px står stegviseren over arket og stempelet ved tittelen, som i `Brevskjema`.
  const smal = medietreff(SMAL);

  // Tidslinja viser datoene etter hvert som TE fyller dem ut, og dagen brevet sendes. Datoene
  // står der og ikke i panelet (oppdragsgiver 02.11, #1492).
  const tidslinja = $derived(
    [
      felt.datotekst &&
        s.dato && {
          naar: s.dato,
          hva: NYSAK.tidslinjeDato(felt.beskrivelse.endsWith('pålegget')),
          kilde: NYSAK.oppgisIBrevet,
        },
      gittFoer?.dato && {
        naar: gittFoer.dato,
        hva: VARSELVALGET.tidslinje,
        kilde: VARSELVALGET.tidslinjeKilde,
      },
      { naar: iDag, hva: NYSAK.tidslinjeSendes, kilde: NYSAK.naarDuSender },
    ].filter((d): d is { naar: string; hva: string; kilde: string } => !!d)
  );

  // Panelet viser det brevet sier, i brevets rekkefølge (F-1, GR-U31, VS-U38).
  const linjer = $derived(
    [
      valgt && {
        lag: NYSAK.linjeForholdet,
        tekst: haerdet(`${valgt.navn}, ${punkt(valgt.punkt)}`),
      },
      (felt.punkt322 || gittFoer) &&
        !velgerVarsel && {
          lag: NYSAK.linjeVarsel,
          tekst: gittFoer ? VARSELVALGET.linje(gittFoer.dato) : NYSAK.varslerEtter322,
        },
      tittel.trim() && { lag: NYSAK.linjeTittel, tekst: tittel.trim() },
      valgt && {
        lag: NYSAK.linjeVedlegg,
        tekst:
          [...s.vedlegg, ...(gittFoer?.vedlegg ?? [])].map((v) => v.filnavn).join(', ') ||
          NYSAK.ingenVedlegg,
      },
    ].filter((l): l is { lag: string; tekst: string } => !!l)
  );
  const utfylling = (): Utfylling => ({
    forhold: s.forhold!,
    tittel,
    beskrivelse: s.beskrivelse,
    dato: s.dato,
    endringsordre: s.endringsordre,
    vedlegg: s.vedlegg,
    ...(s.datofelt ? { datofelt: s.datofelt } : {}),
    ...(s.varsel ? { varsel: s.varsel } : {}),
    ...(s.varsler ? { varsler: s.varsler } : {}),
    ...(fraSaken ? { fraSak: fraSaken.sakId } : {}),
  });
  /** Påberopelsen i en sak som finnes, med varslene som er valgt. */
  const paaberopelsenISaken = () =>
    kommandoene(
      utfylling(),
      KJERNE,
      velgerVarsel && (felt.punkt322 || s.varsler?.length)
        ? varslerIKommandoen(saken!.u, s.varsler)
        : undefined
    ).paaberopelse;
  /** Det brevet til en ny sak, virkningene og sendingen lages av. */
  function grunnlaget(): NySakGrunnlag {
    const utkast = $state.snapshot(utfylling()) as Utfylling;
    return {
      ...kommandoene(utkast, KJERNE),
      ...(utkast.fraSak ? { fraSak: utkast.fraSak } : {}),
      utkast,
      virkninger: [
        NYSAK.virkning,
        ...(fraSaken ? [NYSAK.viserTilHverandre(sakensNavn(fraSaken))] : []),
      ],
    };
  }
  $effect(() => {
    if (s.forhold) onendret?.($state.snapshot(utfylling()));
  });
  // Panelet viser forkortelsen før sendingen (#2813), også i et gjenopptatt forsøk. Brevet i
  // forsøket er det avsenderen så, og lesingen endrer det ikke (#2188 punkt 3).
  let lestForkortelse = $state<string | null>(null);
  untrack(() => hentMerking?.())?.then(
    (m) => (lestForkortelse = m.kontraktsforkortelse),
    (e) => console.error(e)
  );
  const kontraktsforkortelse = $derived(merking ? merking.kontraktsforkortelse : lestForkortelse);
  $effect(() => onpanel?.({ tittel, forhold: valgt?.navn ?? null, kontraktsforkortelse }));

  // Velgeren fra `/mockup` (arbeidsvalg 02.11): gruppene er felt sammen til TE åpner én,
  // og et søk åpner alle gruppene med treff.
  // Navnene vises med hardt mellomrom, og katalogen har vanlig (#2049).
  const sokeord = $derived(sok.replaceAll('\u00a0', ' ').trim().toLocaleLowerCase('nb-NO'));
  const treff = (...tekster: string[]) =>
    tekster.some((t) => t.toLocaleLowerCase('nb-NO').includes(sokeord));
  const grupper = $derived(
    FORHOLDENE.map((g) => ({
      ...g,
      forhold: treff(g.navn)
        ? g.forhold
        : g.forhold.filter((f) => treff(f.navn, f.punkt, f.beskrivelse)),
    })).filter((g) => g.forhold.length)
  );
  const antallTreff = $derived(grupper.reduce((n, g) => n + g.forhold.length, 0));

  function velg(gruppe: string, kode: string) {
    s.forhold = { gruppe, kode };
    // Datoen følger forholdet til totalentreprenøren velger på nytt.
    delete s.datofelt;
    if (!s.varsler?.length) delete s.varsler;
    velgerAapen = false;
    sok = '';
    delete feil.forhold;
  }

  function endre() {
    velgerAapen = true;
    aapenGruppe = FORHOLDENE.find((g) => g.forhold.some((f) => f.kode === s.forhold?.kode))!.navn;
  }

  async function byttDatofelt(naa: typeof felt.annenDato) {
    if (naa) s.datofelt = naa;
    delete feil.dato;
    await fokuser(() => document.getElementById(id('dato')));
  }

  const varselfelt = (f: (typeof KORRESPONDANSEFELTENE)[number]) =>
    korrespondansenoekkel('varsel', f);
  async function varselGittFoer() {
    s.varsel = tomKorrespondanse();
    await fokuser(() => document.getElementById(id(varselfelt('type'))));
  }
  async function varselIDetteBrevet() {
    const vedlegg = s.varsel?.vedlegg ?? [];
    s.varsel = null;
    for (const f of KORRESPONDANSEFELTENE) delete feil[varselfelt(f)];
    await fokuser(() => document.getElementById(id('varsel-gitt-foer')));
    // Et vedlegg som ikke lar seg slette, ligger ubundet i mellomlageret.
    await Promise.allSettled(vedlegg.map((v) => vedleggForNySak!.slett(v.vedlegg_id)));
  }

  /**
   * Øker når parten ber om et brev eller går tilbake fra det. Et svar på noe eldre forkastes, så
   * brevkontrollen viser det parten ba om sist.
   */
  let bedtOm = 0;

  async function seBrevet() {
    const nr = ++bedtOm;
    if (tillegg && !tillegg.gyldig()) return;
    const ny: Record<string, string> = {};
    if (!s.forhold) ny.forhold = NYSAK.velgForholdet;
    if (!saken && !tittel.trim()) ny.tittel = NYSAK.skrivTittelen;
    if (felt.datoMangler && !s.dato) ny.dato = felt.datoMangler;
    if (felt.endringsordre && !s.endringsordre.trim()) ny.endringsordre = NYSAK.oppgiEndringsordren;
    if (gittFoer) Object.assign(ny, Object.fromEntries(korrespondansefeilene(gittFoer, 'varsel')));
    if (felt.punkt322 && velgerVarsel && !valgteVarsler(saken!.u, s.varsler).length)
      ny.varsler = VARSELVALGET.mangler;
    if (lasterOpp) ny.vedlegg = NYSAK.ventPaaOpplastingen;
    if (!Object.keys(ny).length) {
      // Kjernen prøver påberopelsen slik serveren gjør, med kravet til beskrivelsen (GR-U15).
      const grunnlag = saken ? null : grunnlaget();
      const brev = grunnlag ? await brevetMedNummer(grunnlag) : brevetISaken();
      if (nr !== bedtOm) return;
      const lest = kontrollbrev(brev);
      if (!brev) ny.kjernen = NYSAK.ingenMerking;
      else if ('programfeil' in brev) ny.kjernen = brev.programfeil;
      else if ('avvisning' in brev) {
        if (brev.avvisning.regel === 'BESKRIVELSE_MANGLER')
          ny.beskrivelse = NYSAK.beskriv(felt.beskrivelse.endsWith('pålegget'));
        else if (brev.avvisning.regel === 'DATO_ETTER_BREVET') ny.dato = NYSAK.etterBrevet(s.dato);
        else ny.kjernen = brev.avvisning.melding;
      } else if (!Object.keys(ny).length && lest) {
        feil = {};
        if (grunnlag) kontroll = { brevet: lest, grunnlag };
        else
          saken!.onbrevkontroll({
            ...lest,
            kommando: paaberopelsenISaken(),
            vedlegg: vedleggskart(s.vedlegg),
            virkninger: [NYSAK.iSaken.virkning],
          });
        return;
      }
    }
    feil = ny;
    await fokuser(() => oppsummering);
  }

  /** Lenken i brevkontrollen forsvinner med den, så fokus går til tittelen i skjemaet (#3301). */
  function tilUtkastet() {
    bedtOm++;
    kontroll = null;
    void fokuser(() => document.getElementById(id('utkast')));
  }

  /** Brevet mot saken, med en programfeil i kjernen som `PROGRAMFEIL`, som `brevet` (#898). */
  function brevetISaken() {
    try {
      return saken!.kjernesak.brev(paaberopelsenISaken(), vedleggskart(s.vedlegg), true);
    } catch (e) {
      console.error(e);
      return { programfeil: PROGRAMFEIL };
    }
  }

  /** Brevet med nummeret saken vil få nå (LV-U46), eller `null` når nummeret ikke kan hentes. */
  async function brevetMedNummer({ utkast }: NySakGrunnlag) {
    try {
      merking = await hentMerking!();
      return brevet(utkast, sakId!, merking, KJERNE);
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  /** Brevet med nummeret saken får nå. Avsenderen godkjenner det på nytt når det er endret (LV-U46). */
  async function nyttBrev(): Promise<boolean> {
    if (!kontroll) return false;
    const nr = bedtOm;
    const { brevet: vist, grunnlag } = kontroll;
    const foer = merking?.sakskode;
    const lest = kontrollbrev(await brevetMedNummer(grunnlag));
    if (nr !== bedtOm || !lest || detSomKontrolleres(lest) === detSomKontrolleres(vist))
      return false;
    // En ny kontraktsforkortelse endrer merkingen, men ikke saksnummeret (MM-U58).
    const naa = merking?.sakskode;
    const nyttNummer =
      foer && naa
        ? foer.kode !== naa.kode || foer.loepenummer !== naa.loepenummer
        : lest.merking !== vist.merking;
    kontroll = { brevet: lest, grunnlag };
    return nyttNummer;
  }

  const sendingen = new Nysaksending<NySak>((f) => send!(f), nyttBrev, startForsok);
  const sending = sendingen.brevsending(
    'TE',
    () => tittel.trim(),
    (brev) =>
      kontroll
        ? sendingen.forsoek({
            ...kontroll.grunnlag,
            sakId: sakId!,
            brev,
            kontrollertBrev: kontroll.brevet,
          })
        : Promise.resolve(false)
  );

  // Feil for et felt som ikke lenger vises, står ikke i oppsummeringen (F-4).
  function vises(f: string) {
    if (f === 'dato') return !!felt.datotekst;
    if (f === 'endringsordre') return felt.endringsordre;
    if (f === 'varsler') return velgerVarsel;
    if (f.startsWith('varsel-')) return !!gittFoer;
    return true;
  }

  const FELTENE = [
    'forhold',
    'tittel',
    'beskrivelse',
    'dato',
    'endringsordre',
    ...KORRESPONDANSEFELTENE.map(varselfelt),
    'varsler',
    'vedlegg',
    'kjernen',
  ];
  const synligeFeil = $derived(FELTENE.filter((f) => feil[f] && vises(f)));
</script>

{#if kontroll && tillegg}
  {@const { brevet, grunnlag } = kontroll}
  {@render tillegg.kontroll(
    { ...brevet, kommando: grunnlag.paaberopelse },
    grunnlag.utkast,
    tilUtkastet
  )}
{:else if kontroll}
  <Brevkontroll
    kjernesak={sending}
    gjenopptar={!!startForsok}
    {...kontroll.brevet}
    kommando={kontroll.grunnlag.paaberopelse}
    virkninger={kontroll.grunnlag.virkninger ?? [NYSAK.virkning]}
    svarerPaa={null}
    sendTekst={NYSAK.sendTekst}
    tilbakeTil={NYSAK.tilbakeTil}
    usikkert={NYSAK.usikkert}
    ontilbake={tilUtkastet}
    onsendt={() => onsendt?.(sakId!)}
  >
    {#snippet laast()}
      <Forkastutkast tekst={USENDT.forkast} onforkast={onavbrutt} />
    {/snippet}
  </Brevkontroll>
{:else}
  <Arbeidsflate>
    {#snippet hoved()}
      {#if smal.treff}<Skjemasteg onkontroll={seBrevet} />{/if}
      <Utkastkort
        id={id('utkast')}
        {...hode}
        avsender="TE"
        nivaa={saken ? 2 : 1}
        novalidate
        onsubmit={seBrevet}
      >
        {#if synligeFeil.length}
          <Manglene
            tittel={NYSAK.mangler}
            mangler={synligeFeil.map((f) => ({
              felt: id(f),
              tekst: f === 'varsler' ? VARSELVALGET.tittel : feil[f],
              post: null,
            }))}
            bind:element={oppsummering}
          />
        {/if}
        <div class="nysak">
          <fieldset
            class="felt"
            id={id('forhold')}
            tabindex="-1"
            aria-describedby={`${id('forhold-hjelp')}${feil.forhold ? ` ${id('forhold-feil')}` : ''}`}
          >
            <legend>{NYSAK.forholdet}</legend>
            <p class="hjelp" id={id('forhold-hjelp')}>{NYSAK.forholdetHjelp}</p>
            {#if feil.forhold}<p class="feil" id={id('forhold-feil')}>{feil.forhold}</p>{/if}
            <p class="visually-hidden" role="status">
              {velgerAapen && sok.trim() ? NYSAK.antallTreff(antallTreff) : ''}
            </p>
            {#if valgt && !velgerAapen}
              <div class="valgt">
                <div>
                  <strong>{haerdet(valgt.navn)}</strong>
                  <span class="punkt">{punkt(valgt.punkt)}</span>
                </div>
                {#if valgt.regel}
                  <p>{haerdet(valgt.regel.regel)}</p>
                  <p>{haerdet(valgt.regel.konsekvens)}</p>
                {:else}
                  <p>{haerdet(valgt.beskrivelse)}</p>
                {/if}
                <Knapp variant="lenke" iFlukt onclick={endre}>{NYSAK.endre}</Knapp>
              </div>
            {:else}
              <label class="sok">
                <span class="etikett">{NYSAK.sok}</span>
                <input type="search" bind:value={sok} />
              </label>
              <div class="grupper">
                {#each grupper as g (g.navn)}
                  {@const aapen = aapenGruppe === g.navn || !!sokeord}
                  {@const gid = id(`gruppe-${FORHOLDENE.findIndex((x) => x.navn === g.navn)}`)}
                  <div class="gruppe">
                    <button
                      type="button"
                      class="gruppenavn"
                      aria-expanded={aapen}
                      aria-controls={gid}
                      onclick={() => (aapenGruppe = aapenGruppe === g.navn ? null : g.navn)}
                    >
                      <span>{haerdet(g.navn)}</span>
                      <ChevronDown size={18} aria-hidden="true" />
                    </button>
                    <div
                      class="forholdene"
                      id={gid}
                      role="radiogroup"
                      aria-label={haerdet(g.navn)}
                      hidden={!aapen}
                    >
                      {#each g.forhold as f (f.kode)}
                        <label class="forhold">
                          <input
                            type="radio"
                            name={id('forholdet')}
                            checked={s.forhold?.kode === f.kode}
                            onchange={() => velg(f.gruppe, f.kode)}
                          />
                          <span class="navn">{haerdet(f.navn)}</span>
                          <span class="punkt">{punkt(f.punkt)}</span>
                        </label>
                      {/each}
                    </div>
                  </div>
                {:else}
                  <p class="hjelp">{NYSAK.ingenTreff}</p>
                {/each}
              </div>
            {/if}
            <p class="staarfast">
              <strong>{NYSAK.staarFastInnledning}</strong>
              {NYSAK.staarFast}
            </p>
          </fieldset>

          {#if !saken}
            <Linjefelt
              id={id('tittel')}
              etikett={NYSAK.sakstittel}
              hjelp={NYSAK.sakstittelHjelp}
              bredde="tekst"
              bind:verdi={s.tittel}
              paakrevd
              feil={feil.tittel ?? null}
              oninput={() => delete feil.tittel}
            />
            {#if kandidater.length}
              <div class="felt">
                <Nedtrekk
                  id={id('fra-sak')}
                  etikett={NYSAK.fraSak}
                  hjelp={NYSAK.fraSakHjelp}
                  valgfri
                  valg={sakvalgene}
                  tomt={NYSAK.ingenSakValgt}
                  bind:verdi={
                    () => fraSaken?.sakId ?? '',
                    (v) => {
                      if (v) s.fraSak = v;
                      else delete s.fraSak;
                    }
                  }
                />
                <div role="status">
                  {#if fraSaken}
                    <p class="hjelp">
                      {NYSAK.fraSakStaar(sakensNavn(fraSaken))}
                      {NYSAK.fraSakVurderesIkke}
                    </p>
                  {/if}
                </div>
              </div>
            {/if}
          {/if}

          <Tekstomraade
            id={id('beskrivelse')}
            etikett={felt.beskrivelse}
            hjelp={NYSAK.beskrivelseHjelp}
            rader={6}
            bind:verdi={s.beskrivelse}
            paakrevd
            feil={feil.beskrivelse ?? null}
            oninput={() => delete feil.beskrivelse}
          />

          {#if felt.datotekst}
            <div class="felt">
              <Datofelt
                id={id('dato')}
                etikett={felt.datotekst}
                maks={iDag}
                bind:verdi={s.dato}
                paakrevd
                feil={feil.dato ?? null}
                oninput={() => delete feil.dato}
              />
              {#if felt.annenDato}
                <div>
                  <Knapp variant="lenke" kompakt onclick={() => byttDatofelt(felt.annenDato)}
                    >{VARSELVALGET.byttDato[felt.annenDato]}</Knapp
                  >
                </div>
              {/if}
            </div>
          {/if}

          {#if felt.endringsordre}
            <Linjefelt
              id={id('endringsordre')}
              etikett={NYSAK.endringsordre}
              hjelp={NYSAK.endringsordreHjelp}
              bredde="kort"
              bind:verdi={s.endringsordre}
              paakrevd
              feil={feil.endringsordre ?? null}
              oninput={() => delete feil.endringsordre}
            />
          {/if}

          {#if andreVarsler && s.forhold && !felt.punkt322}
            <Valgfrittvarsel
              id={id('valgfritt-varsel')}
              valgt={velgerVarsel}
              onvelg={() => (s.varsler = [])}
              onangre={() => delete s.varsler}
            />
          {/if}
          {#if velgerVarsel && saken}
            <Varselvalg
              id={id('varsler')}
              u={saken.u}
              underkategori={s.forhold && kategoriFor(s.forhold).underkategori}
              bind:valgt={
                () => s.varsler,
                (v) => {
                  s.varsler = v;
                  delete feil.varsler;
                }
              }
              {oppgitt}
              feil={feil.varsler ?? null}
            />
          {:else if !saken && s.forhold}
            <div class="felt" role="group" aria-labelledby={id('varsel-tittel')}>
              <span class="etikett" id={id('varsel-tittel')}>{VARSELVALGET.tittel}</span>
              {#if s.varsel}
                <p class="varselet">
                  {VARSELVALGET.gittFoerHjelp}
                  <Knapp variant="lenke" kompakt iFlukt onclick={varselIDetteBrevet}
                    >{felt.punkt322 ? VARSELVALGET.angre : VARSELVALGET.angreValgfritt}</Knapp
                  >
                </p>
                <div class="dokumentet">
                  <Korrespondansen
                    id={(f) => id(varselfelt(f))}
                    bind:valg={s.varsel}
                    grense={vedleggForNySak!}
                    kapittelB
                    feil={(f) => feil[varselfelt(f)] ?? null}
                    endret={(f) => delete feil[varselfelt(f)]}
                  />
                  <Datokontroll tekst={datokontrollen([s.varsel.dato], oppgitt)} />
                </div>
              {:else}
                <p class="varselet">
                  {felt.punkt322 ? VARSELVALGET.iDetteBrevet : VARSELVALGET.valgfritt}
                  <Knapp
                    variant="lenke"
                    kompakt
                    iFlukt
                    id={id('varsel-gitt-foer')}
                    onclick={varselGittFoer}
                    >{felt.punkt322 ? VARSELVALGET.gittFoer : VARSELVALGET.visTil}</Knapp
                  >
                </p>
              {/if}
            </div>
          {/if}

          <Filvalg
            id={id('vedlegg')}
            etikett={NYSAK.vedlegg}
            valgfri
            hjelp={NYSAK.vedleggHjelp}
            grense={vedleggForNySak!}
            status={s.opplasting}
            bind:vedlegg={s.vedlegg}
            bind:laster={
              () => lasterOpp,
              (v) => {
                if (!v) delete feil.vedlegg;
              }
            }
            feil={feil.vedlegg ?? null}
          />

          {@render tillegg?.felt(s.forhold)}
          {#if feil.kjernen}<p class="feil" id={id('kjernen')}>{feil.kjernen}</p>{/if}
        </div>
        <Skjemafot>
          {#snippet knapp()}
            <Knapp variant="primaer" onclick={seBrevet}>{NYSAK.seBrevet}</Knapp>
          {/snippet}
          {#snippet etter()}
            {#if tillegg}<p class="sendes-til">Brukerprøve · Ingenting sendes eller lagres.</p>{/if}
          {/snippet}
          <Forkastutkast
            tittel={saken ? NYSAK.iSaken.forkastTittel : NYSAK.forkastTittel}
            tekst={saken ? NYSAK.iSaken.forkastTekst : NYSAK.forkastTekst}
            onforkast={onavbrutt}
          />
        </Skjemafot>
      </Utkastkort>
    {/snippet}
    {#snippet hoeyre()}
      <Panelramme bind:element={panel} fast stegene onkontroll={seBrevet}>
        <Hovedlinjer
          tittel={NYSAK.panel}
          tom={NYSAK.panelTom}
          linjer={tillegg ? [...linjer, ...tillegg.linjer] : linjer}
          alternativer={false}
        />
      </Panelramme>
      <div
        class="linja kolonnegruppe"
        class:fast={plass.faarPlass}
        style:--panelhoeyde={`${plass.hoeyder[0] ?? 0}px`}
        bind:this={linja}
      >
        <Tidslinje utfylt={tidslinja} />
      </div>
    {/snippet}
  </Arbeidsflate>
{/if}

<style>
  /* Skjemaet står i utkastkortet, som i de andre skjemaene (svaret på S-4 i BF-10). */
  .nysak {
    display: grid;
    gap: var(--spacing-6);
    padding: var(--spacing-6) 0;
  }
  .felt {
    display: grid;
    gap: var(--spacing-2);
    border: 0;
    padding: 0;
    margin: 0;
  }
  legend,
  .etikett {
    font-weight: 600;
    color: var(--ink);
  }
  .hjelp {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  input:not([type='radio']) {
    font: inherit;
    padding: var(--spacing-3);
    border: var(--control-border);
    border-radius: var(--r-felt);
    background: var(--surface);
    color: var(--ink);
  }
  .varselet {
    margin: 0;
  }
  .dokumentet {
    padding-top: var(--spacing-3);
  }
  .feil {
    margin: 0;
    color: var(--danger);
    font-size: 14px;
    font-weight: 500;
  }
  .grupper {
    display: grid;
    border-top: var(--rule);
  }
  .gruppe {
    border-bottom: var(--rule);
  }
  .gruppenavn {
    display: flex;
    width: 100%;
    min-height: 44px;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-3);
    padding: var(--spacing-2) 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }
  .gruppenavn :global(svg) {
    flex-shrink: 0;
    color: var(--ink-3);
    transition: transform 0.15s ease-out;
  }
  .gruppenavn:hover :global(svg) {
    color: var(--ink);
  }
  .gruppenavn[aria-expanded='true'] :global(svg) {
    transform: rotate(180deg);
  }
  .gruppenavn:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .forholdene {
    display: grid;
    padding-bottom: var(--spacing-2);
  }
  .forholdene[hidden] {
    display: none;
  }
  .forhold {
    display: flex;
    gap: var(--spacing-3);
    align-items: center;
    min-height: 44px;
    padding: var(--spacing-1) var(--spacing-2);
    border-radius: var(--r-felt);
  }
  .forhold:hover {
    background: var(--canvas);
    cursor: pointer;
  }
  .forhold:has(input:checked) {
    background: var(--canvas);
  }
  .forhold:has(input:focus-visible) {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .forhold:has(input:focus-visible) input {
    outline: none;
  }
  .forhold .navn {
    flex: 1;
  }
  .punkt {
    color: var(--ink-3);
    font-weight: 400;
    white-space: nowrap;
  }
  .valgt {
    display: grid;
    gap: var(--spacing-3);
    justify-items: start;
    padding: var(--spacing-4);
    border: var(--rule);
    border-radius: var(--r-kort);
  }
  .valgt p {
    margin: 0;
  }
  .staarfast {
    margin: var(--spacing-2) 0 0;
    padding: var(--spacing-3) var(--spacing-4);
    border-radius: var(--r-felt);
    background: var(--canvas);
    color: var(--ink-2);
  }
  .staarfast strong {
    color: var(--ink);
  }
  .linja.fast {
    position: sticky;
    top: calc(2 * var(--spacing-4) + var(--panelhoeyde));
  }
  .sendes-til {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  /* Søket hjelper velgeren og er ikke et felt i saken, så etiketten er lettere enn ledetekstene. */
  .sok .etikett {
    font-weight: 400;
    color: var(--ink-2);
  }
  .sok {
    display: grid;
    gap: var(--spacing-2);
    margin-top: var(--spacing-2);
  }
</style>
