<!--
  TEs nye versjon av påberopelsen (BF-10): «Oppdater påberopelse», før og etter byggherrens svar.
  Brevet TE skriver står i det venstre arket, med teksten fra versjonen som erstattes (S-3 B),
  og brevene TE bygger på står i det høyre (U-16 i BF-44, endringsloggen i BF-10). «Se brevet før
  sending» står nederst i arket (#3065). Byggherrens svar er åpent fra start, i verktøylinja og arket
  fra sporsiden (`Brevpanel`, #3066), og «oppdaterer påberopelsen i brev N» åpner kravet. Når brevet er lukket, står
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
  import Skjematidslinje from './Skjematidslinje.svelte';
  import { nyVersjonAvPaaberopelsen, type Versjonsvalg } from './kommandoer';
  import { brevetVedSiden } from './medie.svelte';
  import { brevene, underkategorien } from './lesing';
  import { lesbareVedSkjemaet } from './lesbare';
  import { fokuser } from './mangler';
  import { vedleggskart, type VedleggForNySak } from './nysak';
  import Tekstomraade from './Tekstomraade.svelte';
  import { sisteDatoopplysning } from '#lib/kjernesak/kontekst.svelte.ts';
  import Valgfrittvarsel from './Valgfrittvarsel.svelte';
  import Varselvalg from './Varselvalg.svelte';
  import { byggerPaaVarsler, valgteVarsler } from './varselvalget';
  import { HODET, HOVEDLINJER, KRAVSKJEMA, NYSAK, NYVERSJON, VARSELVALGET } from './tekster';
  import { iDagIOslo } from './dagen.svelte';

  let {
    kjernesak,
    grense,
    u,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    /** Grensen for vedleggene i utkastet (`utkastvedlegg`). */
    grense: VedleggForNySak;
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

  const lesbare = $derived(lesbareVedSkjemaet(u, ['forhold'], [kravbrev, svarbrevet]));

  // Brevene med en tidligere påberopelse som har vedlegg, for vedleggene følger ikke med (U-8).
  const medVedlegg = $derived(
    brev.filter((b) => b.vedlegg.length && u.spor.forhold.krav.some((k) => k.dokument === b.id))
  );
  const laster = $derived(valg.opplasting.venter.length > 0);
  let ventet = $state(false);

  const vedlegg = $derived(vedleggskart(valg.vedlegg));
  const kommando = $derived(nyVersjonAvPaaberopelsen(u, valg));
  const flyt = sendeflyt(() => kjernesak, id('hindring'));

  // Begrunnelsen kreves; beskjeden står under feltet etter et forsøk (oppdragsgiver 07.11, MM-U32).
  const mangler = $derived(flyt.forsoekt && !valg.tekst.trim());
  // Den nye versjonen sier hvilket varsel den bygger på (VS-U146 punkt 9).
  // Uten et varsel fra før er det valgfritt å vise til et (VS-U167).
  const maaVelge = $derived(byggerPaaVarsler(u));
  const velgerVarsel = $derived(maaVelge || valg.varsler !== undefined);
  const manglerVarsel = $derived(maaVelge && !valgteVarsler(u, valg.varsler).length);

  // Steget i stegviseren og Enter venter på opplastingen som knappen, og sier hvorfor.
  function tilForhaandsvisningen() {
    ventet = laster;
    if (laster) return;
    return flyt.send({
      mangler: !valg.tekst.trim()
        ? () => felt
        : manglerVarsel
          ? () => document.getElementById(id('varsler'))
          : null,
      kommando,
      vedlegg,
      kanIkkeLages: NYVERSJON.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({
          kommando,
          ...brevet,
          vedlegg,
          virkninger: enig ? [NYVERSJON.svaretStaar(svarbrevet!)] : [],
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
        {#if kravbrev}{@const l = HODET.oppdaterer('påberopelsen', kravbrev)}{l.foer}<Knapp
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
        {#if !maaVelge}
          <Valgfrittvarsel
            id={id('valgfritt-varsel')}
            valgt={velgerVarsel}
            onvelg={() => (valg.varsler = [])}
            onangre={() => delete valg.varsler}
          />
        {/if}
        {#if velgerVarsel}
          <Varselvalg
            id={id('varsler')}
            {u}
            underkategori={underkategorien(u)}
            bind:valgt={valg.varsler}
            oppgitt={sisteDatoopplysning(u)}
            feil={flyt.forsoekt && manglerVarsel ? VARSELVALGET.mangler : null}
          />
        {/if}
        <Filvalg
          id={id('vedlegg')}
          etikett={NYVERSJON.vedlegg}
          hjelp={NYVERSJON.vedleggHjelp(medVedlegg)}
          {grense}
          status={valg.opplasting}
          feil={ventet && laster ? NYSAK.ventPaaOpplastingen : null}
          valgfri
          bind:vedlegg={valg.vedlegg}
        />
      </div>
      <Skjemafot foer={kravbrev && svarbrevet ? paaminnelsen : undefined}>
        {#snippet knapp()}
          <Sendeknapp {flyt} opptatt={laster} onclick={tilForhaandsvisningen}
            >{HOVEDLINJER.seBrevet}</Sendeknapp
          >
        {/snippet}
        <Forkastutkast tekst={NYVERSJON.forkastTekst} {onforkast} />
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
        <Skjematidslinje
          {u}
          spor="forhold"
          regler={kjernesak.regler}
          utfylt={[{ naar: iDagIOslo(), hva: NYSAK.tidslinjeSendes, kilde: NYSAK.naarDuSender }]}
          aapen={false}
        />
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
