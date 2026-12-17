<!--
  Skjemaet for ny sak (BF-05, #1481): TE velger forholdet, skriver tittelen og beskrivelsen,
  oppgir datoen og kontrollerer brevet før det sendes. Saken finnes først når påberopelsen
  er sendt (KT-U11), så skjemaet sender gjennom grensen `send` og ikke gjennom en sak.
  Feilene står ved feltet før brevkontrollen (F-4, MM-U32). «Se brevet før sending» står
  nederst i skjemaet, som i de andre skjemaene i Varden (#3065). Skjemaet tilbyr ikke varselet
  som alt er sendt (U6 i handlingsregisteret, #1488).
  Vedleggene lastes opp før saken finnes og bindes av påberopelsen (#1037).
  Med `saken` er det skjemaet for den første påberopelsen i en sak som finnes, som en sak fra en
  topic (KT-U12 punkt 4, #2680): uten feltet for tittelen, og brevet går til brevkontrollen i saken.
-->
<script lang="ts">
  import { KJERNE } from '#kjerne/versjon.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Saksmerking } from '#lib/kjernesak/brevtekst.ts';
  import type { NySakIPanelet } from './Vardensak.svelte';
  import {
    PROGRAMFEIL,
    erKvittertBrevMangler,
    sendeavvisningFra,
    tekstenKanVaereUtdatert,
    type Sendeavvisning,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { sendForsoek } from '#lib/kjernesak/forsoek.ts';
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
  import Forkastutkast from './Forkastutkast.svelte';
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
  import Skjemasteg from './Skjemasteg.svelte';
  import { ChevronDown } from 'lucide-svelte';
  import { untrack } from 'svelte';
  import {
    FELTENE_UTEN_FORHOLD,
    FORHOLDENE,
    brevet,
    feltene,
    forholdet,
    kommandoene,
    type Brevsending,
    type Forholdsvalg,
    type NySak,
    type SendNySak,
    type Kjernevedlegg,
    type Utfylling,
    type VedleggForNySak,
    vedleggsgrense,
    vedleggskart,
  } from './nysak';
  import { NYSAK, dagensDato, haerdet, punkt } from './tekster';

  let {
    sakId,
    send,
    hentMerking,
    vedleggForNySak,
    utkast = null,
    gjenoppta = null,
    onsendt,
    onavbrutt,
    onendret,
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
    /** Skjemaet slik TE forlot det, eller fra et forsøk som ikke ble lagret (#1508, #1526). */
    utkast?: Utfylling | null;
    gjenoppta?: NySak | null;
    onsendt?: (sakId: string) => void;
    onavbrutt: () => void;
    /** Skjemaet hver gang det endres, når forholdet er valgt (#1508). */
    onendret?: (utkast: Utfylling) => void;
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
  let forhold = $state<Forholdsvalg | null>(start?.forhold ?? null);
  let velgerAapen = $state(!start);
  let aapenGruppe = $state<string | null>(null);
  let sok = $state('');
  let tittel = $state(start?.tittel ?? untrack(() => saken?.kjernesak.saksbilde?.tittel) ?? '');
  let beskrivelse = $state(start?.beskrivelse ?? '');
  let dato = $state(start?.dato ?? '');
  let endringsordre = $state(start?.endringsordre ?? '');
  let vedlegg = $state<Kjernevedlegg[]>(start?.vedlegg ?? []);
  let lasterOpp = $state(false);
  let feil = $state<Record<string, string>>({});
  let oppsummering = $state<HTMLElement | null>(null);
  let kontroll = $state<Omit<TilBrevkontrollen, 'virkninger'> | null>(
    startForsok?.kontrollertBrev
      ? { ...startForsok.kontrollertBrev, kommando: startForsok.paaberopelse }
      : null
  );

  const felt = $derived(forhold ? feltene(forhold, KJERNE) : FELTENE_UTEN_FORHOLD);
  let merking = $state<Saksmerking | null>(null);
  const valgt = $derived(forhold ? forholdet(forhold) : null);
  const hode = $derived(
    saken
      ? utkastetsHode(saken.u, valgt ? paaberopelsenAv(valgt.navn) : NYSAK.iSaken.tittel)
      : utkastetsHode(null, valgt ? paaberopelsenAv(valgt.navn) : NYSAK.tittel, true)
  );
  const vedleggsgrensen = $derived(
    saken ? vedleggsgrense((fil) => saken.kjernesak.lastOppVedlegg(fil)) : vedleggForNySak!
  );
  const iDag = dagensDato();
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
        dato && {
          naar: dato,
          hva: NYSAK.tidslinjeDato(felt.beskrivelse.endsWith('pålegget')),
          kilde: NYSAK.oppgisIBrevet,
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
      felt.punkt322 && { lag: NYSAK.linjeVarsel, tekst: NYSAK.varslerEtter322 },
      tittel.trim() && { lag: NYSAK.linjeTittel, tekst: tittel.trim() },
      valgt && {
        lag: NYSAK.linjeVedlegg,
        tekst: vedlegg.map((v) => v.filnavn).join(', ') || NYSAK.ingenVedlegg,
      },
    ].filter((l): l is { lag: string; tekst: string } => !!l)
  );
  const utfylling = (): Utfylling => ({
    forhold: forhold!,
    tittel,
    beskrivelse,
    dato,
    endringsordre,
    vedlegg,
  });
  $effect(() => {
    if (forhold) onendret?.($state.snapshot(utfylling()));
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
    forhold = { gruppe, kode };
    velgerAapen = false;
    sok = '';
    delete feil.forhold;
  }

  function endre() {
    velgerAapen = true;
    aapenGruppe = FORHOLDENE.find((g) => g.forhold.some((f) => f.kode === forhold?.kode))!.navn;
  }

  async function seBrevet() {
    if (tillegg && !tillegg.gyldig()) return;
    const ny: Record<string, string> = {};
    if (!forhold) ny.forhold = NYSAK.velgForholdet;
    if (!saken && !tittel.trim()) ny.tittel = NYSAK.skrivTittelen;
    if (felt.datoMangler && !dato) ny.dato = felt.datoMangler;
    if (felt.endringsordre && !endringsordre.trim()) ny.endringsordre = NYSAK.oppgiEndringsordren;
    if (lasterOpp) ny.vedlegg = NYSAK.ventPaaOpplastingen;
    if (forhold && !ny.tittel && !ny.dato && !ny.endringsordre && !ny.vedlegg) {
      // Kjernen prøver påberopelsen slik serveren gjør, med kravet til beskrivelsen (GR-U15).
      const brev = saken ? brevetISaken() : await brevetMedNummer();
      const lest = kontrollbrev(brev);
      if (!brev) ny.kjernen = NYSAK.ingenMerking;
      else if ('programfeil' in brev) ny.kjernen = brev.programfeil;
      else if ('avvisning' in brev) {
        if (brev.avvisning.regel === 'BESKRIVELSE_MANGLER')
          ny.beskrivelse = NYSAK.beskriv(felt.beskrivelse.endsWith('pålegget'));
        else ny.kjernen = brev.avvisning.melding;
      } else if (!Object.keys(ny).length && lest) {
        feil = {};
        const paaberopelse = kommandoene(utfylling(), KJERNE).paaberopelse;
        if (saken)
          saken.onbrevkontroll({
            ...lest,
            kommando: paaberopelse,
            vedlegg: vedleggskart(vedlegg),
            virkninger: [NYSAK.iSaken.virkning],
          });
        else kontroll = { ...lest, kommando: paaberopelse };
        return;
      }
    }
    feil = ny;
    await fokuser(() => oppsummering);
  }

  /** Brevet mot saken, med en programfeil i kjernen som `PROGRAMFEIL`, som `brevet` (#898). */
  function brevetISaken() {
    try {
      const { paaberopelse } = kommandoene(utfylling(), KJERNE);
      return saken!.kjernesak.brev(paaberopelse, vedleggskart(vedlegg), true);
    } catch (e) {
      console.error(e);
      return { programfeil: PROGRAMFEIL };
    }
  }

  /** Brevet med nummeret saken vil få nå (LV-U46), eller `null` når nummeret ikke kan hentes. */
  async function brevetMedNummer() {
    try {
      merking = await hentMerking!();
      return brevet(utfylling(), sakId!, merking, KJERNE);
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  let sender = $state(false);
  let sendefeil = $state<string | null>(null);
  let sendeavvisning = $state<Sendeavvisning | null>(null);
  let nummerEndret = $state(false);
  let ventende = $state<NySak | null>(startForsok);

  async function sendForsok(forsok: NySak): Promise<boolean> {
    sender = true;
    sendefeil = null;
    sendeavvisning = null;
    nummerEndret = false;
    try {
      const utfall = await sendForsoek(forsok, send!);
      if (utfall.lagret || erKvittertBrevMangler(utfall.feil)) {
        ventende = null;
        return true;
      }
      ventende = utfall.ventende;
      const e = utfall.feil;
      sendeavvisning = sendeavvisningFra(e);
      sendefeil = e instanceof Error ? e.message : String(e);
      if (tekstenKanVaereUtdatert(e)) {
        // Avsenderen ser brevet med det nye nummeret og godkjenner det på nytt (LV-U46).
        const foer = merking?.sakskode;
        const lest = kontrollbrev(await brevetMedNummer());
        if (lest && kontroll && detSomKontrolleres(lest) !== detSomKontrolleres(kontroll)) {
          // En ny kontraktsforkortelse endrer merkingen, men ikke saksnummeret (MM-U58).
          const naa = merking?.sakskode;
          const nyttNummer =
            foer && naa
              ? foer.kode !== naa.kode || foer.loepenummer !== naa.loepenummer
              : lest.merking !== kontroll.merking;
          kontroll = { ...kontroll, ...lest };
          nummerEndret = nyttNummer;
        }
      }
      return false;
    } finally {
      sender = false;
    }
  }

  const sending: Brevsending = {
    part: 'TE',
    get saksbilde() {
      return { tittel: tittel.trim() };
    },
    get sender() {
      return sender;
    },
    get feil() {
      return sendefeil;
    },
    get sendeavvisning() {
      return sendeavvisning;
    },
    get nummerEndret() {
      return nummerEndret;
    },
    get usikkertUtfall() {
      return ventende !== null;
    },
    // Skjemaet har bare ett brev, så det ventende forsøket er alltid brevet i kontrollen.
    venterPaa: () => ventende !== null,
    send(_kommando, brev) {
      if (!brev) return Promise.resolve(false);
      const utkast = utfylling();
      const { opprettelse, paaberopelse } = kommandoene(utkast, KJERNE);
      const kontrollertBrev = kontroll && {
        avsnitt: $state.snapshot(kontroll.avsnitt),
        brevhode: $state.snapshot(kontroll.brevhode),
        merking: kontroll.merking,
        deresRef: $state.snapshot(kontroll.deresRef),
        tittel: kontroll.tittel,
        rammetekst: $state.snapshot(kontroll.rammetekst),
      };
      return sendForsok({
        sakId: sakId!,
        opprettelse,
        paaberopelse,
        brev,
        utkast,
        kontrollertBrev: kontrollertBrev ?? undefined,
      });
    },
    async provIgjen() {
      return ventende && !sender ? sendForsok($state.snapshot(ventende)) : false;
    },
    fjernFeil() {
      sendefeil = null;
      sendeavvisning = null;
      nummerEndret = false;
    },
  };

  // Feil for et felt som ikke lenger vises, står ikke i oppsummeringen (F-4).
  function vises(f: string) {
    if (f === 'dato') return !!felt.datotekst;
    if (f === 'endringsordre') return felt.endringsordre;
    return true;
  }

  const FELTENE = [
    'forhold',
    'tittel',
    'beskrivelse',
    'dato',
    'endringsordre',
    'vedlegg',
    'kjernen',
  ];
  const synligeFeil = $derived(FELTENE.filter((f) => feil[f] && vises(f)));
</script>

{#if kontroll && valgt && tillegg}
  {@render tillegg.kontroll(kontroll, utfylling(), () => (kontroll = null))}
{:else if kontroll && valgt}
  <Brevkontroll
    kjernesak={sending}
    gjenopptar={!!startForsok}
    {...kontroll}
    svarerPaa={null}
    virkninger={[NYSAK.virkning]}
    sendTekst={NYSAK.sendTekst}
    tilbakeTil={NYSAK.tilbakeTil}
    usikkert={NYSAK.usikkert}
    ontilbake={() => (kontroll = null)}
    onsendt={() => onsendt?.(sakId!)}
  />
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
            mangler={synligeFeil.map((f) => ({ felt: id(f), tekst: feil[f], post: null }))}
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
                <Knapp variant="lenke" onclick={endre}>{NYSAK.endre}</Knapp>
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
                            checked={forhold?.kode === f.kode}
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
              bind:verdi={tittel}
              paakrevd
              feil={feil.tittel ?? null}
              oninput={() => delete feil.tittel}
            />
          {/if}

          <Tekstomraade
            id={id('beskrivelse')}
            etikett={felt.beskrivelse}
            hjelp={NYSAK.beskrivelseHjelp}
            rader={6}
            bind:verdi={beskrivelse}
            paakrevd
            feil={feil.beskrivelse ?? null}
            oninput={() => delete feil.beskrivelse}
          />

          {#if felt.datotekst}
            <Datofelt
              id={id('dato')}
              etikett={felt.datotekst}
              maks={iDag}
              bind:verdi={dato}
              paakrevd
              feil={feil.dato ?? null}
              oninput={() => delete feil.dato}
            />
          {/if}

          {#if felt.endringsordre}
            <Linjefelt
              id={id('endringsordre')}
              etikett={NYSAK.endringsordre}
              hjelp={NYSAK.endringsordreHjelp}
              bredde="kort"
              bind:verdi={endringsordre}
              paakrevd
              feil={feil.endringsordre ?? null}
              oninput={() => delete feil.endringsordre}
            />
          {/if}

          <Filvalg
            id={id('vedlegg')}
            etikett={NYSAK.vedlegg}
            valgfri
            hjelp={NYSAK.vedleggHjelp}
            grense={vedleggsgrensen}
            bind:vedlegg
            bind:laster={
              () => lasterOpp,
              (v) => {
                lasterOpp = v;
                if (!v) delete feil.vedlegg;
              }
            }
            feil={feil.vedlegg ?? null}
          />

          {@render tillegg?.felt(forhold)}
          {#if feil.kjernen}<p class="feil" id={id('kjernen')}>{feil.kjernen}</p>{/if}

          <div class="fot">
            <div class="handlinger">
              <Knapp variant="primaer" onclick={seBrevet}>{NYSAK.seBrevet}</Knapp>
              <Forkastutkast
                knapp={NYSAK.avbryt}
                tittel={saken ? NYSAK.iSaken.forkastTittel : NYSAK.forkastTittel}
                tekst={saken ? NYSAK.iSaken.forkastTekst : NYSAK.forkastTekst}
                onforkast={onavbrutt}
              />
            </div>
            <p class="sendes-til">
              {tillegg
                ? 'Brukerprøve · Ingenting sendes eller lagres.'
                : saken
                  ? NYSAK.iSaken.sendesTil
                  : NYSAK.sendesTil}
            </p>
          </div>
        </div>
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
        <Tidslinje brev={[]} datoer={[]} utfylt={tidslinja} />
      </div>
    {/snippet}
  </Arbeidsflate>
{/if}

<style>
  /* Skjemaet står i utkastkortet, som i de andre skjemaene (svaret på S-4 i BF-10). */
  .nysak {
    display: grid;
    gap: var(--spacing-6);
    padding: var(--spacing-6) 0 var(--spacing-4);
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
  .fot {
    display: grid;
    gap: var(--spacing-2);
    padding-top: var(--spacing-2);
  }
  /* Som foten i `Brevskjema` (#3020). */
  .handlinger {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-3) var(--spacing-4);
    align-items: center;
  }
</style>
