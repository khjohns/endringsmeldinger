<!--
  Skallet for et skjema som blir et brev (#2119): utkastkortet med linja for korrespondanse lagt
  til, oppsummeringen av det som mangler, spørsmålene, knappen til brevkontrollen og «Forkast
  utkast» nederst (#3020), og høyre kolonne med panelet og tidslinja, eller brevet ved siden av. Mønstrene står i `system.md`:
  `Utkastkort`, «Høyre kolonne i et skjema», «Lesing ved siden av», «En knapp er aldri sperret»
  og «Forkast utkast». Ved siden av blar pilene i brevene i tråden på siden for sporet, som på
  sporsiden (`Brevpanel`, #3066). Svarskjemaet og kravskjemaene for vederlaget og fristen bruker det, og
  sendeflyten kommer fra `sendeflyt.svelte.ts`.
-->
<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import type { Part, Spor } from '#kjerne/typer.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { Korrespondansevalg } from './korrespondansen';
  import type { Brevet } from './lesing';
  import { lesbareVedSkjemaet } from './lesbare';
  import { faarPlass } from './fastlinje.svelte';
  import { fokuser, type Mangel } from './mangler';
  import type { sendeflyt } from './sendeflyt.svelte';
  import { brevetVedSiden } from './medie.svelte';
  import { utkastetsHode } from './utkastetsHode';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brevpanel from './Brevpanel.svelte';
  import Knapp from './Knapp.svelte';
  import Forkastutkast from './Forkastutkast.svelte';
  import Lagttillinje from './Lagttillinje.svelte';
  import Manglene from './Manglene.svelte';
  import Melding from './Melding.svelte';
  import Panelramme from './Panelramme.svelte';
  import Sendeknapp from './Sendeknapp.svelte';
  import Skjemafot from './Skjemafot.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Utkastkort from './Utkastkort.svelte';
  import { KRAVSKJEMA, LEGG_TIL, type Gjelderlinje } from './tekster';

  let {
    id,
    tittel,
    kjernesak,
    u,
    avsender,
    oppfolging = null,
    spor,
    onvedsiden,
    sendes = true,
    lagtTil = null,
    oppdatertMed = null,
    staarEndret = [],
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
    handling,
  }: {
    /** ID-en til overskriften i utkastkortet; resten av ID-ene i skallet bygges av den. */
    id: string;
    tittel: string;
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    avsender: Part;
    /** Linja under tittelen, med lenken som åpner `brev` ved siden av (#3020). */
    oppfolging?: { linje: Gjelderlinje | null; brev: Brevet | null } | null;
    /** Sporene brevet gjelder. Pilene ved brevet blar i brevene i tråden på siden for dem. */
    spor: readonly Spor[];
    onvedsiden?: (vedSiden: boolean) => void;
    sendes?: boolean;
    /** Korrespondansen kravet eller svaret legges til fra (OV-U80), eller `null`. */
    lagtTil?: Korrespondansevalg | null;
    /** Brevet med kravet utkastet er oppdatert med (`oppdatertkrav.ts`), eller `null`. */
    oppdatertMed?: Brevet | null;
    /** Postene og fristene det brevet ikke har, og som står fordi TE har endret dem. */
    staarEndret?: string[];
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
    /** En dempet lenkeknapp ved tittelen (`Utkastkort`). */
    handling?: Snippet;
  } = $props();

  const uid = $props.id();
  const hode = $derived(utkastetsHode(u, tittel));
  const lesebrev = $derived(oppfolging?.brev ?? null);
  const leseId = `${uid}-lesebrev`;
  const lenkeId = `${uid}-brevlenke`;
  const lesbare = $derived(lesbareVedSkjemaet(u, spor, [lesebrev]));
  /** Brevet som står ved siden av, eller `null` når panelet står der. */
  let valgtId = $state<string | null>(null);
  const valgt = $derived(lesbare.find((b) => b.id === valgtId) ?? null);
  const leser = $derived(valgt !== null);
  // Knappen forsvinner med brevet, så fokus går tilbake til brevnummeret som åpnet det (WCAG 2.4.3).
  function lukkBrevet() {
    valgtId = null;
    void fokuser(() => document.getElementById(lenkeId));
  }
  const side = brevetVedSiden(
    () => leser,
    () => onvedsiden
  );
  const manglerVises = $derived(knapp && flyt.forsoekt && mangler.length > 0);
  const sendesHerfra = $derived(sendes && !lagtTil);
  const merke = $derived(sendesHerfra ? undefined : LEGG_TIL.utkast);
  // Steget gjør det samme som knappen, også ventingen mens et vedlegg lastes opp (`Knapp`, `opptatt`).
  const tilKontroll = () => {
    if (knapp && !knapp.opptatt) knapp.onclick();
  };
  let panelet = $state<HTMLElement | null>(null);
  const plass = faarPlass(() => [panelet]);
</script>

{#snippet sendeknapp()}
  <Sendeknapp {flyt} onclick={knapp!.onclick} opptatt={knapp!.opptatt}>{knapp!.tekst}</Sendeknapp>
{/snippet}

{#snippet gjelder()}
  {@const l = oppfolging!.linje!}
  {l.foer}{#if l.lenke && lesebrev}<Knapp
      variant="lenke"
      kompakt
      iFlukt
      id={lenkeId}
      onclick={() => (valgtId = valgt?.id === lesebrev.id ? null : lesebrev.id)}
      aria-expanded={leser}
      aria-controls={leser ? leseId : undefined}>{l.lenke}</Knapp
    >{:else}{l.lenke ?? ''}{/if}{l.etter}
{/snippet}

<div class="brevskjema">
  <Arbeidsflate leser={side.vedSiden}>
    {#snippet hoved()}
      <!-- #2696: under 1181 px, og når et brev står ved siden av i stedet for panelet, står
        stegviseren og stempelet over arket. -->
      {#if side.smal || side.vedSiden}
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
        {handling}
      >
        {#if valgt && side.smal}
          <div class="innebrev" id={leseId}>
            <Brevpanel
              brev={valgt}
              journal={kjernesak.journal}
              {lesbare}
              iRaden
              onles={(id) => (valgtId = id)}
              hentPdf={kjernesak.hentPdf}
              onlukk={lukkBrevet}
            />
          </div>
        {/if}
        {#if lagtTil && part}
          <Lagttillinje {part} valg={lagtTil} {onendre} />
        {/if}
        {#if manglerVises}
          <Manglene
            tittel={lagtTil ? LEGG_TIL.mangler : manglerTittel}
            {mangler}
            {ongaa}
            bind:element={oppsummering}
          />
        {/if}
        {#if oppdatertMed}
          <div class="oppdatert" class:under={manglerVises}>
            <Melding art="info" ikon levende={false} tekst={KRAVSKJEMA.oppdatertMed(oppdatertMed)}>
              {#if staarEndret.length}<p>
                  {KRAVSKJEMA.staarEndret(oppdatertMed, staarEndret)}
                </p>{/if}
            </Melding>
          </div>
        {/if}
        {@render children()}
        <Skjemafot knapp={knapp ? sendeknapp : undefined}>
          <Forkastutkast tekst={forkastTekst} {onforkast} avbrudd={lagtTil ? avbrudd : null} />
        </Skjemafot>
      </Utkastkort>
    {/snippet}
    {#snippet hoeyre()}
      {#if valgt && side.vedSiden}
        <Brevpanel
          id={leseId}
          brev={valgt}
          journal={kjernesak.journal}
          {lesbare}
          onles={(id) => (valgtId = id)}
          hentPdf={kjernesak.hentPdf}
          onlukk={lukkBrevet}
        />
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
  .oppdatert {
    margin-top: var(--spacing-5);
  }
  .oppdatert.under {
    margin-top: var(--spacing-2);
  }
  /* Linja over foten skiller skjemaet fra knappen, så punktet over har ingen egen (#3075). */
  .brevskjema :global(*:has(+ .skjemafot)) {
    border-bottom: 0;
  }
  /* Den åpne posten og foten med «Ferdig» står i `skjemaelementer.css` (#3137). */
</style>
