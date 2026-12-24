<!--
  Rapporten for prosjektet (BF-53, #3101), etter prototypen
  `docs/design/prototyper/rapporten-for-prosjektet.html`: nøkkeltallene, forklaringen og sakene
  gruppert etter forholdet, med utvalget bak et nøkkeltall, søket, filtrene og sorteringen. Tallene
  kommer fra ruten, og begge parter ser de samme.
-->
<script lang="ts">
  import { Download } from 'lucide-svelte';
  import { tick, untrack } from 'svelte';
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
  import Lastefeil from './Lastefeil.svelte';
  import Prosjektfaner from './Prosjektfaner.svelte';
  import Rapportliste from './Rapportliste.svelte';
  import Rapportnoekkeltall from './Rapportnoekkeltall.svelte';
  import Rapportregnestykke from './Rapportregnestykke.svelte';
  import Rapporttabell from './Rapporttabell.svelte';
  import Rapportverktoy from './Rapportverktoy.svelte';
  import { lastNedFil } from './lastNed';
  import { medietreff } from './medie.svelte';
  import { rapportvisning } from './rapporten';
  import {
    STANDARDVALG,
    viserNoen,
    type Filter,
    type Kolonnevalg,
    type Rapportvalg,
    type Sorteringsfelt,
    type Utvalg,
  } from './rapportvalg';
  import { oppramset, RAPPORTEN } from './tekster';

  let {
    rapport: lastet,
    laster = false,
    feil = false,
    teamhindring = null,
    onproevIgjen,
    hentExcel,
    prosjektNavn,
    sakslenke,
    saksliste,
    rapportside,
    prosjekter,
    bruker = null,
    valg = $bindable(STANDARDVALG),
    tilbakeTil = null,
  }: {
    rapport: Rapportsvaret | null;
    laster?: boolean;
    feil?: boolean;
    /** Forklaringen når lista over teamene hindrer tilgangen (DL-U21). */
    teamhindring?: string | null;
    onproevIgjen?: () => unknown;
    /** `null` i demoen, som ikke har serveren som lager fila. */
    hentExcel: (() => Promise<Blob>) | null;
    prosjektNavn: string;
    /** Kalleren gir lenkene løst. */
    sakslenke: (sakId: string) => string;
    saksliste: string;
    rapportside: string;
    /** Lenken til prosjektvelgeren, som i `Saksliste`. */
    prosjekter?: string | null;
    bruker?: { name?: string } | null;
    /** Valgene leseren har gjort. Ruten holder dem i adressen (T-6). */
    valg?: Rapportvalg;
    /** Saken leseren kommer tilbake fra (U-5). */
    tilbakeTil?: string | null;
  } = $props();

  // Spørringen beholder den forrige rapporten når en ny henting feiler (DL-U21 punkt 2).
  const rapport = $derived(teamhindring ? null : lastet);

  const smal = medietreff('(max-width: 799px)');
  // Lista på smal skjerm har ingen stolpe.
  const forklaringen = $derived(
    smal.treff ? SLIK_LESES_SUMMENE : [...SLIK_LESES_SUMMENE, RAPPORTEN.stolpen]
  );
  const bred = medietreff('(min-width: 1260px)');
  // «Alle kolonner» får ikke plass under 1260 px, så et smalere vindu viser «Samlet» (U-3).
  const kolonnevalg = $derived<Kolonnevalg>(
    valg.kolonner === 'alle' && !bred.treff ? 'samlet' : valg.kolonner
  );
  const VALGENE = $derived([
    { verdi: 'samlet' as const, tekst: RAPPORTEN.samlet },
    { verdi: 'vederlag' as const, tekst: RAPPORTEN.vederlag },
    { verdi: 'frist' as const, tekst: RAPPORTEN.fristforlengelse },
    ...(bred.treff ? [{ verdi: 'alle' as const, tekst: RAPPORTEN.alleKolonner }] : []),
  ]);

  /**
   * Kolonnen med tallet det sorteres etter, kan være skjult. Da står sakene etter nummeret.
   * Nedtrekkslista på smal skjerm har én retning per felt.
   */
  const sortering = $derived.by(() => {
    const { etter } = valg.sortering;
    if (smal.treff) return { etter, synkende: foerstSynkende(etter) };
    return etter !== 'sak' && !harKolonnen(kolonnevalg, etter)
      ? STANDARDVALG.sortering
      : valg.sortering;
  });
  /** Valgene med kolonnene og sorteringen som får plass. */
  const gjeldende = $derived({ ...valg, kolonner: kolonnevalg, sortering });
  const visning = $derived(rapport && rapportvisning(rapport, gjeldende));
  const tomt = $derived(visning?.antall === 0);
  const noen = $derived(viserNoen(valg));

  /** Et tall står størst først ved første klikk, og saksnummeret lavest først (U-5). */
  const foerstSynkende = (etter: Sorteringsfelt) => etter !== 'sak';
  function harKolonnen(kolonner: Kolonnevalg, felt: Sorteringsfelt) {
    return kolonner === 'samlet' || kolonner === 'alle' || kolonner === felt;
  }

  const endre = (del: Partial<Rapportvalg>) => (valg = { ...valg, ...del });
  /** Alle sakene. Gruppene som sto åpne før, står i `aapne` og er åpne igjen (U-5). */
  const ALLE = { utvalg: null, filter: null, finn: '', lukket: [] };

  /** Kolonnene følger utvalget, så feltet som er med i tallet, alltid vises. */
  function kolonneneFor(utvalg: Utvalg): Kolonnevalg {
    if (kolonnevalg === 'alle') return 'alle';
    if (utvalg === 'uenighet') return 'vederlag';
    if (kolonnevalg === 'samlet') return valg.kolonner;
    return utvalg === 'frist' || utvalg === 'frist-i-eo' ? 'frist' : 'vederlag';
  }
  const undersoek = (utvalg: Utvalg) =>
    endre(valg.utvalg === utvalg ? ALLE : { ...ALLE, utvalg, kolonner: kolonneneFor(utvalg) });
  async function fjernUtvalget() {
    const forrige = valg.utvalg;
    endre(ALLE);
    await tick();
    document.getElementById(`vis-${forrige}`)?.focus();
  }
  const soek = (finn: string) => endre({ finn, utvalg: null, lukket: [] });
  /** «Uten beløp» gjelder vederlaget, så kolonnene for det må stå. */
  const filtrer = (filter: Filter | null) =>
    endre({
      filter,
      utvalg: null,
      lukket: [],
      ...(filter === 'uten-beloep' && valg.kolonner === 'frist' ? { kolonner: 'vederlag' } : {}),
    });
  const sorter = (etter: Sorteringsfelt) =>
    endre({
      sortering: {
        etter,
        synkende: sortering.etter === etter ? !sortering.synkende : foerstSynkende(etter),
      },
    });

  // Gruppene med treff er åpne til leseren lukker dem, og ellers er de lukket til leseren åpner dem.
  const gruppene = $derived(visning?.grupper.map((g) => g.gruppe) ?? []);
  const aapne = $derived(
    new Set(noen ? gruppene.filter((g) => !valg.lukket.includes(g)) : valg.aapne)
  );
  const settAapne = (gruppen: readonly Rapportgruppe[]) =>
    endre(noen ? { lukket: gruppene.filter((g) => !gruppen.includes(g)) } : { aapne: gruppen });
  const veksle = (gruppe: Rapportgruppe) =>
    settAapne(aapne.has(gruppe) ? [...aapne].filter((g) => g !== gruppe) : [...aapne, gruppe]);
  const veksleAlle = () => settAapne(aapne.size ? [] : gruppene);

  /** Viser saken og åpner gruppen den står i, og går til raden (U-5 og U-16). */
  async function gaaTil(sakId: string, block: 'center' | 'nearest' = 'center') {
    if (!visning) return;
    if (!visning.vises.has(sakId)) {
      endre(ALLE);
      await tick();
    }
    const gruppe = visning.gruppeFor.get(sakId);
    if (gruppe && valg.gruppert && !aapne.has(gruppe)) settAapne([...aapne, gruppe]);
    await tick();
    const raden = document.getElementById(`rad-${sakId}`);
    raden?.scrollIntoView({ block });
    raden?.focus({ preventScroll: true });
  }

  // Rapporten kan komme etter siden, så leseren føres til raden når begge finnes.
  let foert: string | null = null;
  $effect(() => {
    if (!tilbakeTil || !visning || tilbakeTil === foert) return;
    foert = tilbakeTil;
    const sakId = tilbakeTil;
    untrack(() => void gaaTil(sakId, 'nearest'));
  });

  let henter = $state(false);
  let excelfeil = $state(false);
  async function lastNed() {
    if (!rapport || !hentExcel || henter) return;
    henter = true;
    excelfeil = false;
    try {
      lastNedFil(await hentExcel(), RAPPORTEN.filnavn(prosjektNavn, rapport.dato));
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
      {#if rapport && !hentExcel}
        <p class="meta">{RAPPORTEN.utenExcel}</p>
      {:else if rapport}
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
      <Rapportnoekkeltall {rapport} utvalg={valg.utvalg} onvelg={undersoek} />
      <Rapportregnestykke ledd={visning.regnestykket} {gaaTil} onfjern={fjernUtvalget} />
      <p class="forbehold">{RAPPORTENS_FORBEHOLD.join(' ')}</p>
      {#if tomt}
        <p class="tomt">{RAPPORTEN.tom}</p>
      {:else}
        <div class="leses">
          <Fold id="slik-leses" retning="hoeyre">
            {#snippet tittel()}{RAPPORTEN.slikLeses}{/snippet}
            <dl class="forklaring">
              {#each forklaringen as f (f.spoersmaal)}
                <div>
                  <dt>{f.spoersmaal}</dt>
                  <dd>{f.svar}</dd>
                </div>
              {/each}
            </dl>
          </Fold>
        </div>

        <div class="linje">
          <h2 id="sakene">{RAPPORTEN.sakene}</h2>
          {#if !smal.treff}
            <Knapperad
              navn="kolonner"
              spoersmaal={RAPPORTEN.kolonner}
              skjultSpoersmaal
              valg={VALGENE}
              bind:verdi={() => kolonnevalg, (v) => endre({ kolonner: v ?? 'samlet' })}
            />
          {/if}
          {#if valg.gruppert && gruppene.length}
            <div class="fold">
              <Knapp variant="lenke" kompakt dempet onclick={veksleAlle}
                >{aapne.size ? RAPPORTEN.lukkAlle : RAPPORTEN.aapneAlle}</Knapp
              >
            </div>
          {/if}
        </div>
        <Rapportverktoy
          {valg}
          {rapport}
          smal={smal.treff}
          onsoek={soek}
          onfilter={filtrer}
          onsorter={sorter}
          ongrupper={(gruppert) => endre({ gruppert })}
        />
        <!-- Statusområdet står fast, så skjermleseren melder antallet når valgene endres (WCAG 4.1.3). -->
        <div class="treff" class:aapen={noen}>
          <p role="status">
            {#if noen && visning.vises.size}
              {RAPPORTEN.viser(visning.vises.size, visning.antall)}
              {valg.filter ? RAPPORTEN.filterforklaring[valg.filter] : ''}
            {:else if noen}
              {valg.finn.trim() && !valg.filter
                ? RAPPORTEN.ingenTreffSoek(valg.finn.trim())
                : RAPPORTEN.ingenTreff}
            {/if}
          </p>
          {#if noen && !visning.vises.size}
            <Knapp variant="lenke" kompakt onclick={() => endre(ALLE)}
              >{RAPPORTEN.visAlleSakene}</Knapp
            >
          {/if}
        </div>
        {#if !visning.vises.size}
          <!-- Beskjeden over sier at ingen saker passer. -->
        {:else if smal.treff}
          <Rapportliste
            {visning}
            summer={rapport.hele_prosjektet}
            valg={gjeldende}
            {aapne}
            {veksle}
            {sakslenke}
            {gaaTil}
          />
        {:else}
          <Rapporttabell
            {visning}
            summer={rapport.hele_prosjektet}
            valg={gjeldende}
            onsorter={sorter}
            {aapne}
            {veksle}
            {sakslenke}
            {gaaTil}
          />
        {/if}
        {#if visning.tomme.length && !noen && valg.gruppert}
          <p class="tomme">
            {RAPPORTEN.ingenSaker(oppramset(visning.tomme.map((g) => GRUPPENES_NAVN[g])))}
          </p>
        {/if}
      {/if}
    {:else if feil}
      <Lastefeil
        tittel={RAPPORTEN.lastefeil}
        forklaring={teamhindring ?? RAPPORTEN.lastefeilBeklager}
        {onproevIgjen}
      />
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
  .leses {
    margin-top: var(--spacing-2);
  }
  /* Pilen står ved overskriften, ikke ved kanten av siden. */
  .leses :global(.foldhode) {
    width: fit-content;
    min-height: 44px;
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
  .treff {
    margin: var(--spacing-3) 0;
  }
  .treff.aapen {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--spacing-1) var(--spacing-4);
    color: var(--ink-2);
    text-wrap: pretty;
  }
  .tomme,
  .tomt {
    margin-top: var(--spacing-4);
    color: var(--ink-2);
  }
  .tilstand {
    padding: 40px 16px;
    color: var(--ink-3);
    text-align: center;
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
