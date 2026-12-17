<!--
  Skjemaet for endringsordren (BF-06, skissen `endringsordre-v12.html`, #3000): byggherren legger
  til hele KOE-saker (EO-U39 punkt 5), beskriver endringen (punkt 20) og svarer på om den har
  konsekvenser, og kontrollerer brevet før det sendes. EO-saken finnes først når endringsordren er
  sendt, så skjemaet sender gjennom grensen `send`. Postene om vederlag og frist og godkjenningen
  kommer med del 2 av #2999 og #818, så brevet sendes direkte.
-->
<script lang="ts">
  import type { Saksmerking } from '#lib/kjernesak/brevtekst.ts';
  import type { Utstedelse } from '#kjerne/kommandoer/endringsordre.ts';
  import { endringsordreMotNySak, endringsordrensHode } from '#lib/kjernesak/endringsordre.ts';
  import { PROGRAMFEIL } from '#lib/kjernesak/kontekst.svelte.ts';
  import { Nysaksending } from './nysaksending.svelte';
  import { tick, untrack } from 'svelte';
  import { Plus } from 'lucide-svelte';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brevkontroll, { detSomKontrolleres, kontrollbrev } from './Brevkontroll.svelte';
  import Forkastutkast from './Forkastutkast.svelte';
  import Knapperad from './Knapperad.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import Knapp from './Knapp.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Manglene from './Manglene.svelte';
  import Panelramme from './Panelramme.svelte';
  import Skjemafot from './Skjemafot.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Utkastkort from './Utkastkort.svelte';
  import { fokuser } from './mangler';
  import { SMAL, medietreff } from './medie.svelte';
  import type { Kontrollbrev } from './nysak';
  import {
    kommandoen,
    konsekvenstekst,
    omfattet,
    sakensNavn,
    versjonene,
    type EoUtfylling,
    type Kandidat,
    type KoeISkjemaet,
    type SendEndringsordre,
    type Utstedelsesforsoek,
  } from './endringsordre';
  import { ENDRINGSORDREN, SAKSLISTE, kravnavn } from './tekster';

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
    kandidater: readonly Kandidat[];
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
  const hode = $derived(
    merking ? endringsordrensHode(merking) : { tittel: ENDRINGSORDREN.tittel, nummer: 1 }
  );
  $effect(() => onpanel?.({ tittel: u.tittel }));

  // Streken står ved det første punktet som trenger et svar, i skjemaet og i panelet (system.md).
  const venter = $derived(
    !u.tittel.trim()
      ? 'sakene'
      : !u.beskrivelse.trim()
        ? 'endringen'
        : u.harKonsekvenser === null || (u.harKonsekvenser && !u.sha && !u.kvalitet && !u.annet)
          ? 'konsekvensene'
          : null
  );

  // Panelet viser punktene i brevet i brevets rekkefølge (U-23 i BF-06).
  const punktene = $derived([
    {
      id: id('endringen'),
      tittel: ENDRINGSORDREN.endringen,
      hjemmel: ['31.3'],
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

  async function leggTil(k: Kandidat) {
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

  /**
   * Kommandoen og sakene slik skjemaet var da byggherren ba om brevet. Brevkontrollen viser brevet
   * av dem, og sendingen sender dem, også om skjemaet endres mens nummeret hentes (MM-U32, MM-U58).
   */
  let grunnlaget = $state.raw<{ kommando: Utstedelse; sakene: KoeISkjemaet[] } | null>(null);

  /** Brevet med nummeret EO-saken vil få nå (LV-U46), eller en feil ved feltet. */
  async function brevet(g: { kommando: Utstedelse; sakene: KoeISkjemaet[] }) {
    try {
      merking = await hentMerking();
    } catch (e) {
      console.error(e);
      return null;
    }
    try {
      return endringsordreMotNySak(g.kommando, sakId, merking, omfattet(g.sakene));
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
      const g = {
        kommando: kommandoen($state.snapshot(u), $state.snapshot(sakene)),
        sakene: $state.snapshot(sakene),
      };
      const brev = await brevet(g);
      const lest = kontrollbrev(brev);
      if (!brev) ny.kjernen = ENDRINGSORDREN.ingenMerking;
      else if ('programfeil' in brev) ny.kjernen = brev.programfeil;
      // Avvisningen omtaler saken som hindrer, så den står ved sakene (EO-U39 punkt 7 og 8, MM-U2).
      else if ('avvisning' in brev) ny.sakene = brev.avvisning.melding;
      else if (lest) {
        feil = {};
        grunnlaget = g;
        kontroll = { ...lest, kommando: { ...g.kommando } };
        return;
      }
    }
    feil = ny;
    await fokuser(() => oppsummering);
  }

  /** Brevet med nummeret EO-saken får nå. Byggherren kontrollerer det på nytt når det er endret (LV-U46). */
  async function nyttBrev(): Promise<boolean> {
    if (!kontroll || !grunnlaget) return false;
    const foer = kontroll.merking;
    const lest = kontrollbrev(await brevet(grunnlaget));
    if (!lest || detSomKontrolleres(lest) === detSomKontrolleres(kontroll)) return false;
    kontroll = { ...kontroll, ...lest };
    return lest.merking !== foer;
  }

  const sendingen = new Nysaksending<Utstedelsesforsoek>((f) => send(f), nyttBrev);
  const sending = sendingen.brevsending(
    'BH',
    () => u.tittel.trim(),
    (brev) =>
      grunnlaget
        ? sendingen.forsoek({
            sakId,
            kommando: { ...grunnlaget.kommando, ...brev },
            versjoner: versjonene(grunnlaget.sakene),
          })
        : Promise.resolve(false)
  );

  // U-28 i BF-06: bare sakene som lukkes, står i den røde flaten (EO-U39 punkt 8 og 12).
  const virkninger = $derived(
    sakene.length
      ? [
          ENDRINGSORDREN.lukkes(sakene.map(sakensNavn)),
          ...sakene.flatMap((s) => {
            const krav = kandidater.find((k) => k.sakId === s.sakId)?.kravUtenSvar ?? [];
            return krav.length ? [ENDRINGSORDREN.ubesvartKrav(sakensNavn(s), kravnavn(krav))] : [];
          }),
        ]
      : [ENDRINGSORDREN.sendes]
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
      {#if smal.treff}<Skjemasteg onkontroll={seBrevet} />{/if}
      <Utkastkort
        id={id('utkast')}
        {...hode}
        avsender="BH"
        nivaa={1}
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
            aktiv={venter === 'sakene'}
          >
            <!-- Mål for lenken i oppsummeringen over feilene. -->
            <div
              id={id('sakene')}
              tabindex="-1"
              class="maal"
              role="group"
              aria-labelledby={id('sakene-tittel')}
              aria-describedby={feil.sakene ? id('sakene-feil') : undefined}
            >
              {#if feil.sakene}<p class="feil" id={id('sakene-feil')}>{feil.sakene}</p>{/if}
              {#if sakene.length || henter.length}
                <ul class="sakene">
                  {#each sakene as s (s.sakId)}
                    <li class="linje">
                      <p class="navn">
                        <span class="betegnelse"
                          >{s.sakskode ? sakensNavn(s) : ENDRINGSORDREN.utenKode}</span
                        >
                        <span class="beskrivelse">{s.tittel ?? SAKSLISTE.utenTittel}</span>
                      </p>
                      <Knapp
                        variant="lenke"
                        kompakt
                        dempet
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
                <div class="leggtil" id={id('leggtil')}>
                  <Knapp variant="lenke" iFlukt onclick={() => velger(true)}
                    ><Plus size={16} aria-hidden="true" />{ENDRINGSORDREN.leggTilSak}</Knapp
                  >
                </div>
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
            aktiv={venter === 'endringen'}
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
            aktiv={venter === 'konsekvensene'}
          >
            <Knapperad
              navn={id('konsekvenser')}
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
            {#if u.harKonsekvenser}
              <fieldset
                class="gruppe"
                id={id('hvilke')}
                tabindex="-1"
                aria-describedby={feil.hvilke ? id('hvilke-feil') : undefined}
              >
                <legend>{ENDRINGSORDREN.hvilke}</legend>
                {#if feil.hvilke}<p class="feil" id={id('hvilke-feil')}>{feil.hvilke}</p>{/if}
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
        </div>
        <Skjemafot>
          {#snippet knapp()}
            <Knapp variant="primaer" onclick={seBrevet}>{ENDRINGSORDREN.seBrevet}</Knapp>
          {/snippet}
          <Forkastutkast
            tittel={ENDRINGSORDREN.forkastTittel}
            tekst={ENDRINGSORDREN.forkastTekst}
            onforkast={onavbrutt}
          />
        </Skjemafot>
      </Utkastkort>
    {/snippet}
    {#snippet hoeyre()}
      <Panelramme fast stegene onkontroll={seBrevet}>
        <Kravpunkter
          tittel={ENDRINGSORDREN.panel}
          punkter={punktene}
          venter={venter && venter !== 'sakene' ? id(venter) : null}
        />
      </Panelramme>
    {/snippet}
  </Arbeidsflate>
{/if}

<style>
  .skjema {
    display: grid;
  }
  /* Linja over foten skiller skjemaet fra knappen, som i `Brevskjema` (#3075). */
  .skjema > :global(.spoersmaal:last-of-type) {
    border-bottom: 0;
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
  /* Leselinja og «Legg til» som for kravpostene i `Vederlagskrav` (svar 17.12 i #3059). */
  .sakene li {
    border-bottom: var(--rule);
  }
  .linje {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-3);
    padding: var(--spacing-4) 0;
  }
  .navn {
    display: flex;
    gap: var(--spacing-3);
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
  }
  .betegnelse {
    flex: none;
    color: var(--brand);
    font-variant-numeric: tabular-nums;
  }
  .sakene li.henter {
    padding: var(--spacing-4) 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  .kode {
    font-variant-numeric: tabular-nums;
    color: var(--brand);
    font-weight: 600;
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
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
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
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--spacing-3);
    width: 100%;
    min-height: 44px;
    align-content: center;
    align-items: first baseline;
    padding: var(--spacing-1) var(--spacing-2);
    border: 0;
    border-radius: var(--r-felt);
    background: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .kandidat:hover {
    background: var(--surface);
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
  /* Kortene på én rad, som «Ja» og «Nei» over (`Valg`, prototypen). */
  .avkrysningene {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-2);
  }
  /* Samme høyde og flate som valgkortene i `Valg`, så målet er stort nok (WCAG 2.5.5). */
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
</style>
