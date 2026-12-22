<!--
  Rapporten for prosjektet (BF-53, #3101), etter prototypen
  `docs/design/prototyper/rapporten-for-prosjektet.html`: nøkkeltallene, forklaringen og sakene
  gruppert etter forholdet. Tallene kommer fra ruten, og begge parter ser de samme.
-->
<script lang="ts">
  import { Download } from 'lucide-svelte';
  import { tick } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import type { Rapportgruppe } from '#kjerne/utledning/rapport.ts';
  import {
    GRUPPENES_NAVN,
    RAPPORTENS_FORBEHOLD,
    SLIK_LESES_SUMMENE,
    type Rapportsvaret,
  } from '#lib/kontroll/rapport.ts';
  import Topplinje from '#lib/components/toppen/Topplinje.svelte';
  import Fold from './Fold.svelte';
  import Knapp from './Knapp.svelte';
  import Knapperad from './Knapperad.svelte';
  import Prosjektfaner from './Prosjektfaner.svelte';
  import Rapportliste from './Rapportliste.svelte';
  import Rapportnoekkeltall from './Rapportnoekkeltall.svelte';
  import Rapporttabell from './Rapporttabell.svelte';
  import { medietreff } from './medie.svelte';
  import { rapportvisning, type Kolonnevalg } from './rapporten';
  import { oppramset, RAPPORTEN, SAKEN } from './tekster';

  let {
    rapport,
    laster = false,
    feil = null,
    onproevIgjen,
    hentExcel,
    prosjektNavn,
    sakslenke,
    saksliste,
    rapportside,
    prosjekter,
    bruker = null,
  }: {
    rapport: Rapportsvaret | null;
    laster?: boolean;
    feil?: string | null;
    onproevIgjen?: () => void;
    hentExcel: () => Promise<Blob>;
    prosjektNavn: string;
    /** Kalleren gir lenkene løst. */
    sakslenke: (sakId: string) => string;
    saksliste: string;
    rapportside: string;
    /** Lenken til prosjektvelgeren, som i `Saksliste`. */
    prosjekter?: string | null;
    bruker?: { name?: string; email?: string } | null;
  } = $props();

  const visning = $derived(rapport && rapportvisning(rapport));
  const tomt = $derived(!!visning && !visning.grupper.length && !visning.utenforGruppene.length);
  const FORKLARINGEN = [...SLIK_LESES_SUMMENE, RAPPORTEN.stolpen];

  const smal = medietreff('(max-width: 799px)');
  const bred = medietreff('(min-width: 1260px)');
  let kolonnevalg = $state<Kolonnevalg | null>('samlet');
  // «Alle kolonner» får ikke plass under 1260 px, så et smalere vindu viser «Samlet» (U-3).
  const valg = $derived(
    !kolonnevalg || (kolonnevalg === 'alle' && !bred.treff) ? 'samlet' : kolonnevalg
  );
  const VALGENE = $derived([
    { verdi: 'samlet' as const, tekst: RAPPORTEN.samlet },
    { verdi: 'vederlag' as const, tekst: RAPPORTEN.vederlag },
    { verdi: 'frist' as const, tekst: RAPPORTEN.fristforlengelse },
    ...(bred.treff ? [{ verdi: 'alle' as const, tekst: RAPPORTEN.alleKolonner }] : []),
  ]);

  const aapne = new SvelteSet<Rapportgruppe>();
  const veksle = (gruppe: Rapportgruppe) =>
    aapne.has(gruppe) ? aapne.delete(gruppe) : aapne.add(gruppe);
  function veksleAlle() {
    if (aapne.size) aapne.clear();
    else for (const g of visning?.grupper ?? []) aapne.add(g.gruppe);
  }
  /** Åpner gruppen saken står i, og går til raden (U-16). */
  async function gaaTil(sakId: string) {
    const gruppe = visning?.gruppeFor.get(sakId);
    if (gruppe) aapne.add(gruppe);
    await tick();
    const raden = document.getElementById(`rad-${sakId}`);
    raden?.scrollIntoView({ block: 'center' });
    raden?.focus({ preventScroll: true });
  }

  let henter = $state(false);
  let excelfeil = $state(false);
  async function lastNed() {
    if (!rapport || henter) return;
    henter = true;
    excelfeil = false;
    try {
      const fil = await hentExcel();
      const lenke = document.createElement('a');
      lenke.href = URL.createObjectURL(fil);
      lenke.download = RAPPORTEN.filnavn(prosjektNavn, rapport.dato);
      lenke.click();
      setTimeout(() => URL.revokeObjectURL(lenke.href), 30000);
    } catch {
      excelfeil = true;
    } finally {
      henter = false;
    }
  }
</script>

<div class="termino side">
  <Topplinje {bruker} prosjekt={{ navn: prosjektNavn, href: prosjekter }} />
  <Prosjektfaner fane="rapport" {saksliste} rapport={rapportside} />

  <main>
    <div class="hode">
      <div>
        <h1>{RAPPORTEN.rapport}</h1>
        {#if rapport}
          <p class="meta">
            {RAPPORTEN.standen(rapport.regnet_ut)}
            {RAPPORTEN.regelversjon(rapport.regelversjon)}
            {RAPPORTEN.sammeRapport}
          </p>
        {/if}
      </div>
      {#if rapport}
        <div class="excel">
          <Knapp opptatt={henter} onclick={lastNed}
            ><Download size={16} aria-hidden="true" />{henter
              ? RAPPORTEN.lasterNed
              : RAPPORTEN.lastNed}</Knapp
          >
          <p class="excelfeil" role="alert">{excelfeil ? RAPPORTEN.lastNedFeil : ''}</p>
        </div>
      {/if}
    </div>

    {#if rapport && visning}
      <Rapportnoekkeltall summer={rapport.hele_prosjektet} />
      {#if tomt}
        <p class="tomt">{RAPPORTEN.tom}</p>
      {:else}
        <p class="forbehold">{RAPPORTENS_FORBEHOLD.join(' ')}</p>
        <Fold id="slik-leses" retning="hoeyre">
          {#snippet tittel()}{RAPPORTEN.slikLeses}{/snippet}
          <dl class="forklaring">
            {#each FORKLARINGEN as f (f.spoersmaal)}
              <div>
                <dt>{f.spoersmaal}</dt>
                <dd>{f.svar}</dd>
              </div>
            {/each}
          </dl>
        </Fold>

        <div class="linje">
          <h2 id="sakene">{RAPPORTEN.sakene}</h2>
          {#if !smal.treff}
            <Knapperad
              navn="kolonner"
              spoersmaal={RAPPORTEN.kolonner}
              skjultSpoersmaal
              valg={VALGENE}
              bind:verdi={() => valg, (v) => (kolonnevalg = v)}
            />
          {/if}
          <div class="fold">
            <Knapp variant="lenke" kompakt dempet onclick={veksleAlle}
              >{aapne.size ? RAPPORTEN.lukkAlle : RAPPORTEN.aapneAlle}</Knapp
            >
          </div>
        </div>
        {#if smal.treff}
          <Rapportliste
            {visning}
            summer={rapport.hele_prosjektet}
            {aapne}
            {veksle}
            {sakslenke}
            {gaaTil}
          />
        {:else}
          <Rapporttabell
            {visning}
            summer={rapport.hele_prosjektet}
            {valg}
            {aapne}
            {veksle}
            {sakslenke}
            {gaaTil}
            navnetAv="sakene"
          />
        {/if}
        {#if visning.tomme.length}
          <p class="tomme">
            {RAPPORTEN.ingenSaker(oppramset(visning.tomme.map((g) => GRUPPENES_NAVN[g])))}
          </p>
        {/if}
      {/if}
    {:else if feil}
      <div class="tilstand" role="alert">
        <h2>{RAPPORTEN.lastefeil}</h2>
        <p>{RAPPORTEN.lastefeilBeklager}</p>
        <p class="detaljer">{SAKEN.lastefeilDetaljer(feil)}</p>
        {#if onproevIgjen}<Knapp onclick={onproevIgjen}>{SAKEN.proevIgjen}</Knapp>{/if}
      </div>
    {:else if laster}
      <p class="tilstand" role="status">{RAPPORTEN.laster}</p>
    {/if}
  </main>
</div>

<style>
  .side {
    --rapportkant: 24px;
    display: flow-root;
    min-height: 100dvh;
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 14px;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
  }
  main {
    max-width: 1288px;
    margin: 0 auto;
    padding: 0 var(--rapportkant) 64px;
  }
  .hode {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--spacing-3) var(--spacing-6);
    padding: 28px 0 20px;
  }
  h1 {
    font-size: 27px;
    font-weight: 700;
    letter-spacing: var(--sperring-24);
    line-height: 1.25;
  }
  .meta {
    margin-top: 4px;
    color: var(--ink-3);
    text-wrap: pretty;
  }
  .excelfeil {
    max-width: 280px;
    color: var(--danger);
    font-weight: 500;
  }
  .excelfeil:not(:empty) {
    margin-top: var(--spacing-2);
  }
  .forbehold {
    margin-top: var(--spacing-3);
    color: var(--ink-3);
    font-size: 12px;
    text-wrap: pretty;
  }
  .forklaring {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
    gap: var(--spacing-5) var(--spacing-10);
    margin: 0;
    padding: var(--spacing-2) 0 var(--spacing-4);
  }
  dt {
    font-weight: 600;
  }
  dd {
    max-width: 70ch;
    margin: 2px 0 0;
    color: var(--ink-2);
    text-wrap: pretty;
  }
  .linje {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-3) var(--spacing-5);
    margin: var(--spacing-10) 0 var(--spacing-3);
  }
  h2 {
    font-size: 18px;
    font-weight: 700;
  }
  .fold {
    margin-left: auto;
  }
  .tomme,
  .tomt {
    margin-top: var(--spacing-4);
    color: var(--ink-2);
  }
  .tilstand {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--spacing-2);
    padding: 40px 16px;
    color: var(--ink-3);
    text-align: center;
  }
  .tilstand h2 {
    color: var(--ink);
    font-size: 20px;
  }
  .detaljer {
    font-size: 12px;
  }
  @media (max-width: 799px) {
    .side {
      --rapportkant: 16px;
    }
    h1 {
      font-size: 24px;
    }
    .hode {
      padding-top: 22px;
    }
  }
</style>
