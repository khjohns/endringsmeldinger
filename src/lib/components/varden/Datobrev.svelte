<!--
  Skjemaet for et eget brev der TE oppgir én dato: korrigeringen av datoen i påberopelsen (BF-02A),
  datoen etter punkt 34.1.3 (BF-48) og rettingen av datoen for et varsel eller et krav lagt til
  (BF-50). Utkastkortet har opplysningen brevet gjelder, hva brevet gjør med saken, datofeltet og
  forklaringen, med knappen til brevkontrollen og «Forkast utkast» nederst (#3065). Panelet til
  høyre har hovedlinjene over tidslinja. Brevet en rad viser til, åpnes ved siden av, med pilene fra
  sporsiden (`Brevpanel`, #3066). Kalleren lager kommandoen, kontrollerer datoen og sender.
-->
<script lang="ts">
  import { FileText } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Arbeidsflate from './Arbeidsflate.svelte';
  import Brevpanel from './Brevpanel.svelte';
  import Knapp from './Knapp.svelte';
  import { brevene } from './lesing';
  import { lesbareVedSkjemaet } from './lesbare';
  import { fokuser } from './mangler';
  import { SKJEMA } from './tekster';
  import Datofelt from './Datofelt.svelte';
  import Forkastutkast from './Forkastutkast.svelte';
  import Hovedlinjer from './Hovedlinjer.svelte';
  import { SMAL, medietreff } from './medie.svelte';
  import Panelramme from './Panelramme.svelte';
  import Skjemafot from './Skjemafot.svelte';
  import Skjemasteg from './Skjemasteg.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import Utkastkort from './Utkastkort.svelte';
  import type { utkastetsHode } from './utkastetsHode';

  let {
    id,
    kjernesak,
    u,
    hode,
    onsubmit,
    rader,
    virkninger,
    dato,
    datoen = $bindable(),
    forklaring,
    forklaringen = $bindable(),
    panel,
    sendeknapp,
    tidslinje,
    forkastTekst,
    onforkast,
  }: {
    /** Prefikset for ID-ene; datofeltet har `${id}-dato`. */
    id: string;
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    hode: ReturnType<typeof utkastetsHode>;
    onsubmit: () => void;
    /** Opplysningen brevet gjelder, som rader med etikett og verdi. `brev` gjør verdien til en lenke. */
    rader: { dt: string; dd: string; brev?: { id: string } }[];
    /** Hva brevet gjør med saken, ett avsnitt per linje. */
    virkninger: string[];
    dato: { etikett: string; hjelp: string; maks: string; feil: string | null };
    /** «2026-09-20», tom før TE har skrevet den. */
    datoen: string;
    forklaring: { etikett: string; hjelp: string };
    forklaringen: string;
    panel: { tittel: string; tom: string; linjer: { tekst: string; lag: null }[] };
    sendeknapp: Snippet;
    tidslinje: Snippet;
    forkastTekst: string;
    onforkast: () => void;
  } = $props();
  const smal = medietreff(SMAL);
  const radbrev = $derived(rader.find((r) => r.brev)?.brev ?? null);
  const aapnes = $derived(brevene(u).find((b) => b.id === radbrev?.id) ?? null);
  const lesbare = $derived(aapnes ? lesbareVedSkjemaet(u, aapnes.spor, aapnes) : []);
  /** Brevet som står ved siden av, eller `null` når panelet står der. */
  let valgtId = $state<string | null>(null);
  const valgt = $derived(lesbare.find((b) => b.id === valgtId) ?? null);
  const leseId = $derived(`${id}-lesebrev`);
  const lenkeId = $derived(`${id}-brevlenke`);
  // Knappen forsvinner med brevet, så fokus går tilbake til lenken som åpnet det (WCAG 2.4.3).
  function lukkBrevet() {
    valgtId = null;
    void fokuser(() => document.getElementById(lenkeId));
  }
</script>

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
    {#if smal.treff}<Skjemasteg onkontroll={onsubmit} />{/if}
    <Utkastkort id={`${id}-tittel`} {...hode} avsender="TE" {onsubmit}>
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
          <Knapp variant="lenke" kompakt onclick={lukkBrevet}>{SKJEMA.lukkBrevet}</Knapp>
        </div>
      {/if}

      <div class="innhold">
        <div class="virkning">
          {#each virkninger as v (v)}<p>{v}</p>{/each}
        </div>

        <Datofelt
          id={`${id}-dato`}
          etikett={dato.etikett}
          hjelp={dato.hjelp}
          maks={dato.maks}
          bind:verdi={datoen}
          paakrevd
          feil={dato.feil}
        />

        <Tekstomraade
          id={`${id}-forklaring`}
          etikett={forklaring.etikett}
          valgfri
          hjelp={forklaring.hjelp}
          rader={4}
          bind:verdi={forklaringen}
        />
      </div>

      <Skjemafot knapp={sendeknapp}>
        <Forkastutkast tekst={forkastTekst} {onforkast} />
      </Skjemafot>
    </Utkastkort>
  {/snippet}

  {#snippet hoeyre()}
    {#if valgt && !smal.treff}
      {@render lesepanel(false)}
    {:else}
      <Panelramme fast stegene onkontroll={onsubmit}>
        <Hovedlinjer
          tittel={panel.tittel}
          tom={panel.tom}
          linjer={panel.linjer}
          alternativer={false}
        />
      </Panelramme>
      {@render tidslinje()}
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
