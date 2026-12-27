<!--
  Rammen for et kort brev fra TE om én opplysning i saken: `Datobrev` for en dato, og byttet av
  varselet. Utkastkortet har opplysningen brevet gjelder, hva brevet gjør med saken, feltet
  og forklaringen, med knappen til brevkontrollen og «Forkast utkast» nederst (#3065). Panelet til
  høyre har hovedlinjene over tidslinja. Brevet en rad viser til, åpnes ved siden av, med pilene fra
  sporsiden (`Brevpanel`, #3066). Skjemaet viser det som mangler etter et forsøk, lager brevet og
  åpner brevkontrollen. Kalleren eier feltet, teksten og kommandoen (#3345).
-->
<script lang="ts">
  import { FileText } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Brevpanel from './Brevpanel.svelte';
  import Knapp from './Knapp.svelte';
  import { brevene } from './lesing';
  import { lesbareVedSkjemaet } from './lesbare';
  import { fokuser } from './mangler';
  import Forkastutkast from './Forkastutkast.svelte';
  import Hovedlinjer from './Hovedlinjer.svelte';
  import { SMAL, medietreff } from './medie.svelte';
  import Panelramme from './Panelramme.svelte';
  import Sendeknapp from './Sendeknapp.svelte';
  import { sendeflyt } from './sendeflyt.svelte';
  import Skjemafot from './Skjemafot.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Skjematidslinje from './Skjematidslinje.svelte';
  import { KRAVSKJEMA, TIDSLINJE, dagensDato } from './tekster';
  import Utkastkort from './Utkastkort.svelte';
  import { utkastetsHode } from './utkastetsHode';

  let {
    kjernesak,
    u,
    spor,
    tittel,
    tekster,
    rader,
    virkninger,
    iBrevkontrollen,
    mangel,
    linjer,
    utfylt = [],
    kommando,
    forklaring = $bindable(),
    felt,
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Sporet tidslinja viser. */
    spor: Spor;
    tittel: string;
    /** Tekstene som ikke avhenger av opplysningen. */
    tekster: Record<
      | 'forklaring'
      | 'forklaringHjelp'
      | 'forkastTekst'
      | 'kanIkkeLages'
      | 'linjeForklaring'
      | 'panel'
      | 'panelTom'
      | 'seBrevet',
      string
    >;
    /** Opplysningen brevet gjelder, som rader med etikett og verdi. `brev` gjør verdien til en lenke. */
    rader: { dt: string; dd: string; brev?: { id: string } }[];
    /** Hva brevet gjør med saken, ett avsnitt per linje. */
    virkninger: string[];
    /** Virkningene i brevkontrollen. */
    iBrevkontrollen: string[];
    /** Det som hindrer brevet, også før TE har forsøkt. */
    mangel: string | null;
    /** Hovedlinjene om feltet når ingenting mangler. */
    linjer: string[];
    /** Datoene i feltet som står i tidslinja når ingenting mangler. */
    utfylt?: { naar: string; hva: string; kilde: string }[];
    kommando: Record<string, unknown>;
    forklaring: string;
    /** Feltet, med ID-en det skal ha, og feilen etter et forsøk. ID-en får fokus når noe mangler. */
    felt: Snippet<[string, string | null]>;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
  } = $props();
  const uid = $props.id();
  const flyt = sendeflyt(() => kjernesak, `${uid}-hindring`);
  const hovedlinjer = $derived(
    mangel ? [] : [...linjer, ...(forklaring.trim() ? [tekster.linjeForklaring] : [])]
  );
  const iTidslinja = $derived([
    ...(mangel ? [] : utfylt),
    { naar: dagensDato(), hva: TIDSLINJE.brevetSendes, kilde: KRAVSKJEMA.naarDuSender },
  ]);

  function seBrevet() {
    return flyt.send({
      mangler: mangel ? () => document.getElementById(`${uid}-felt`) : null,
      kommando,
      kanIkkeLages: tekster.kanIkkeLages,
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({ kommando, ...brevet, virkninger: iBrevkontrollen }),
    });
  }

  const smal = medietreff(SMAL);
  const radbrev = $derived(rader.find((r) => r.brev)?.brev ?? null);
  const aapnes = $derived(brevene(u).find((b) => b.id === radbrev?.id) ?? null);
  const lesbare = $derived(aapnes ? lesbareVedSkjemaet(u, aapnes.spor, [aapnes]) : []);
  /** Brevet som står ved siden av, eller `null` når panelet står der. */
  let valgtId = $state<string | null>(null);
  const valgt = $derived(lesbare.find((b) => b.id === valgtId) ?? null);
  const leseId = $derived(`${uid}-lesebrev`);
  const lenkeId = $derived(`${uid}-brevlenke`);
  // Knappen forsvinner med brevet, så fokus går tilbake til lenken som åpnet det (WCAG 2.4.3).
  function lukkBrevet() {
    valgtId = null;
    void fokuser(() => document.getElementById(lenkeId));
  }
</script>

{#snippet sendeknapp()}
  <Sendeknapp {flyt} onclick={seBrevet}>{tekster.seBrevet}</Sendeknapp>
{/snippet}

{#snippet lesepanel(iRaden: boolean)}
  <Brevpanel
    id={leseId}
    brev={valgt!}
    journal={kjernesak.journal}
    {lesbare}
    {iRaden}
    onles={(b) => (valgtId = b)}
    hentPdf={kjernesak.hentPdf}
    onlukk={lukkBrevet}
  />
{/snippet}

<Arbeidsflate leser={!!valgt && !smal.treff}>
  {#snippet hoved()}
    {#if smal.treff}<Skjemasteg onkontroll={seBrevet} />{/if}
    <Utkastkort
      id={`${uid}-tittel`}
      {...utkastetsHode(u, tittel)}
      avsender="TE"
      onsubmit={seBrevet}
    >
      <div class="gjelder">
        <FileText size={16} aria-hidden="true" />
        <dl>
          {#each rader as r (r.dt)}
            <div>
              <dt>{r.dt}</dt>
              <dd>
                {#if r.brev && aapnes}<Knapp
                    variant="lenke"
                    kompakt
                    iFlukt
                    id={lenkeId}
                    onclick={() => (valgtId = valgt?.id === aapnes.id ? null : aapnes.id)}
                    aria-expanded={!!valgt}
                    aria-controls={valgt ? leseId : undefined}>{r.dd}</Knapp
                  >{:else}{r.dd}{/if}
              </dd>
            </div>
          {/each}
        </dl>
      </div>
      {#if valgt && smal.treff}
        <div class="innebrev">
          {@render lesepanel(true)}
        </div>
      {/if}

      <div class="innhold">
        <div class="virkning">
          {#each virkninger as v (v)}<p>{v}</p>{/each}
        </div>

        {@render felt(`${uid}-felt`, flyt.forsoekt ? mangel : null)}

        <Tekstomraade
          id={`${uid}-forklaring`}
          etikett={tekster.forklaring}
          valgfri
          hjelp={tekster.forklaringHjelp}
          rader={4}
          bind:verdi={forklaring}
        />
      </div>

      <Skjemafot knapp={sendeknapp}>
        <Forkastutkast tekst={tekster.forkastTekst} {onforkast} />
      </Skjemafot>
    </Utkastkort>
  {/snippet}

  {#snippet hoeyre()}
    {#if valgt && !smal.treff}
      {@render lesepanel(false)}
    {:else}
      <Panelramme fast stegene onkontroll={seBrevet}>
        <Hovedlinjer
          tittel={tekster.panel}
          tom={tekster.panelTom}
          linjer={hovedlinjer.map((tekst) => ({ tekst, lag: null }))}
          alternativer={false}
        />
      </Panelramme>
      <Skjematidslinje
        {u}
        {spor}
        regler={kjernesak.regler}
        utfylt={iTidslinja}
        gjelder={radbrev?.id}
      />
    {/if}
  {/snippet}
</Arbeidsflate>

<style>
  .innebrev {
    display: grid;
    gap: var(--spacing-2);
    margin-top: var(--spacing-4);
  }
  .gjelder {
    display: flex;
    gap: var(--spacing-3);
    padding: var(--spacing-3) var(--spacing-4);
    background: var(--surface-inset);
    border-radius: var(--r-innfelt);
    font-size: 14px;
  }
  .gjelder :global(svg) {
    flex: none;
    margin-top: 3px;
  }
  .gjelder dl {
    display: grid;
    gap: var(--spacing-1);
    margin: 0;
  }
  .gjelder dl > div {
    display: grid;
    grid-template-columns: 8rem 1fr;
    gap: var(--spacing-3);
  }
  .gjelder dt {
    color: var(--ink-3);
  }
  .gjelder dd {
    margin: 0;
    color: var(--ink);
  }
  .innhold {
    display: grid;
    gap: var(--spacing-6);
    padding: var(--spacing-6) 0;
  }
  .virkning {
    display: grid;
    gap: var(--spacing-2);
    color: var(--ink-2);
  }
  @media (max-width: 560px) {
    .gjelder dl > div {
      grid-template-columns: 1fr;
      gap: 0;
    }
  }
</style>
