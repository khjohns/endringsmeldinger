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
  import Filvalg from './Filvalg.svelte';
  import Forkastutkast from './Forkastutkast.svelte';
  import Panelramme from './Panelramme.svelte';
  import Skjemafot from './Skjemafot.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Sendeknapp from './Sendeknapp.svelte';
  import Tidslinje from './Tidslinje.svelte';
  import { nyVersjonAvPaaberopelsen, type Versjonsvalg } from './kommandoer';
  import { brevetVedSiden } from './medie.svelte';
  import { brevene, datoerISporet } from './lesing';
  import { lesbareVedSkjemaet } from './lesbare';
  import { fokuser } from './mangler';
  import { vedleggsgrense, vedleggskart } from './nysak';
  import Tekstomraade from './Tekstomraade.svelte';
  import { HODET, HOVEDLINJER, KRAVSKJEMA, NYVERSJON } from './tekster';

  let {
    kjernesak,
    u,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Teksten og vedleggene i utkastet. De står mens TE er på oversikten. */
    valg: Versjonsvalg;
    onbrevkontroll: (k: TilBrevkontrollen & { vedlegg: ReturnType<typeof vedleggskart> }) => void;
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
  const lesbare = $derived(lesbareVedSkjemaet(u, ['forhold'], [kravbrev, svarbrevet]));

  let laster = $state(false);
  let forkastet = false;
  const slett = (vedleggId: string) => kjernesak.slettVedlegg(vedleggId);
  const grense = vedleggsgrense(async (fil) => {
    const lastet = await kjernesak.lastOppVedlegg(fil);
    if (!forkastet) return lastet;
    // Opplastingen ble ferdig etter «Forkast utkast», så vedlegget hører ikke til noe utkast.
    await slett(lastet.vedlegg_id);
    throw new Error(NYVERSJON.utkastetErForkastet);
  }, slett);

  function forkast() {
    forkastet = true;
    // Et vedlegg som ikke lar seg slette, ligger ubundet i mellomlageret og ved ikke noe brev.
    for (const v of valg.vedlegg) void slett(v.vedlegg_id).catch(() => {});
    onforkast();
  }

  const vedlegg = $derived(vedleggskart(valg.vedlegg));
  const kommando = $derived(nyVersjonAvPaaberopelsen(u, valg));
  const flyt = sendeflyt(() => kjernesak, id('hindring'));

  // Begrunnelsen kreves; beskjeden står under feltet etter et forsøk (oppdragsgiver 07.11, MM-U32).
  const mangler = $derived(flyt.forsoekt && !valg.tekst.trim());

  // Steget i stegviseren og Enter venter også på opplastingen, som knappen.
  function tilForhaandsvisningen() {
    if (laster) return;
    return flyt.send({
      mangler: valg.tekst.trim() ? null : () => felt,
      kommando,
      vedlegg,
      kanIkkeLages: NYVERSJON.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({
          kommando,
          ...brevet,
          vedlegg,
          virkninger: enig ? [NYVERSJON.enighet(svarbrevet!)] : [],
        }),
    });
  }

  // Brevene står ved siden av utkastet, og på smal skjerm under det, der høyre kolonne står
  // under arbeidet (mønsteret i vederlagssvaret, oppdragsgiver 29.10, #1391).
  const side = brevetVedSiden(() => valgt !== null);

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
      <div class="felter">
        <Tekstomraade
          id={id('tekst')}
          etikett={NYVERSJON.tekst}
          vokser
          paakrevd
          feil={mangler ? NYVERSJON.manglerTekst : null}
          bind:verdi={valg.tekst}
          bind:felt
        />
        <Filvalg
          id={id('vedlegg')}
          etikett={NYVERSJON.vedlegg}
          hjelp={NYVERSJON.vedleggHjelp(kravbrev?.vedlegg.length ? kravbrev : null)}
          {grense}
          valgfri
          bind:vedlegg={valg.vedlegg}
          bind:laster
        />
      </div>
      <Skjemafot foer={kravbrev && svarbrevet ? paaminnelsen : undefined}>
        {#snippet knapp()}
          <Sendeknapp {flyt} opptatt={laster} onclick={tilForhaandsvisningen}
            >{HOVEDLINJER.seBrevet}</Sendeknapp
          >
        {/snippet}
        <Forkastutkast tekst={NYVERSJON.forkastTekst} onforkast={forkast} />
      </Skjemafot>
    </Utkastkort>
  {/snippet}

  {#snippet hoeyre()}
    {#if valgt}
      <!-- Under 1181 px står brevet i raden, som i `Brevskjema`. -->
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
  .felter {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-5);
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
