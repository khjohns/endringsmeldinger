<!--
  Brevene som venter på godkjenning fra den innloggede, på tvers av prosjektene, det eldste først (U-4
  i BF-56). Raden begynner med sakens tittel, fordi flere brev har samme brevtittel.
-->
<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import { resolve } from '$app/paths';
  import Topplinje from '#lib/components/toppen/Topplinje.svelte';
  import {
    hentTilGodkjenning,
    tilGodkjenning,
  } from '#lib/components/toppen/tilgodkjenning.svelte.ts';
  import Lastefeil from '#lib/components/varden/Lastefeil.svelte';
  import Melding from '#lib/components/varden/Melding.svelte';
  import {
    GODKJENNINGEN as T,
    kortDatoMedAar,
    medSkille,
    SAKEN,
  } from '#lib/components/varden/tekster/index.ts';
  import { kroner, sakensKode } from '#lib/kjernesak/endringsordre.ts';
  import Endretmerke from './Endretmerke.svelte';
  import { brevlenken } from './lenken.ts';

  let { bruker = null }: { bruker?: { name?: string } | null } = $props();
  const koen = $derived(tilGodkjenning.koen);
</script>

<div class="termino side">
  <Topplinje {bruker} />
  <main>
    <h1 id="koe-tittel">{T.tittel}</h1>
    {#if koen?.ufullstendig}
      <div class="melding">
        <Melding art="info" ikon levende={false}><p>{T.ufullstendig}</p></Melding>
      </div>
    {/if}
    <section class="kort" aria-labelledby="koe-tittel">
      {#if tilGodkjenning.feil}
        <Lastefeil
          tittel={T.lastefeil}
          forklaring={SAKEN.lastefeilBeklager}
          ramme={false}
          onproevIgjen={hentTilGodkjenning}
        />
      {:else if !koen}
        <p class="tilstand" role="status">{T.laster}</p>
      {:else if koen.godkjenninger.length === 0}
        <div class="tilstand">
          <p class="tomtittel">{koen.ufullstendig ? T.ingenFunnet : T.tomTittel}</p>
        </div>
      {:else}
        <div class="hoder" aria-hidden="true">
          <span>{T.sak}</span><span>{T.brev}</span><span>{T.lagtFramAv}</span><span class="tall"
            >{T.fullmaktDuMaaHa}</span
          >
        </div>
        <ol>
          {#each koen.godkjenninger as b (b.pakke_id)}
            <li>
              <a href={resolve(...brevlenken(b))}>
                <span class="sak">
                  <span class="tittel">{b.sakstittel}</span>
                  <span class="under"
                    >{medSkille(b.sakskode && sakensKode(b.sakskode), b.prosjektnavn)}</span
                  >
                </span>
                <span class="celle"
                  ><span class="ledetekst">{T.brev}</span><span>{b.brevtittel}</span></span
                >
                <span class="celle"
                  ><span class="ledetekst">{T.lagtFramAv}</span>
                  <span
                    >{b.saksbehandler}<span class="under">{kortDatoMedAar(b.lagt_fram)}</span></span
                  ></span
                >
                <span class="celle tall"
                  ><span class="ledetekst">{T.fullmaktDuMaaHa}</span>
                  <span
                    ><b>{b.beloep === null ? T.ubegrenset : kroner(b.beloep)}</b>
                    {#if b.beloep !== b.beloep_lagt_fram}<Endretmerke />{/if}</span
                  ></span
                >
                <ChevronRight size={18} aria-hidden="true" />
              </a>
            </li>
          {/each}
        </ol>
      {/if}
    </section>
  </main>
</div>

<style>
  .side {
    display: flow-root;
    min-height: 100dvh;
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 15px;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
  }
  main {
    width: min(1120px, 92%);
    margin: 36px auto 64px;
  }
  h1 {
    margin-bottom: 20px;
    font-size: 27px;
    font-weight: 700;
    letter-spacing: var(--sperring-24);
    line-height: 1.25;
  }
  .melding {
    margin-bottom: var(--spacing-4);
  }
  .kort {
    overflow: hidden;
    border-radius: var(--r-kort);
    background: var(--surface);
    box-shadow:
      0 5px 22px rgb(24 59 48 / 4%),
      0 1px 3px rgb(24 59 48 / 10%);
  }
  .tilstand {
    padding: 48px var(--spacing-6);
    text-align: center;
  }
  .tomtittel {
    font-size: 17px;
    font-weight: 600;
  }
  .hoder,
  a {
    display: grid;
    grid-template-columns: minmax(0, 13fr) minmax(0, 12fr) minmax(0, 7fr) minmax(0, 5fr) 18px;
    align-items: center;
    gap: var(--spacing-4);
    padding: var(--spacing-4) var(--spacing-6);
  }
  .hoder {
    padding-block: var(--spacing-3);
    background: var(--surface-warm);
    color: var(--ink-2);
    font-size: 12px;
    font-weight: 500;
  }
  ol {
    list-style: none;
  }
  li {
    border-top: var(--rule);
  }
  a {
    color: inherit;
    font-size: 14px;
    text-decoration: none;
  }
  a:hover {
    background: var(--surface-warm);
  }
  a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: -2px;
  }
  .sak {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .tittel {
    display: block;
    font-size: 16px;
    font-weight: 500;
  }
  a:hover .tittel {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .under {
    display: block;
    color: var(--ink-3);
    font-size: 14px;
  }
  .tall {
    text-align: right;
  }
  .celle b {
    font-weight: 600;
  }
  .ledetekst {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  @media (max-width: 760px) {
    .hoder {
      display: none;
    }
    a {
      position: relative;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--spacing-2);
      padding: var(--spacing-4) 44px var(--spacing-4) var(--spacing-4);
    }
    a > :global(svg) {
      position: absolute;
      top: 50%;
      right: var(--spacing-4);
      transform: translateY(-50%);
    }
    .celle {
      display: grid;
      grid-template-columns: 9em minmax(0, 1fr);
      gap: var(--spacing-3);
    }
    .celle.tall {
      text-align: left;
    }
    .ledetekst {
      position: static;
      width: auto;
      height: auto;
      clip-path: none;
      color: var(--ink-3);
      white-space: normal;
    }
  }
</style>
