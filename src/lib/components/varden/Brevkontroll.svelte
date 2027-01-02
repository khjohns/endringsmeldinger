<!--
  Brevet før sending (Varden, skjerm C): den låste teksten kjernen lager for kommandoen som
  lesespalte, og sendepanelet med virkningen av brevet. Kommandoen sendes med den
  teksten avsenderen har sett, og serveren avviser en annen (LV-U2). «Send» er alltid aktiv;
  mangler avkrysningen, står det ved den (MM-U32).
-->
<script module lang="ts">
  import type { Kontrollbrev } from './nysak';
  import { brevfeltene, harTekst, type Brev as Kjernebrev } from '#lib/kjernesak/brevtekst.ts';
  import { IKKE_SENDT, type Sendeavvisning } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Brevet } from './lesing';
  import type { ComponentProps } from 'svelte';
  import Framlegging from '#lib/components/godkjenning/Framlegging.svelte';

  /**
   * Det avsenderen godkjenner i brevet, som én tekst: endres en av delene, kontrolleres brevet
   * på nytt (LV-U2, LV-U46).
   */
  const kontrollerteFelt = ({ tittel, ...brev }: Kontrollbrev) =>
    brevfeltene({ ...brev, brevtittel: tittel });

  export const detSomKontrolleres = (b: Kontrollbrev): string =>
    JSON.stringify(kontrollerteFelt(b));

  /**
   * Et brev dette brevet står i forhold til, som «Forrige brev». `lenke` gjør henvisningen i
   * teksten til en lenke som viser brevet der utkastet står (system.md, «Det samme utenfor
   * tråden»).
   */
  export type Brevrelasjon = {
    hva: string;
    brev: string;
    lenke?: { tekst: string; brev: Brevet };
  };

  /** Det panelet for framleggingen trenger ut over brevet (`Framlegging`). */
  export type Framleggingen = Pick<
    ComponentProps<typeof Framlegging>,
    | 'kjernesak'
    | 'godkjenning'
    | 'versjon'
    | 'forrige'
    | 'onleggerfram'
    | 'onlagtfram'
    | 'onendret'
    | 'ontilsaken'
  >;

  /**
   * Det et skjema sender til brevkontrollen: kommandoen, brevet kjernen lager av den og det
   * panelet sier om sendingen (#1856).
   */
  export type TilBrevkontrollen = Kontrollbrev & {
    kommando: Record<string, unknown>;
    virkninger: string[];
    /**
     * Innleggene som viser til brevet aksepten gjelder, med overskriften (D-8 og U-7 i BF-03,
     * MM-U47 punkt 4).
     */
    innleggene?: { tittel: string; rader: string[] } | null;
  };

  /**
   * Brevet til kontrollen, eller `null` når kjernen ikke lager et brev med tekst: en avvisning,
   * en programfeil, saken uten merking eller et brev uten tekst, som et registrert brev. Årsaken
   * står i `b`, og `brevaarsak(b)` er `null` for de to siste.
   */
  export function kontrollbrev(
    b: Kjernebrev | { programfeil: string } | null
  ): Kontrollbrev | null {
    if (!harTekst(b)) return null;
    return {
      avsnitt: b.avsnitt,
      brevhode: b.brevhode,
      merking: b.merking,
      deresRef: b.deresRef,
      tittel: b.brevtittel,
      ...(b.rammetekst === undefined ? {} : { rammetekst: b.rammetekst }),
      ...(b.blankettramme === undefined ? {} : { blankettramme: b.blankettramme }),
      inndeling: b.inndeling,
    };
  }
</script>

<script lang="ts">
  import { Send } from 'lucide-svelte';
  import { onMount, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import type { Part } from '#kjerne/typer.ts';
  import type { Brevref } from './lesing';
  import type { Brevsending } from './nysak';
  import { medietreff, SMAL } from './medie.svelte';
  import { fokuser } from './mangler';
  import Brev from './Brev.svelte';
  import Brevsteg from './Brevsteg.svelte';
  import Knapp from './Knapp.svelte';
  import Tilbakelenke from './Tilbakelenke.svelte';
  import Melding from './Melding.svelte';
  import { BREVKONTROLL, BREVSTEG, GODKJENNINGEN, SENDEFEIL, USIKKERT_UTFALL } from './tekster';
  import { PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';

  let {
    kjernesak,
    kommando,
    avsnitt,
    merking,
    deresRef,
    brevhode,
    tittel,
    rammetekst,
    blankettramme,
    inndeling,
    svarerPaa,
    relasjoner = [],
    lesBrevet,
    henvisning = BREVKONTROLL.svarerPaa,
    virkninger,
    innleggene = null,
    kanIkkeGjoeresOm = false,
    sendTekst,
    bekreftelse = BREVKONTROLL.kontrollert,
    tilbakeTil,
    visTilbake = true,
    gjenopptar = false,
    usikkert = USIKKERT_UTFALL,
    ontilbake,
    onsending,
    laast,
    onsendt,
    onavvist,
    utdatert = false,
    framlegging = null,
  }: TilBrevkontrollen & {
    /** Saken brevet sendes i. Ved en ny sak er det skjemaets sending (`NySak.svelte`). */
    kjernesak: Brevsending;
    svarerPaa: Brevref | null;
    /** Ordet foran brevet i `svarerPaa`: «Svarer på», eller «Viser til» for en korrigering. */
    henvisning?: string;
    /**
     * Brevene dette brevet står i forhold til, som «Erstatter» og «Viser til» for en ny versjon
     * (oppdragsgiver 06.11, PR 1650). De står i stedet for `svarerPaa`.
     */
    relasjoner?: Brevrelasjon[];
    /** Et brev slik det ble sendt, for lenken i en relasjon. Uten den står henvisningen som tekst. */
    lesBrevet?: Snippet<[Brevet]>;
    /**
     * Handlingen kan ikke gjøres om, som trekket av påberopelsen. Virkningen står da i svak rød,
     * bare her i brevkontrollen (oppdragsgiver 06.11, #1615).
     */
    kanIkkeGjoeresOm?: boolean;
    sendTekst: string;
    /** Det avsenderen bekrefter før sending, som brevet og sakene som lukkes (U-29 i BF-06). */
    bekreftelse?: string;
    tilbakeTil: string;
    visTilbake?: boolean;
    gjenopptar?: boolean;
    /** Meldingen etter et usikkert utfall. En ny sak sier at saken kan være opprettet (#1530). */
    usikkert?: { tittel: string; forklaring: string };
    ontilbake: () => void;
    /** Sendingen har begynt (`true`) eller er ferdig, også når den feilet. */
    onsending?: (paagaar: boolean) => void;
    /** Under meldingen om et gjenopptatt forsøk med usikkert utfall: veien ut når serveren ikke svarer klart. */
    laast?: Snippet;
    onsendt: () => void;
    /**
     * Sendingen ble ikke lagret. Saken kan være lastet på nytt, så eieren lager brevet igjen
     * mot saken slik den står (LV-U2, LV-U51, D-5 i BF-07). `avvist` er serverens avvisning av
     * dette brevet, eller `null` når det ikke ble sendt til serveren.
     */
    onavvist?: (avvist: Sendeavvisning | null) => void;
    /** Saken er endret siden brevet ble laget, så brevet sendes ikke, som når sendingen avvises. */
    utdatert?: boolean;
    /** Svaret legges fram for en godkjenner i stedet for å sendes (GFK-U34). */
    framlegging?: Framleggingen | null;
  } = $props();
  const uid = $props.id();
  const vindu = medietreff(SMAL);
  /** Brevet en lenke i relasjonene viser der utkastet står, til «Tilbake til utkastet». */
  let lest = $state<Brevet | null>(null);
  async function vis(b: Brevet | null) {
    if (sendesHer) return;
    lest = b;
    await fokuser(() => document.getElementById(`${uid}-brevet`));
  }
  let sendtMedMerking = $state<string | null>(null);
  const avvisningsstatus = $derived(kjernesak.sendeavvisning?.status);
  const nummerEndret = $derived(
    kjernesak.nummerEndret ||
      (avvisningsstatus === 409 && !!merking && !!sendtMedMerking && merking !== sendtMedMerking)
  );
  const teamhindring = $derived(kjernesak.sendeavvisning?.teamhindring);
  const avvisning = $derived.by(() => {
    if (nummerEndret) return SENDEFEIL.nyttNummer;
    if (teamhindring) return teamhindring;
    if (avvisningsstatus !== undefined && avvisningsstatus >= 500) return SENDEFEIL.serverfeil;
    return null;
  });
  const innlogging = $derived(
    page.url
      ? `${resolve('/login')}?return_to=${encodeURIComponent(page.url.pathname + page.url.search)}`
      : resolve('/login')
  );

  const punktene = $derived(avsnitt.flatMap((a) => (a.overskrift ? [a.overskrift] : [])));

  const avsender = $derived(kjernesak.part as Part);
  const mottaker = $derived<Part>(avsender === 'TE' ? 'BH' : 'TE');
  const mottakernavn = $derived(brevhode?.mottaker.organisasjon ?? stor(PARTEN[mottaker]));
  let godkjennernavn = $state<string | null>(null);
  let stilling = $state('');
  /** Brevet med begge underskriverne, slik det blir når det er godkjent (GFK-U34 punkt 6). */
  const medUnderskriverne = $derived.by(() => {
    if (!framlegging) return null;
    const b = framlegging.kjernesak.tilGodkjenning(kommando, {
      utarbeidetAv: {
        navn: brevhode?.avsender.navn ?? null,
        stilling: stilling.trim() || null,
      },
      stilling: null,
      godkjenner: godkjennernavn ?? GODKJENNINGEN.settes,
    });
    return harTekst(b) ? b : null;
  });
  const kontrollbrevet = $derived({
    avsnitt,
    brevhode,
    merking,
    deresRef,
    tittel,
    rammetekst,
    blankettramme,
    inndeling,
  });
  let kontrollert = $state(false);
  // Et brev som er endret, for eksempel med et nytt nummer eller en ny Deres ref., kontrolleres
  // på nytt (LV-U46, LV-U51).
  let kontrollertTekst: string | null = null;
  $effect.pre(() => {
    const naa = detSomKontrolleres(kontrollbrevet);
    if (kontrollertTekst !== null && naa !== kontrollertTekst) kontrollert = false;
    kontrollertTekst = naa;
  });
  let manglerKontroll = $state(false);
  let avkrysning = $state<HTMLInputElement | null>(null);
  let sendeknapp = $state<HTMLDivElement | null>(null);
  let sendeknappensHoeyde = $state(0);
  $effect(() => {
    if (!sendeknapp) return;
    const element = sendeknapp;
    const maal = () => (sendeknappensHoeyde = element.offsetHeight);
    maal();
    if (typeof ResizeObserver !== 'function') return;
    const observatoer = new ResizeObserver(maal);
    observatoer.observe(element);
    return () => observatoer.disconnect();
  });
  let stegviseren = $state<HTMLOListElement | null>(null);
  // Bare en feil fra sendingen her vises, ikke en som står igjen fra et tidligere forsøk (#1393).
  let harSendt = $state(false);
  /** Brevet her sendes, til utfallet er kjent og brevet er laget på nytt. */
  const sendesHer = $derived(kjernesak.sender && harSendt);
  const proevIgjen = $derived(
    (harSendt || gjenopptar) && !!kjernesak.venterPaa?.(kommando) ? kjernesak.provIgjen : undefined
  );
  // Et avvist brev kontrolleres på nytt, også når teksten er den samme (LV-U2). Et brev som kan være
  // lagret, er ikke avvist.
  $effect.pre(() => {
    if (harSendt && kjernesak.sendeavvisning && !proevIgjen) kontrollert = false;
  });
  // Fokus til panelet når brevkontrollen åpnes, så tastatur og skjermleser starter der.
  onMount(() => stegviseren?.focus());
  const medBrevet = $derived({ ...kommando, ...kontrollerteFelt(kontrollbrevet) });

  // Feilen fra et tidligere forsøk står ikke over brevet når avsenderen kommer tilbake (#1393).
  function tilbake() {
    kjernesak.fjernFeil();
    ontilbake();
  }

  async function send() {
    // Knappen avgjør hvilket brev som sendes, også når `harSendt` endres under.
    const igjen = proevIgjen;
    if (!igjen && !kontrollert) {
      manglerKontroll = true;
      // Beskjeden og aria-describedby må stå før fokus flyttes, så skjermleseren leser dem.
      await fokuser(() => avkrysning);
      return;
    }
    if (utdatert && !igjen) return onavvist?.(null);
    harSendt = true;
    sendtMedMerking = merking;
    onsending?.(true);
    let sendt = false;
    try {
      sendt = await (igjen
        ? igjen()
        : kjernesak.send(kommando, $state.snapshot(kontrollerteFelt(kontrollbrevet))));
    } finally {
      onsending?.(false);
    }
    if (sendt) onsendt();
    else if (!kjernesak.venterPaa?.(kommando)) onavvist?.(kjernesak.sendeavvisning ?? null);
  }
</script>

{#snippet utenTilgang()}
  <p>{SENDEFEIL.ingenTilgang}</p>
  <p>{SENDEFEIL.kontaktAdministrator}</p>
  <p><a href={innlogging} target="_blank" rel="noopener">{SENDEFEIL.loggInn}</a></p>
{/snippet}

<!-- På smal skjerm står meldingen rett over knappen i den faste linja, så den synes uten å bla (#3760). -->
{#snippet ukjentUtfall()}
  {#if proevIgjen && !kjernesak.sender}
    <Melding art="info" ikon role="alert">
      <strong>{usikkert.tittel}</strong>
      <p>{usikkert.forklaring}</p>
      {#if avvisningsstatus === 403}{@render utenTilgang()}{/if}
      {#if teamhindring}<p>{teamhindring}</p>{/if}
    </Melding>
  {/if}
{/snippet}

<div class="kontroll" style:--sendeknappens-hoeyde={`${sendeknappensHoeyde}px`}>
  <!-- Lenken står over begge kolonnene, så brevet og sendepanelet begynner på samme høyde. -->
  {#if visTilbake && !proevIgjen}<p
      class="tilbake"
      style:visibility={sendesHer && !kjernesak.sendeavvisning ? 'hidden' : undefined}
    >
      <Tilbakelenke onclick={tilbake}>{BREVKONTROLL.tilbake(tilbakeTil)}</Tilbakelenke>
    </p>{/if}
  <div class="venstre" id={`${uid}-brevet`} tabindex="-1">
    {#if lest && lesBrevet}
      <p class="tilbake-til-utkastet">
        <Tilbakelenke onclick={() => vis(null)}
          >{BREVKONTROLL.tilbake(BREVKONTROLL.utkastet)}</Tilbakelenke
        >
      </p>
      {@render lesBrevet(lest)}
    {:else}
      <Brev
        {avsender}
        {brevhode}
        {merking}
        {deresRef}
        blankettramme={medUnderskriverne?.blankettramme ?? blankettramme}
        dato={BREVKONTROLL.datoSettes}
        tittel={tittel ?? ''}
        {avsnitt}
        utkast={!proevIgjen}
        ukjentUtfall={!!proevIgjen}
        tilGodkjenning={!!framlegging}
      />
    {/if}
  </div>

  {#if framlegging}
    <Framlegging {...framlegging} kommando={medBrevet} bind:godkjennernavn bind:stilling />
  {:else}
    <section class="panel" aria-labelledby={`${uid}-sending`}>
      <h2 id={`${uid}-sending`} class="visually-hidden">{BREVSTEG.sending}</h2>
      <Brevsteg kontroll bind:element={stegviseren} />
      <dl class="fakta">
        <dt>{BREVKONTROLL.mottaker}</dt>
        <dd>{mottakernavn}</dd>
        {#each relasjoner as r (r.hva)}
          {@const [foer, ...etter] = r.lenke && lesBrevet ? r.brev.split(r.lenke.tekst) : [r.brev]}
          <dt>{r.hva}</dt>
          <dd>
            {foer}{#if r.lenke && etter.length}<Knapp
                variant="lenke"
                kompakt
                onclick={() => vis(r.lenke!.brev)}>{r.lenke.tekst}</Knapp
              >{etter.join(r.lenke.tekst)}{/if}
          </dd>
        {:else}
          {#if svarerPaa}
            <dt>{henvisning}</dt>
            <dd>{BREVKONTROLL.svarerPaaBrev(svarerPaa)}</dd>
          {/if}
        {/each}
      </dl>
      {#if innleggene?.rader.length}
        <div class="sender">
          <h3 id={`${uid}-innleggene`}>{innleggene.tittel}</h3>
          <ul aria-labelledby={`${uid}-innleggene`}>
            {#each innleggene.rader as rad, i (i)}
              <li>{rad}</li>
            {/each}
          </ul>
        </div>
      {/if}
      {#if punktene.length}
        <div class="sender">
          <h3 id={`${uid}-punktene`}>{BREVSTEG.punktene}</h3>
          <ul aria-labelledby={`${uid}-punktene`}>
            {#each punktene as punkt, i (i)}
              <li>{punkt}</li>
            {/each}
          </ul>
        </div>
      {/if}
      {#if virkninger.length}
        <div class="virkning">
          <h3>{BREVKONTROLL.naarDuSender}</h3>
          <div class="virkninger" class:endelig={kanIkkeGjoeresOm}>
            {#each virkninger as b, i (i)}<p>{b}</p>{/each}
          </div>
        </div>
      {/if}
      <!-- Avsenderen godkjenner brevet som vises (LV-U87 punkt 3), så et annet brev har ingen sending. -->
      {#if !lest}<div class="send">
          <!-- Et nytt forsøk sender brevet som alt er kontrollert. -->
          {#if !proevIgjen}
            <label class="avkryss" class:ugyldig={manglerKontroll && !kontrollert}>
              <input
                type="checkbox"
                bind:checked={kontrollert}
                bind:this={avkrysning}
                disabled={sendesHer}
                aria-describedby={manglerKontroll && !kontrollert
                  ? `${uid}-hvorfor-ikke-send`
                  : undefined}
                aria-invalid={manglerKontroll && !kontrollert ? 'true' : undefined}
              />
              <span>{bekreftelse}</span>
            </label>
            {#if manglerKontroll && !kontrollert}<p
                id={`${uid}-hvorfor-ikke-send`}
                class="feilmelding"
              >
                {BREVKONTROLL.hvorforIkke}
              </p>{/if}
          {/if}
          <p class="visually-hidden" role="status">{sendesHer ? BREVKONTROLL.sender : ''}</p>
          <div class="sendeknapp" bind:this={sendeknapp}>
            {#if vindu.treff}{@render ukjentUtfall()}{/if}
            <Knapp variant="primaer" opptatt={kjernesak.sender} onclick={send}>
              <Send size={16} aria-hidden="true" />
              {sendesHer
                ? BREVKONTROLL.sender
                : proevIgjen
                  ? USIKKERT_UTFALL.proevIgjen
                  : sendTekst}
            </Knapp>
            {#if !vindu.treff}{@render ukjentUtfall()}{/if}
          </div>
          {#if proevIgjen && !kjernesak.sender}
            {#if gjenopptar}{@render laast?.()}{/if}
          {:else if harSendt && kjernesak.feil && !kjernesak.sender}
            <Melding art="feil">
              <strong>{SENDEFEIL.tittel}</strong>
              {#if avvisningsstatus === 403}
                {@render utenTilgang()}
              {:else if avvisning}
                <p>{avvisning}</p>
                {#if nummerEndret}
                  <p><a href={`#${uid}-brevet`}>{SENDEFEIL.seOverBrevet}</a></p>
                {:else if avvisning === SENDEFEIL.serverfeil}
                  <p>{SENDEFEIL.proevSenere}</p>
                {/if}
              {:else}
                {@const grunn = kjernesak.feil.startsWith(IKKE_SENDT)
                  ? kjernesak.feil.slice(IKKE_SENDT.length).trimStart()
                  : kjernesak.feil}
                {#if grunn}<p>{grunn}</p>{/if}
              {/if}
            </Melding>
          {/if}
        </div>{/if}
    </section>
  {/if}
</div>

<style>
  .kontroll {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, var(--varden-ark)));
    justify-content: center;
    gap: var(--spacing-3) var(--spacing-12);
    align-items: start;
  }
  .tilbake {
    grid-column: 1 / -1;
  }
  .venstre {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-3);
    min-width: 0;
  }
  .panel {
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
  }
  /* Arket står der skjemaet sto, og panelet der oppsummeringen av utkastet sto (system.md,
     «Skjema og brevkontroll»). */
  @media (min-width: 1181px) {
    .kontroll {
      grid-template-columns:
        minmax(0, var(--varden-ark))
        var(--varden-panelbredde);
      justify-content: start;
      column-gap: var(--varden-sporrom);
    }
  }
  .fakta,
  .sender,
  .virkning,
  .send {
    padding: var(--spacing-5);
  }
  .fakta,
  .sender,
  .virkning {
    border-bottom: var(--rule);
  }
  .fakta {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: var(--spacing-2) var(--spacing-5);
    font-size: 14px;
  }
  .fakta dt {
    color: var(--ink-3);
  }
  h3 {
    font-size: 14px;
    font-weight: 600;
    margin-bottom: var(--spacing-2);
  }
  ul {
    display: grid;
    gap: var(--spacing-2);
    list-style: none;
    margin-bottom: var(--spacing-3);
    font-size: 14px;
  }
  ul:last-child {
    margin-bottom: 0;
  }
  .virkninger {
    display: grid;
    gap: var(--spacing-2);
    padding: var(--spacing-3);
    background: var(--surface-inset);
    font-size: 14px;
  }
  /* Bare for en handling som ikke kan gjøres om, og teksten sier det selv (system.md). */
  .virkninger.endelig {
    margin-top: var(--spacing-3);
    padding: var(--spacing-1) var(--spacing-3) var(--spacing-3);
    border-left: 3px solid var(--danger);
    background: var(--danger-bg);
  }
  .send {
    position: sticky;
    bottom: 0;
    z-index: 1;
    background: var(--surface);
    border-radius: 0 0 var(--r-kort) var(--r-kort);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  .sendeknapp {
    display: grid;
    gap: var(--spacing-3);
  }
  .avkryss {
    display: flex;
    align-items: center;
    gap: var(--spacing-3);
    min-height: 48px;
    padding: 0 var(--spacing-4);
    border: var(--rule-strong);
    border-radius: var(--r-felt);
    cursor: pointer;
  }
  .avkryss:has(input:focus-visible) {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .avkryss:has(input:focus-visible) input {
    outline: none;
  }
  .avkryss.ugyldig {
    border-color: var(--danger);
    box-shadow: inset 0 0 0 1px var(--danger);
  }
  .feilmelding {
    color: var(--danger);
    font-size: 14px;
    font-weight: 500;
  }
  @media (max-width: 1180px) {
    .kontroll {
      grid-template-columns: minmax(0, 1fr);
      padding-bottom: var(--sendeknappens-hoeyde);
    }
    .send {
      position: static;
    }
    .sendeknapp {
      position: fixed;
      inset: auto 0 0;
      z-index: 20;
      padding: var(--spacing-3) var(--spacing-6);
      padding-bottom: max(var(--spacing-3), env(safe-area-inset-bottom));
      background: var(--surface);
      border-top: var(--rule-strong);
    }
    .kontroll :global(:focus-visible) {
      scroll-margin-bottom: var(--sendeknappens-hoeyde);
    }
  }
  /* Ved 400 % forstørrelse ville linja med forklaringen dekket hele vinduet (WCAG 1.4.10). */
  @media (max-width: 1180px) and (max-height: 360px) {
    .kontroll:has(.sendeknapp > :global(.melding)) {
      padding-bottom: 0;
    }
    .sendeknapp:has(> :global(.melding)) {
      position: static;
      padding: 0;
      border-top: 0;
    }
  }
</style>
