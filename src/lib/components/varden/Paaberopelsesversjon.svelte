<!--
  TEs nye versjon av påberopelsen (BF-10): «Oppdater påberopelse», før og etter byggherrens svar.
  Brevet TE skriver står i det venstre arket, med teksten fra versjonen som erstattes (S-3 B),
  og brevene TE bygger på står i det høyre (U-16 i BF-44, endringsloggen i BF-10). «Se brevet før
  sending» står nederst i arket (#3065). Byggherrens svar er åpent fra start, i verktøylinja og arket
  fra sporsiden (`Brevpanel`, #3066), og «erstatter brev N» åpner kravet. Når brevet er lukket, står
  panelet og tidslinja der. Datoen og korrigeringen av den står på oversikten. Brevet sendes fra brevkontrollen,
  som de andre brevene (S-4b). Kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import { lagBrevtittel } from '#kjerne/frosset/brevtittel.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import { sendeflyt } from './sendeflyt.svelte';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brevpanel from './Brevpanel.svelte';
  import Knapp from './Knapp.svelte';
  import Utkastkort from './Utkastkort.svelte';
  import { utkastetsHode } from './utkastetsHode';
  import Forkastutkast from './Forkastutkast.svelte';
  import Panelramme from './Panelramme.svelte';
  import Skjemafot from './Skjemafot.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Sendeknapp from './Sendeknapp.svelte';
  import Tidslinje from './Tidslinje.svelte';
  import { nyVersjonAvPaaberopelsen } from './kommandoer';
  import { brevetVedSiden } from './medie.svelte';
  import { brevene, datoerISporet, brevinnholdene } from './lesing';
  import { lesbareVedSkjemaet } from './lesbare';
  import { fokuser } from './mangler';
  import Tekstomraade from './Tekstomraade.svelte';
  import { HODET, HOVEDLINJER, KRAVSKJEMA, NYVERSJON, SKJEMA } from './tekster';

  let {
    kjernesak,
    u,
    tekst = $bindable(null),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Teksten TE har skrevet, `null` før TE har åpnet skjemaet. Den står mens TE er på oversikten. */
    tekst?: string | null;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
  } = $props();
  const uid = $props.id();
  const id = (felt: string) => `${uid}-${felt}`;

  const brev = $derived(brevene(u));
  const finn = (dokument: string | undefined) => brev.find((b) => b.id === dokument) ?? null;
  const kravet = $derived(u.spor.forhold.gjeldendeKrav!);
  const hode = $derived(
    utkastetsHode(
      u,
      lagBrevtittel({ krav: [kravet], svar: [], utsagn: [] }) ?? 'Påberopelse av forholdet'
    )
  );
  const kravbrev = $derived(finn(kravet.dokument));
  const svarbrevet = $derived(finn(u.spor.forhold.gjeldendeSvar?.dokument));
  const enig = $derived(!!u.spor.forhold.enighet && !!svarbrevet);

  const sporbrev = $derived(brev.filter((b) => b.spor.includes('forhold')));
  const lesbare = $derived(lesbareVedSkjemaet(u, ['forhold'], kravbrev));

  // Teksten står slik den sist ble sendt (S-3 B i BF-10).
  $effect.pre(() => {
    if (tekst === null) tekst = brevinnholdene(u).get(kravet.dokument)?.utdypning ?? '';
  });

  const kommando = $derived(nyVersjonAvPaaberopelsen(u, tekst ?? ''));
  const flyt = sendeflyt(() => kjernesak, id('hindring'));

  // Begrunnelsen kreves; beskjeden står under feltet etter et forsøk (oppdragsgiver 07.11, MM-U32).
  const mangler = $derived(flyt.forsoekt && !(tekst ?? '').trim());

  function tilForhaandsvisningen() {
    return flyt.send({
      mangler: (tekst ?? '').trim() ? null : () => felt,
      kommando,
      kanIkkeLages: NYVERSJON.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({
          kommando,
          ...brevet,
          virkninger: enig ? [NYVERSJON.enighet(svarbrevet!)] : [],
        }),
    });
  }

  // Brevene står ved siden av utkastet, og på smal skjerm under det, der høyre kolonne står
  // under arbeidet (mønsteret i vederlagssvaret, oppdragsgiver 29.10, #1391).
  const side = brevetVedSiden();

  // Byggherrens svar står åpent fra start, ellers det nyeste brevet. `null` når brevet er lukket.
  let valgtId = $state<string | null | undefined>(undefined);
  const valgt = $derived(
    valgtId === undefined
      ? (lesbare.find((b) => b.id === svarbrevet?.id) ?? lesbare.at(-1) ?? null)
      : (lesbare.find((b) => b.id === valgtId) ?? null)
  );
  const lenkeId = id('brevlenke');
  // Knappen forsvinner med brevet, så fokus går til lenken under tittelen (WCAG 2.4.3).
  function lukkBrevet() {
    valgtId = null;
    void fokuser(() => document.getElementById(lenkeId));
  }
  let felt = $state<HTMLTextAreaElement | null>(null);
</script>

<!-- MM-U34 punkt 2: virkningen av å sende står ved knappen (oppdragsgiver 17.12 i #3064). -->
{#snippet paaminnelsen()}
  <p class="dempet">{KRAVSKJEMA.svaretPaaPaaberopelsen(svarbrevet!)}</p>
{/snippet}

<Arbeidsflate leser={side.vedSiden}>
  {#snippet hoved()}
    <!-- Når brevet står ved siden av i stedet for panelet, står stegviseren og stempelet over arket,
      som i `Brevskjema`. -->
    {#if side.smal || valgt}<Skjemasteg onkontroll={tilForhaandsvisningen} />{/if}
    <Utkastkort id={id('emne')} {...hode} avsender="TE" novalidate onsubmit={tilForhaandsvisningen}>
      {#snippet gjelder()}
        {#if kravbrev}{@const l = HODET.erstatter(kravbrev)}{l.foer}<Knapp
            variant="lenke"
            kompakt
            iFlukt
            id={lenkeId}
            onclick={() => (valgtId = valgt?.id === kravbrev.id ? null : kravbrev.id)}
            aria-expanded={!!valgt}
            aria-controls={valgt ? id('brevet') : undefined}>{l.lenke}</Knapp
          >{l.etter}{/if}
      {/snippet}
      <div class="begrunnelse">
        <Tekstomraade
          id={id('tekst')}
          etikett={NYVERSJON.tekst}
          vokser
          paakrevd
          feil={mangler ? NYVERSJON.manglerTekst : null}
          bind:verdi={() => tekst ?? '', (v) => (tekst = v)}
          bind:felt
        />
      </div>
      <Skjemafot foer={kravbrev && svarbrevet ? paaminnelsen : undefined}>
        {#snippet knapp()}
          <Sendeknapp {flyt} onclick={tilForhaandsvisningen}>{HOVEDLINJER.seBrevet}</Sendeknapp>
        {/snippet}
        <Forkastutkast tekst={NYVERSJON.forkastTekst} {onforkast} />
      </Skjemafot>
    </Utkastkort>
  {/snippet}

  {#snippet hoeyre()}
    {#if valgt}
      <!-- Under 1181 px står brevet i raden og lukkes med lenken under, som i `Brevskjema`. -->
      <Brevpanel
        id={id('brevet')}
        brev={valgt}
        journal={kjernesak.journal}
        {lesbare}
        iRaden={side.smal}
        onles={(b) => (valgtId = b)}
        hentPdf={kjernesak.hentPdf}
        onlukk={lukkBrevet}
      />
      {#if side.smal}
        <Knapp variant="lenke" kompakt onclick={lukkBrevet}>{SKJEMA.lukkBrevet}</Knapp>
      {/if}
    {:else}
      <div class="stoette kolonnegruppe">
        <!-- Panelet har bare stegviseren og stempelet, som står over arket under 1181 px. -->
        {#if !side.smal}<Panelramme stegene onkontroll={tilForhaandsvisningen} />{/if}
        <Tidslinje brev={sporbrev} datoer={datoerISporet(u, 'forhold')} aapen={false} />
      </div>
    {/if}
  {/snippet}
</Arbeidsflate>

<style>
  /* Som seksjonene og foten i `Brevskjema`. */
  .begrunnelse {
    padding: var(--spacing-6) 0;
  }
  .dempet {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  /* Panelet og tidslinja står fast mens utkastet ruller. */
  .stoette {
    position: sticky;
    top: var(--spacing-4);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
    max-height: calc(100dvh - var(--spacing-10));
  }
  @media (max-width: 1180px) {
    .stoette {
      position: static;
      max-height: none;
    }
  }
</style>
