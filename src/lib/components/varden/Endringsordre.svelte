<!--
  Skjemaet for endringsordren (BF-06, skissen `endringsordre-v12.html`, #3000): byggherren legger
  til hele KOE-saker (EO-U39 punkt 5), beskriver endringen (punkt 20) og svarer på om den har
  konsekvenser, og kontrollerer brevet før det sendes. EO-saken finnes først når endringsordren er
  sendt, så skjemaet sender gjennom grensen `send`. Postene om vederlag og frist og godkjenningen
  kommer med del 2 av #2999 og #818, så brevet sendes direkte.
-->
<script lang="ts">
  import { KJERNE } from '#kjerne/versjon.ts';
  import { brevmerking } from '#kjerne/format/brevet.ts';
  import { endringsordretittel } from '#kjerne/frosset/brevtekst.ts';
  import { opplistet } from '#kjerne/frosset/ordlyd.ts';
  import { endringsordreMotNySak, type Saksmerking } from '#lib/kjernesak/brevtekst.ts';
  import {
    erKvittertBrevMangler,
    PROGRAMFEIL,
    sendeavvisningFra,
    tekstenKanVaereUtdatert,
    type Sendeavvisning,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { sendForsoek } from '#lib/kjernesak/forsoek.ts';
  import { tick, untrack } from 'svelte';
  import { Plus } from 'lucide-svelte';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brevkontroll, { detSomKontrolleres, kontrollbrev } from './Brevkontroll.svelte';
  import Forkastutkast from './Forkastutkast.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import Knapp from './Knapp.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Manglene from './Manglene.svelte';
  import Panelramme from './Panelramme.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Utkastkort from './Utkastkort.svelte';
  import Valg from './Valg.svelte';
  import { fokuser } from './mangler';
  import { SMAL, medietreff } from './medie.svelte';
  import type { Brevsending, Kontrollbrev } from './nysak';
  import {
    kommandoen,
    konsekvenstekst,
    omfattet,
    sakensNavn,
    versjonene,
    type EoUtfylling,
    type KoeISkjemaet,
    type SendEndringsordre,
    type Utstedelsesforsoek,
  } from './endringsordre';
  import { ENDRINGSORDREN, SAKSLISTE } from './tekster';

  let {
    sakId,
    send,
    hentMerking,
    kandidater,
    hentSak,
    onsendt,
    onavbrutt,
    onpanel,
  }: {
    /** ID-en EO-saken får, bestemt før sendingen, fordi brevet har saksnummeret (LV-U4). */
    sakId: string;
    send: SendEndringsordre;
    /** Nummeret EO-saken vil få og kontraktsforkortelsen (LV-U46). */
    hentMerking: () => Promise<Saksmerking>;
    /** KOE-sakene i prosjektet byggherren kan legge til, i rekkefølgen i sakslisten. */
    kandidater: readonly Pick<KoeISkjemaet, 'sakId' | 'tittel' | 'sakskode'>[];
    /** Saken med journalen og versjonen, lest når byggherren legger den til. */
    hentSak: (sakId: string) => Promise<KoeISkjemaet>;
    onsendt: (sakId: string) => void;
    onavbrutt: () => void;
    /** Tittelen, til panelet til venstre. */
    onpanel?: (p: { tittel: string }) => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  let u = $state<EoUtfylling>({
    tittel: '',
    beskrivelse: '',
    harKonsekvenser: null,
    sha: false,
    kvalitet: false,
    annet: false,
    konsekvensbeskrivelse: '',
  });
  let sakene = $state<KoeISkjemaet[]>([]);
  let henter = $state<string[]>([]);
  let hentefeil = $state<string | null>(null);
  let velgerAapen = $state(false);
  let feil = $state<Record<string, string>>({});
  let oppsummering = $state<HTMLElement | null>(null);
  let merking = $state<Saksmerking | null>(null);
  let kontroll = $state<(Kontrollbrev & { kommando: Record<string, unknown> }) | null>(null);
  const smal = medietreff(SMAL);

  untrack(() => hentMerking()).then(
    (m) => (merking = m),
    (e) => console.error(e)
  );

  const ledige = $derived(
    kandidater.filter((k) => !sakene.some((s) => s.sakId === k.sakId) && !henter.includes(k.sakId))
  );
  const hode = $derived({
    tittel: merking ? endringsordretittel(merking.sakskode) : ENDRINGSORDREN.tittel,
    nummer: 1,
    merking:
      merking?.kontraktsforkortelse && merking.sakskode
        ? brevmerking(merking.kontraktsforkortelse, merking.sakskode, 1)
        : null,
  });
  $effect(() => onpanel?.({ tittel: u.tittel }));

  // Panelet viser punktene i brevet i brevets rekkefølge (U-23 i BF-06).
  const punktene = $derived([
    {
      id: id('endringen'),
      tittel: ENDRINGSORDREN.endringen,
      status: u.beskrivelse.trim() ? ENDRINGSORDREN.beskrevet : ENDRINGSORDREN.ikkeBeskrevet,
    },
    {
      id: id('konsekvensene'),
      tittel: ENDRINGSORDREN.konsekvenser,
      status: konsekvenstekst(u),
    },
  ]);

  // Fokus står på velgeren når den åpnes, og på «Legg til sak» når den lukkes (uu-sjekk).
  async function velger(aapen: boolean) {
    velgerAapen = aapen;
    await tick();
    document
      .getElementById(aapen ? id('velger') : id('leggtil'))
      ?.querySelector<HTMLElement>('button')
      ?.focus();
  }

  async function leggTil(k: Pick<KoeISkjemaet, 'sakId' | 'tittel' | 'sakskode'>) {
    void velger(false);
    hentefeil = null;
    henter = [...henter, k.sakId];
    try {
      const sak = await hentSak(k.sakId);
      sakene = [...sakene, sak];
      delete feil.sakene;
    } catch (e) {
      console.error(e);
      hentefeil = ENDRINGSORDREN.sakenKunneIkkeHentes(sakensNavn(k));
    } finally {
      henter = henter.filter((s) => s !== k.sakId);
    }
  }

  function fjern(sakIdSomFjernes: string) {
    sakene = sakene.filter((s) => s.sakId !== sakIdSomFjernes);
    delete feil.sakene;
  }

  /** Brevet med nummeret EO-saken vil få nå (LV-U46), eller en feil ved feltet. */
  async function brevet() {
    try {
      merking = await hentMerking();
    } catch (e) {
      console.error(e);
      return null;
    }
    try {
      return endringsordreMotNySak(
        { ...kommandoen(u, sakene) },
        sakId,
        merking,
        omfattet(sakene),
        KJERNE
      );
    } catch (e) {
      console.error(e);
      return { programfeil: PROGRAMFEIL };
    }
  }

  async function seBrevet() {
    const ny: Record<string, string> = {};
    if (!u.tittel.trim()) ny.tittel = ENDRINGSORDREN.skrivTittelen;
    if (!u.beskrivelse.trim()) ny.beskrivelse = ENDRINGSORDREN.beskrivEndringen;
    if (u.harKonsekvenser === null) ny.konsekvenser = ENDRINGSORDREN.svarPaaKonsekvenser;
    else if (u.harKonsekvenser && !u.sha && !u.kvalitet && !u.annet)
      ny.hvilke = ENDRINGSORDREN.velgKonsekvens;
    if (henter.length) ny.sakene = ENDRINGSORDREN.ventPaaSakene;
    if (!Object.keys(ny).length) {
      const brev = await brevet();
      const lest = kontrollbrev(brev);
      if (!brev) ny.kjernen = ENDRINGSORDREN.ingenMerking;
      else if ('programfeil' in brev) ny.kjernen = brev.programfeil;
      // Avvisningen omtaler saken som hindrer, så den står ved sakene (EO-U39 punkt 7 og 8, MM-U2).
      else if ('avvisning' in brev) ny.sakene = brev.avvisning.melding;
      else if (lest) {
        feil = {};
        kontroll = { ...lest, kommando: { ...kommandoen(u, sakene) } };
        return;
      }
    }
    feil = ny;
    await fokuser(() => oppsummering);
  }

  let sender = $state(false);
  let sendefeil = $state<string | null>(null);
  let sendeavvisning = $state<Sendeavvisning | null>(null);
  let nummerEndret = $state(false);
  let ventende = $state<Utstedelsesforsoek | null>(null);

  async function sendForsok(forsok: Utstedelsesforsoek): Promise<boolean> {
    sender = true;
    sendefeil = null;
    sendeavvisning = null;
    nummerEndret = false;
    try {
      const utfall = await sendForsoek(forsok, send);
      if (utfall.lagret || erKvittertBrevMangler(utfall.feil)) {
        ventende = null;
        return true;
      }
      ventende = utfall.ventende;
      const e = utfall.feil;
      sendeavvisning = sendeavvisningFra(e);
      sendefeil = e instanceof Error ? e.message : String(e);
      if (tekstenKanVaereUtdatert(e) && kontroll) {
        // Byggherren ser brevet med det nye nummeret og kontrollerer det på nytt (LV-U46).
        const foer = kontroll.merking;
        const lest = kontrollbrev(await brevet());
        if (lest && detSomKontrolleres(lest) !== detSomKontrolleres(kontroll)) {
          kontroll = { ...kontroll, ...lest };
          nummerEndret = lest.merking !== foer;
        }
      }
      return false;
    } finally {
      sender = false;
    }
  }

  const sending: Brevsending = {
    part: 'BH',
    get saksbilde() {
      return { tittel: u.tittel.trim() };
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
    venterPaa: () => ventende !== null,
    send(_kommando, brev) {
      if (!brev) return Promise.resolve(false);
      return sendForsok({
        sakId,
        kommando: { ...kommandoen(u, sakene), ...brev },
        versjoner: versjonene(sakene),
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

  // U-28 i BF-06: bare sakene som lukkes, står i den røde flaten (EO-U39 punkt 8 og 12).
  const virkninger = $derived(
    sakene.length === 0
      ? [ENDRINGSORDREN.sendes]
      : sakene.length === 1
        ? [ENDRINGSORDREN.lukkes(sakensNavn(sakene[0]))]
        : [ENDRINGSORDREN.lukkesFlere(opplistet(sakene.map(sakensNavn)))]
  );

  const FELTENE = ['sakene', 'tittel', 'beskrivelse', 'konsekvenser', 'hvilke', 'kjernen'];
  const synligeFeil = $derived(
    FELTENE.filter((f) => feil[f] && (f !== 'hvilke' || u.harKonsekvenser === true))
  );
</script>

{#if kontroll}
  <Brevkontroll
    kjernesak={sending}
    {...kontroll}
    svarerPaa={null}
    {virkninger}
    kanIkkeGjoeresOm={sakene.length > 0}
    bekreftelse={sakene.length ? ENDRINGSORDREN.kontrollert : undefined}
    sendTekst={ENDRINGSORDREN.sendTekst}
    tilbakeTil={ENDRINGSORDREN.tilbakeTil}
    usikkert={ENDRINGSORDREN.usikkert}
    ontilbake={() => (kontroll = null)}
    onsendt={() => onsendt(sakId)}
  />
{:else}
  <Arbeidsflate>
    {#snippet hoved()}
      {#if smal.treff}<Skjemasteg />{/if}
      <Utkastkort
        id={id('utkast')}
        {...hode}
        avsender="BH"
        nivaa={1}
        visMerke={smal.treff}
        novalidate
        onsubmit={seBrevet}
      >
        {#if synligeFeil.length}
          <Manglene
            tittel={ENDRINGSORDREN.mangler}
            mangler={synligeFeil.map((f) => ({ felt: id(f), tekst: feil[f], post: null }))}
            bind:element={oppsummering}
          />
        {/if}
        <div class="skjema">
          <Spoersmaal
            id={id('sakene-tittel')}
            tittel={ENDRINGSORDREN.sakene}
            anker={id('omfatter')}
          >
            <!-- Mål for lenken i oppsummeringen over feilene. -->
            <div id={id('sakene')} tabindex="-1" class="maal">
              {#if feil.sakene}<p class="feil">{feil.sakene}</p>{/if}
              {#if sakene.length || henter.length}
                <ul class="sakene">
                  {#each sakene as s (s.sakId)}
                    <li>
                      <span class="kode"
                        >{s.sakskode ? sakensNavn(s) : ENDRINGSORDREN.utenKode}</span
                      >
                      <span class="sakstittel">{s.tittel ?? SAKSLISTE.utenTittel}</span>
                      <Knapp
                        variant="lenke"
                        kompakt
                        aria-label={ENDRINGSORDREN.fjernSak(sakensNavn(s))}
                        onclick={() => fjern(s.sakId)}>{ENDRINGSORDREN.fjern}</Knapp
                      >
                    </li>
                  {/each}
                  {#each henter as h (h)}
                    <li class="henter" role="status">{ENDRINGSORDREN.henterSaken}</li>
                  {/each}
                </ul>
              {:else}
                <p class="dempet">{ENDRINGSORDREN.ingenSaker}</p>
              {/if}
              {#if hentefeil}<p class="feil" role="alert">{hentefeil}</p>{/if}
              {#if velgerAapen}
                <div
                  class="velger"
                  id={id('velger')}
                  role="group"
                  aria-labelledby={id('velger-tittel')}
                >
                  <p class="velgertittel" id={id('velger-tittel')}>{ENDRINGSORDREN.velgSak}</p>
                  {#if ledige.length}
                    <ul class="kandidater">
                      {#each ledige as k (k.sakId)}
                        <li>
                          <button type="button" class="kandidat" onclick={() => leggTil(k)}>
                            <span class="kode"
                              >{k.sakskode ? sakensNavn(k) : ENDRINGSORDREN.utenKode}</span
                            >
                            <span class="sakstittel">{k.tittel ?? SAKSLISTE.utenTittel}</span>
                          </button>
                        </li>
                      {/each}
                    </ul>
                  {:else}
                    <p class="dempet">{ENDRINGSORDREN.ingenSakerAaLeggeTil}</p>
                  {/if}
                  <Knapp variant="lenke" iFlukt onclick={() => velger(false)}
                    >{ENDRINGSORDREN.lukkVelgeren}</Knapp
                  >
                </div>
              {:else}
                <span id={id('leggtil')}>
                  <Knapp variant="lenke" iFlukt onclick={() => velger(true)}
                    ><Plus size={16} aria-hidden="true" />{ENDRINGSORDREN.leggTilSak}</Knapp
                  >
                </span>
              {/if}
            </div>
            <Linjefelt
              id={id('tittel')}
              etikett={ENDRINGSORDREN.sakstittel}
              hjelp={ENDRINGSORDREN.sakstittelHjelp}
              bredde="tekst"
              bind:verdi={u.tittel}
              paakrevd
              feil={feil.tittel ?? null}
              oninput={() => delete feil.tittel}
            />
          </Spoersmaal>

          <Spoersmaal
            id={id('endringen-tittel')}
            tittel={ENDRINGSORDREN.endringen}
            hjemmel={['31.3']}
            anker={id('endringen')}
          >
            <Tekstomraade
              id={id('beskrivelse')}
              etikett={ENDRINGSORDREN.beskrivelse}
              hjelp={ENDRINGSORDREN.beskrivelseHjelp}
              rader={6}
              bind:verdi={u.beskrivelse}
              paakrevd
              feil={feil.beskrivelse ?? null}
              oninput={() => delete feil.beskrivelse}
            />
          </Spoersmaal>

          <Spoersmaal
            id={id('konsekvenser-tittel')}
            tittel={ENDRINGSORDREN.konsekvenser}
            anker={id('konsekvensene')}
          >
            <div id={id('konsekvenser')} tabindex="-1">
              <Valg
                navn={id('har-konsekvenser')}
                spoersmaal={ENDRINGSORDREN.harKonsekvenser}
                valg={[
                  { verdi: true, tekst: ENDRINGSORDREN.ja },
                  { verdi: false, tekst: ENDRINGSORDREN.nei },
                ]}
                bind:verdi={
                  () => u.harKonsekvenser,
                  (v) => {
                    u.harKonsekvenser = v;
                    delete feil.konsekvenser;
                  }
                }
                feil={feil.konsekvenser ?? null}
              />
            </div>
            {#if u.harKonsekvenser}
              <fieldset class="gruppe" id={id('hvilke')} tabindex="-1">
                <legend>{ENDRINGSORDREN.hvilke}</legend>
                {#if feil.hvilke}<p class="feil">{feil.hvilke}</p>{/if}
                <div class="avkrysningene">
                  {#each ['sha', 'kvalitet', 'annet'] as const as k (k)}
                    <label class:valgt={u[k]}>
                      <input
                        type="checkbox"
                        bind:checked={u[k]}
                        onchange={() => delete feil.hvilke}
                      />
                      {ENDRINGSORDREN[k]}
                    </label>
                  {/each}
                </div>
              </fieldset>
              <Tekstomraade
                id={id('konsekvensbeskrivelse')}
                etikett={ENDRINGSORDREN.konsekvensbeskrivelse}
                rader={3}
                vokser
                valgfri
                bind:verdi={u.konsekvensbeskrivelse}
              />
            {/if}
          </Spoersmaal>

          {#if feil.kjernen}<p class="feil" id={id('kjernen')}>{feil.kjernen}</p>{/if}
          <div class="handlinger">
            <Forkastutkast
              knapp={ENDRINGSORDREN.avbryt}
              tittel={ENDRINGSORDREN.forkastTittel}
              tekst={ENDRINGSORDREN.forkastTekst}
              onforkast={onavbrutt}
            />
          </div>
        </div>
      </Utkastkort>
    {/snippet}
    {#snippet hoeyre()}
      <Panelramme fast stegene>
        <Kravpunkter tittel={ENDRINGSORDREN.panel} punkter={punktene} handling={sendeknapp} />
      </Panelramme>
    {/snippet}
  </Arbeidsflate>
{/if}

{#snippet sendeknapp()}
  <Knapp variant="primaer" onclick={seBrevet}>{ENDRINGSORDREN.seBrevet}</Knapp>
  <p class="sendes-til">{ENDRINGSORDREN.sendesTil}</p>
{/snippet}

<style>
  .skjema {
    display: grid;
    padding-bottom: var(--spacing-4);
  }
  .maal {
    display: grid;
    gap: var(--spacing-3);
  }
  .maal:focus {
    outline: none;
  }
  .sakene,
  .kandidater {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: var(--rule);
  }
  .sakene li {
    display: grid;
    grid-template-columns: 7ch 1fr auto;
    gap: var(--spacing-3);
    align-items: center;
    min-height: 44px;
    border-bottom: var(--rule);
  }
  .sakene li.henter {
    display: flex;
    color: var(--ink-3);
  }
  .kode {
    font-variant-numeric: tabular-nums;
    color: var(--ink);
    font-weight: 500;
    white-space: nowrap;
  }
  .sakstittel {
    color: var(--ink-2);
    min-width: 0;
  }
  .velger {
    display: grid;
    gap: var(--spacing-2);
    justify-items: start;
    padding: var(--spacing-4);
    border: var(--rule);
    border-radius: var(--r-kort);
  }
  .velgertittel {
    margin: 0;
    font-weight: 600;
    color: var(--ink);
  }
  .kandidater {
    width: 100%;
  }
  .kandidater li {
    border-bottom: var(--rule);
  }
  .kandidat {
    display: grid;
    grid-template-columns: 7ch 1fr;
    gap: var(--spacing-3);
    width: 100%;
    min-height: 44px;
    align-items: center;
    padding: var(--spacing-1) var(--spacing-2);
    border: 0;
    border-radius: var(--r-felt);
    background: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .kandidat:hover {
    background: var(--canvas);
  }
  .kandidat:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .gruppe {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
    border: 0;
    padding: 0;
    margin: 0;
  }
  .gruppe:focus {
    outline: none;
  }
  .gruppe legend {
    font-weight: 600;
    color: var(--ink);
    margin-bottom: var(--spacing-1);
  }
  /* Samme høyde og flate som valgkortene i `Valg`, så målet er stort nok (WCAG 2.5.5). */
  /* Kortene på én rad, som «Ja» og «Nei» over (`Valg`, prototypen). */
  .avkrysningene {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-2);
  }
  .gruppe label {
    display: flex;
    align-items: center;
    gap: var(--spacing-3);
    min-height: 48px;
    padding: 0 var(--spacing-4);
    border: 1px solid var(--rule-strong-color);
    border-radius: var(--r-felt);
    background: var(--surface);
    color: var(--ink);
    font-weight: 500;
    cursor: pointer;
  }
  .gruppe label:hover {
    background: var(--surface-inset);
  }
  .gruppe label.valgt {
    background: var(--surface-selected);
    border-color: var(--ink);
  }
  .gruppe label:has(input:focus-visible) {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .dempet {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  .feil {
    margin: 0;
    color: var(--danger);
    font-size: 14px;
    font-weight: 500;
  }
  .sendes-til {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  .handlinger {
    padding-top: var(--spacing-6);
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-3);
    align-items: center;
  }
</style>
