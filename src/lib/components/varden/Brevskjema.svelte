<!--
  Skallet for et skjema som blir et brev (#2119): utkastkortet med linja for korrespondanse lagt
  til, oppsummeringen av det som mangler, spørsmålene, «Forkast utkast» nederst og høyre kolonne
  med panelet, sendeknappen og tidslinja, eller brevet ved siden av. Mønstrene står i `system.md`:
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
  import { HILSENEN } from './Brev.svelte';
  import { sendtBrevhode, type Brevet } from './lesing';
  import type { Mangel } from './mangler';
  import type { sendeflyt } from './sendeflyt.svelte';
  import { fastLinje } from './fastlinje.svelte';
  import { brevetVedSiden } from './medie.svelte';
  import { utkastetsHode } from './utkastetsHode';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brev from './Brev.svelte';
  import Brevsteg from './Brevsteg.svelte';
  import Knapp from './Knapp.svelte';
  import Forkastutkast from './Forkastutkast.svelte';
  import Lagttillinje from './Lagttillinje.svelte';
  import Leseramme from './Leseramme.svelte';
  import Manglene from './Manglene.svelte';
  import Sendeknapp from './Sendeknapp.svelte';
  import Utkaststempel from './Utkaststempel.svelte';
  import Utkastkort from './Utkastkort.svelte';
  import { LEGG_TIL, SKJEMA, brevtittel, dato } from './tekster';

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
    skilt = false,
    formdrakt = false,
    knapp,
    panel,
    tidslinje,
    kompakt = null,
    children,
    stoettekort,
  }: {
    /** ID-en til overskriften i utkastkortet; resten av ID-ene i skallet bygges av den. */
    id: string;
    tittel: string;
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    avsender: Part;
    /** `merknad` er en linje til under referansene, som at kravet er det første i sporet (U-3 i BF-51). */
    oppfolging?: { tekst: string; brev: Brevet | null; forrige?: string; merknad?: string } | null;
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
    /** En linje over «Forkast utkast», når det over ikke slutter med en. */
    skilt?: boolean;
    /** Uttrykket fra #2910: klassen `formdrakt` og egenskapene for seksjonene og den åpne posten. */
    formdrakt?: boolean;
    /** Sendeknappen, eller `null` når skjemaet ikke kan sendes nå. */
    /** `bred` gir knappen hele bredden i panelet. */
    knapp: { tekst: string; onclick: () => void; opptatt: boolean; bred?: boolean } | null;
    /** Panelet i høyre kolonne, med sendeknappen der den skal stå. */
    panel: Snippet<[sendeknapp: Snippet | undefined]>;
    tidslinje: Snippet;
    /**
     * Linja nederst i vinduet når panelet er ute av syne (`fastLinje`), med etiketten, og
     * eventuelt det den viser i stedet for sendeknappen. `null` uten linja.
     */
    kompakt?: {
      etikett: string;
      innhold?: Snippet<[knappen: Snippet, tilPanelet: () => void]>;
    } | null;
    children: Snippet;
    /** Et kort i høyre kolonne under panelet, som svarene fra forrige brev (VS-U65). */
    stoettekort?: Snippet;
  } = $props();

  const uid = $props.id();
  // Navnet brevet har på plassen til underskriften (LV-U90, #2701); uten det står ingenting.
  const underskrift = $derived(kjernesak.sak?.merking?.brevhode?.avsender.navn ?? null);
  const hode = $derived(utkastetsHode(u, kjernesak.sak?.merking, tittel));
  const lesebrev = $derived(oppfolging?.brev ?? null);
  const leseId = `${uid}-lesebrev`;
  let leser = $state(false);
  const side = brevetVedSiden(
    () => leser && lesebrev !== null,
    () => onvedsiden
  );
  let panelet = $state<HTMLElement | null>(null);
  const merke = $derived(sendes && !lagtTil ? undefined : LEGG_TIL.utkast);
  const linja = fastLinje(
    uid,
    () => panelet,
    () => kompakt === null || knapp === null || side.vedSiden
  );
</script>

<!-- Hindringen står bare under knappen i panelet, så ID-en den har, finnes én gang. -->
{#snippet handlingsrad(innhold: Snippet)}
  <div class="handling" class:bred={knapp!.bred}>{@render innhold()}</div>
{/snippet}

{#snippet sendeknappen(medHindring: boolean)}
  <Sendeknapp
    {flyt}
    onclick={knapp!.onclick}
    opptatt={knapp!.opptatt}
    {medHindring}
    ramme={handlingsrad}>{knapp!.tekst}</Sendeknapp
  >
{/snippet}

{#snippet knappen()}{@render sendeknappen(false)}{/snippet}

{#snippet sendeknapp()}
  {@render sendeknappen(true)}
  {#if side.smal}<div>{@render forkast()}</div>{/if}
{/snippet}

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

{#snippet leselenke()}
  <Knapp
    variant="lenke"
    kompakt
    iFlukt
    onclick={() => (leser = !leser)}
    aria-expanded={leser}
    aria-controls={leser ? leseId : undefined}
    >{leser ? SKJEMA.lukkBrevet : side.smal ? SKJEMA.lesBrevetHer : SKJEMA.lesBrevet}</Knapp
  >
{/snippet}

<!-- #2696: under 1180 px står stegviseren over arket og «Forkast utkast» under sendeknappen. -->
{#snippet stegene()}
  {#if sendes && !lagtTil}<div class="steg"><Brevsteg /></div>{/if}
{/snippet}
{#snippet forkast()}
  <Forkastutkast tekst={forkastTekst} {onforkast} avbrudd={lagtTil ? avbrudd : null} />
{/snippet}
<div class="arket" class:formdrakt>
  <Arbeidsflate leser={side.vedSiden}>
    {#snippet hoved()}
      {#if side.smal}{@render stegene()}{/if}
      <Utkastkort
        brevdataFoldet={formdrakt}
        visMerke={!formdrakt || side.smal || side.vedSiden}
        {id}
        {...hode}
        {avsender}
        sendes={sendes && !lagtTil}
        {merke}
        leselenke={lesebrev ? leselenke : undefined}
      >
        {#snippet referanse()}
          {#if oppfolging}<span>{oppfolging.tekst}</span>{/if}
          {#if oppfolging?.forrige}<span>{oppfolging.forrige}</span>{/if}
          {#if oppfolging?.merknad}<span>{oppfolging.merknad}</span>{/if}
        {/snippet}
        {#if lesebrev && leser && side.smal}
          <div class="innebrev" id={leseId}>{@render brevet(lesebrev, 'kant')}</div>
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

        {#if sendes && !lagtTil && underskrift}
          <div class="underskrift" class:bh={avsender === 'BH'}>
            <p>{HILSENEN}</p>
            <p class="navn">{underskrift}</p>
          </div>
        {/if}

        {#if !side.smal}<div class="skjemafot" class:skilt>{@render forkast()}</div>{/if}
      </Utkastkort>
    {/snippet}

    {#snippet hoeyre()}
      {#if lesebrev && side.vedSiden}
        <Leseramme id={leseId} brev={lesebrev} bunn={knapp ? sendeknapp : undefined}>
          {@render brevet(lesebrev, 'innfelt')}
        </Leseramme>
      {:else}
        <div class="feste" class:fast={linja.faarPlass} bind:this={panelet}>
          {#if !side.smal}
            {#if formdrakt}
              <div class="panelhode">
                <Utkaststempel tekst={merke} />
                {@render stegene()}
              </div>
            {:else}{@render stegene()}{/if}
          {/if}
          {@render panel(knapp ? sendeknapp : undefined)}
        </div>
        {#if side.smal && !knapp}<div>{@render forkast()}</div>{/if}
        {@render stoettekort?.()}
        {@render tidslinje()}
      {/if}
    {/snippet}
  </Arbeidsflate>

  {#if kompakt && linja.visKompakt}
    <div class="kompakt" role="region" aria-label={kompakt.etikett}>
      {#if kompakt.innhold}{@render kompakt.innhold(knappen, () =>
          panelet?.scrollIntoView({ block: 'start' })
        )}{:else}{@render knappen()}{/if}
    </div>
  {/if}
</div>

<style>
  .underskrift {
    padding: var(--spacing-5) var(--spacing-6);
    border-top: var(--rule);
    font-family: var(--font-brev);
  }
  .underskrift.bh {
    font-family: var(--font-brev-bh);
  }
  .underskrift .navn {
    margin-top: var(--spacing-8);
  }
  .steg {
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
    margin-bottom: var(--spacing-2);
  }

  .innebrev {
    padding: var(--spacing-4) var(--spacing-4) 0;
  }
  .skjemafot {
    padding: var(--spacing-3) var(--spacing-6) var(--spacing-4);
  }
  .skjemafot.skilt {
    border-top: var(--rule);
  }
  .handling {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
  }
  /* `display: contents`: knappen er da et barn i panelets kolonne og fyller bredden. */
  .handling.bred {
    display: contents;
  }
  /* Over tidslinja, som ruller under: den åpne chevronen er rotert og ville ellers ligget
     øverst og tatt klikkene i panelet. */
  .feste.fast {
    position: sticky;
    top: var(--spacing-4);
    z-index: 1;
  }
  /* Dekker stripa over panelet og mellomrommet under stegene, så tidslinja ikke synes der når
     den ruller under (#2493). Nederst slutter flaten før hjørnene i panelet. */
  .feste.fast::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--spacing-4)) 0 var(--r-kort);
    z-index: -1;
    background: var(--canvas);
  }
  .kompakt {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    display: flex;
    justify-content: flex-end;
    gap: var(--spacing-3);
    padding: var(--spacing-3) var(--spacing-6);
    background: var(--surface);
    border-top: var(--rule-strong);
  }

  .arket {
    display: contents;
  }
  .formdrakt {
    --seksjon-luft: var(--spacing-6) 0;
    --seksjon-tittel: 20px;
    --seksjon-vekt: 700;
    --seksjon-bryt: wrap;
    --seksjon-strek: calc(-1 * var(--spacing-3));
    --seksjon-kant: 0;
    --post-luft: var(--spacing-4);
  }
  @media (min-width: 701px) {
    .formdrakt {
      --post-luft: var(--spacing-6);
    }
  }
  /* Den åpne posten, foten med «Ferdig» og «Legg til» er like i kravskjemaene og svarskjemaene
     (#2949, #2945). Hvert skjema har sin egen markup og sitt eget innhold i posten. */
  .formdrakt :global(.aapen-post) {
    margin-block: var(--spacing-2);
    padding: var(--post-luft);
    border-bottom: 0;
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
  }
  .formdrakt :global(.postfot) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-3);
  }
  .formdrakt :global(.postfot .knapp-primaer) {
    min-height: 44px;
  }
  .formdrakt :global(.leggtil .knapp:not(:hover)) {
    text-decoration: none;
  }
  .formdrakt :global(.leggtil svg) {
    flex: none;
  }
  .formdrakt .feste {
    background: var(--surface);
    border: 1px dashed var(--draft);
    padding: clamp(16px, 1.8vw, 28px);
  }
  .formdrakt .feste.fast::before {
    background: var(--surface);
    inset: 0;
  }
  .panelhode {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--spacing-2);
    margin-bottom: var(--spacing-4);
  }
  .panelhode .steg {
    border: 0;
    margin: 0;
  }
  .panelhode .steg :global(ol) {
    padding: 0;
    gap: var(--spacing-3);
    font-size: 12px;
  }
  .formdrakt .underskrift,
  .formdrakt .skjemafot {
    padding-inline: 0;
    border: 0;
  }
</style>
