<!--
  Skjemaet for et eget brev der TE oppgir én dato: korrigeringen av datoen i påberopelsen (BF-02A),
  datoen etter punkt 34.1.3 (BF-48) og rettingen av datoen for et varsel eller et krav lagt til
  (BF-50). Utkastkortet har opplysningen brevet gjelder, hva brevet gjør med saken, datofeltet og
  forklaringen, med knappen til brevkontrollen og «Forkast utkast» nederst (#3065). Panelet til
  høyre har hovedlinjene over tidslinja. Brevet en rad viser til, åpnes ved siden av, med pilene fra
  sporsiden (`Brevpanel`, #3066). Skjemaet viser feilen ved datoen etter et forsøk, lager brevet og
  åpner brevkontrollen. Kalleren eier teksten, regelen for datoen og kommandoen (#3345).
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
  import type { Korrigeringsvalg } from './kommandoer';
  import { brevene } from './lesing';
  import { lesbareVedSkjemaet } from './lesbare';
  import { fokuser } from './mangler';
  import Datofelt from './Datofelt.svelte';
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
    dato,
    linjer,
    iTidslinja,
    kommando,
    valg = $bindable(),
    underDatoen,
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
      | 'datoHjelp'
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
    /** `feil` er det som hindrer datoen, også før TE har forsøkt. */
    dato: { etikett: string; maks: string; feil: string | null };
    /** Hovedlinjene om en dato uten feil. */
    linjer: (dato: string) => string[];
    /** Navnet på datoen i tidslinja, der den står når den er uten feil. */
    iTidslinja: string;
    kommando: Record<string, unknown>;
    /** Datoen er «2026-09-20», og tom før TE har skrevet den. */
    valg: Korrigeringsvalg;
    /** Det som står rett under datofeltet, med ID-en til feltet. */
    underDatoen?: Snippet<[string]>;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
  } = $props();
  const uid = $props.id();
  const flyt = sendeflyt(() => kjernesak, `${uid}-hindring`);
  const hovedlinjer = $derived(
    dato.feil
      ? []
      : [...linjer(valg.dato), ...(valg.forklaring.trim() ? [tekster.linjeForklaring] : [])]
  );
  const utfylt = $derived([
    ...(dato.feil ? [] : [{ naar: valg.dato, hva: iTidslinja, kilde: TIDSLINJE.nyDato }]),
    { naar: dagensDato(), hva: TIDSLINJE.brevetSendes, kilde: KRAVSKJEMA.naarDuSender },
  ]);

  function seBrevet() {
    return flyt.send({
      mangler: dato.feil ? () => document.getElementById(`${uid}-dato`) : null,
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

        <div>
          <Datofelt
            id={`${uid}-dato`}
            etikett={dato.etikett}
            hjelp={tekster.datoHjelp}
            maks={dato.maks}
            bind:verdi={valg.dato}
            paakrevd
            feil={flyt.forsoekt ? dato.feil : null}
          />
          {@render underDatoen?.(`${uid}-dato`)}
        </div>

        <Tekstomraade
          id={`${uid}-forklaring`}
          etikett={tekster.forklaring}
          valgfri
          hjelp={tekster.forklaringHjelp}
          rader={4}
          bind:verdi={valg.forklaring}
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
      <Skjematidslinje {u} {spor} regler={kjernesak.regler} {utfylt} gjelder={radbrev?.id} />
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
