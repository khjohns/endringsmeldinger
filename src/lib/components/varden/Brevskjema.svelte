<!--
  Skallet for et skjema som blir et brev (#2119): utkastkortet med linja for korrespondanse lagt
  til, oppsummeringen av det som mangler, spørsmålene, knappen til brevkontrollen og «Forkast
  utkast» nederst (#3020), og høyre kolonne med panelet og tidslinja, eller brevet ved siden av. Mønstrene står i `system.md`:
  `Utkastkort`, «Høyre kolonne i et skjema», «Lesing ved siden av», «En knapp er aldri sperret»
  og «Forkast utkast». Svarskjemaet og kravskjemaene for vederlaget og fristen bruker det, og
  sendeflyten kommer fra `sendeflyt.svelte.ts`.
-->
<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import type { Part } from '#kjerne/typer.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Korrespondansevalg } from './korrespondansen';
  import { sendtBrevhode, type Brevet } from './lesing';
  import { faarPlass } from './fastlinje.svelte';
  import { fokuser, type Mangel } from './mangler';
  import type { sendeflyt } from './sendeflyt.svelte';
  import { brevetVedSiden } from './medie.svelte';
  import { utkastetsHode } from './utkastetsHode';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brev from './Brev.svelte';
  import Knapp from './Knapp.svelte';
  import Forkastutkast from './Forkastutkast.svelte';
  import Lagttillinje from './Lagttillinje.svelte';
  import Leseramme from './Leseramme.svelte';
  import Manglene from './Manglene.svelte';
  import Panelramme from './Panelramme.svelte';
  import Sendeknapp from './Sendeknapp.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Utkastkort from './Utkastkort.svelte';
  import { LEGG_TIL, SKJEMA, brevtittel, dato, type Gjelderlinje } from './tekster';

  let {
    id,
    tittel,
    kjernesak,
    u,
    avsender,
    oppfolging = null,
    onvedsiden,
    sendes = true,
    lagtTil = null,
    avbrudd = null,
    part = null,
    onendre = () => {},
    flyt,
    mangler,
    manglerTittel,
    ongaa,
    oppsummering = $bindable(null),
    forkastTekst,
    onforkast,
    knapp,
    panel,
    tidslinje,
    children,
    stoettekort,
  }: {
    /** ID-en til overskriften i utkastkortet; resten av ID-ene i skallet bygges av den. */
    id: string;
    tittel: string;
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    avsender: Part;
    /**
     * Linja under tittelen, med lenken som åpner `brev` ved siden av (#3020). `merknader` står
     * under hodet, som at kravet er det første i sporet (U-3 i BF-51).
     */
    oppfolging?: {
      linje: Gjelderlinje | null;
      brev: Brevet | null;
      merknader?: readonly string[];
    } | null;
    onvedsiden?: (vedSiden: boolean) => void;
    sendes?: boolean;
    /** Korrespondansen kravet eller svaret legges til fra (OV-U80), eller `null`. */
    lagtTil?: Korrespondansevalg | null;
    /** U-9 i BF-49: spørsmålet når skjemaet for kravet eller svaret lagt til lukkes. */
    avbrudd?: ComponentProps<typeof Forkastutkast>['avbrudd'];
    part?: Part | null;
    /** Tilbake til korrespondansen. */
    onendre?: () => void;
    flyt: ReturnType<typeof sendeflyt>;
    mangler: Mangel[];
    /** Tittelen på oppsummeringen av det som mangler, for et brev som sendes herfra. */
    manglerTittel: string;
    ongaa: (m: Mangel, e: MouseEvent) => void;
    oppsummering?: HTMLElement | null;
    forkastTekst: string;
    onforkast: () => void;
    /** Knappen til brevkontrollen nederst i skjemaet, eller `null` når skjemaet ikke kan sendes nå. */
    knapp: { tekst: string; onclick: () => void; opptatt: boolean } | null;
    /** Panelet i høyre kolonne. */
    panel: Snippet;
    tidslinje: Snippet;
    children: Snippet;
    /** Et kort i høyre kolonne under panelet, som svarene fra forrige brev (VS-U65). */
    stoettekort?: Snippet;
  } = $props();

  const uid = $props.id();
  const hode = $derived(utkastetsHode(u, tittel));
  const lesebrev = $derived(oppfolging?.brev ?? null);
  const leseId = `${uid}-lesebrev`;
  const lenkeId = `${uid}-brevlenke`;
  // Knappen forsvinner med brevet, så fokus går tilbake til brevnummeret som åpnet det (WCAG 2.4.3).
  function lukkBrevet() {
    leser = false;
    void fokuser(() => document.getElementById(lenkeId));
  }
  let leser = $state(false);
  const side = brevetVedSiden(
    () => leser && lesebrev !== null,
    () => onvedsiden
  );
  const sendesHerfra = $derived(sendes && !lagtTil);
  const merke = $derived(sendesHerfra ? undefined : LEGG_TIL.utkast);
  const tilKontroll = () => knapp?.onclick();
  let panelet = $state<HTMLElement | null>(null);
  const plass = faarPlass(() => [panelet]);
</script>

{#snippet brevet(b: Brevet, ramme: 'kant' | 'innfelt')}
  <Brev
    avsender={b.avsender}
    brevhode={sendtBrevhode(b, kjernesak.journal)}
    rammetekst={b.rammetekst}
    merking={b.merking}
    deresRef={b.deresRef}
    dato={dato(b.registrert)}
    tittel={brevtittel(b)}
    avsnitt={b.avsnitt ?? []}
    {ramme}
  />
{/snippet}

{#snippet lukk()}
  <Knapp variant="lenke" kompakt onclick={lukkBrevet}>{SKJEMA.lukkBrevet}</Knapp>
{/snippet}

{#snippet gjelder()}
  {@const l = oppfolging!.linje!}
  {l.foer}{#if l.lenke && lesebrev}<Knapp
      variant="lenke"
      kompakt
      iFlukt
      id={lenkeId}
      onclick={() => (leser = !leser)}
      aria-expanded={leser}
      aria-controls={leser ? leseId : undefined}>{l.lenke}</Knapp
    >{:else}{l.lenke ?? ''}{/if}{l.etter}
{/snippet}

<div class="brevskjema">
  <Arbeidsflate leser={side.vedSiden}>
    {#snippet hoved()}
      <!-- #2696: under 1181 px står stegviseren og stempelet over arket. -->
      {#if side.smal}
        <Skjemasteg
          stegene={sendesHerfra}
          {merke}
          onkontroll={sendesHerfra ? tilKontroll : undefined}
        />
      {/if}
      <Utkastkort
        {id}
        tittel={hode.tittel}
        nummer={hode.nummer}
        {avsender}
        sendes={sendesHerfra}
        gjelder={oppfolging?.linje ? gjelder : undefined}
      >
        {#if oppfolging?.merknader?.length}
          <div class="merknader">
            {#each oppfolging.merknader as m (m)}<p>{m}</p>{/each}
          </div>
        {/if}
        {#if lesebrev && leser && side.smal}
          <div class="innebrev" id={leseId}>
            {@render brevet(lesebrev, 'kant')}
            {@render lukk()}
          </div>
        {/if}
        {#if lagtTil && part}
          <Lagttillinje {part} valg={lagtTil} {onendre} />
        {/if}
        {#if knapp && flyt.forsoekt && mangler.length}
          <Manglene
            tittel={lagtTil ? LEGG_TIL.mangler : manglerTittel}
            {mangler}
            {ongaa}
            bind:element={oppsummering}
          />
        {/if}
        {@render children()}
        <div class="skjemafot">
          {#if knapp}
            <div class="handling">
              <Sendeknapp {flyt} onclick={knapp.onclick} opptatt={knapp.opptatt}
                >{knapp.tekst}</Sendeknapp
              >
            </div>
          {/if}
          <Forkastutkast tekst={forkastTekst} {onforkast} avbrudd={lagtTil ? avbrudd : null} />
        </div>
      </Utkastkort>
    {/snippet}
    {#snippet hoeyre()}
      {#if lesebrev && side.vedSiden}
        <Leseramme id={leseId} brev={lesebrev} bunn={lukk}>
          {@render brevet(lesebrev, 'innfelt')}
        </Leseramme>
      {:else}
        <Panelramme
          bind:element={panelet}
          fast={plass.faarPlass}
          stegene={sendesHerfra}
          {merke}
          onkontroll={sendesHerfra ? tilKontroll : undefined}
        >
          {@render panel()}
        </Panelramme>
        {@render stoettekort?.()}
        {@render tidslinje()}
      {/if}
    {/snippet}
  </Arbeidsflate>
</div>

<style>
  .innebrev {
    padding: var(--spacing-4) var(--spacing-4) 0;
  }
  .brevskjema {
    display: contents;
  }
  .merknader {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
    padding-bottom: var(--spacing-4);
    color: var(--ink-3);
    font-size: 14px;
  }
  /* Knappen til brevkontrollen og «Forkast utkast» etter det siste punktet (#3020). */
  .skjemafot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-3) var(--spacing-4);
    padding: var(--spacing-6) 0 var(--spacing-4);
  }
  .handling {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
  }
  /* Den åpne posten, foten med «Ferdig» og «Legg til» er like i kravskjemaene og svarskjemaene
     (#2949, #2945). Hvert skjema har sin egen markup og sitt eget innhold i posten. */
  .brevskjema :global(.aapen-post) {
    margin-block: var(--spacing-2);
    padding: var(--spacing-4);
    border-bottom: 0;
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
  }
  @media (min-width: 701px) {
    .brevskjema :global(.aapen-post) {
      padding: var(--spacing-6);
    }
  }
  .brevskjema :global(.postfot) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-3);
  }
  .brevskjema :global(.postfot .knapp-primaer) {
    min-height: 44px;
  }
  .brevskjema :global(.leggtil .knapp:not(:hover)) {
    text-decoration: none;
  }
  .brevskjema :global(.leggtil svg) {
    flex: none;
  }
</style>
