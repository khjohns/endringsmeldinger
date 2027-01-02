<!--
  Postene i et svar med én åpen post om gangen; de andre står som en leselinje med svaret slik
  det står i brevet (#1739, system.md). Lista er felles for sporene med poster, og valgene i
  den åpne posten er sporets eget (#1778).
-->
<script lang="ts" generics="P extends { id: string }">
  import type { Snippet } from 'svelte';
  import { fokuser } from './mangler';
  import Knapp from './Knapp.svelte';
  import { SKJEMA, SVARSKJEMA, type Leselinje } from './tekster';

  let {
    poster,
    prefiks,
    kolonne,
    valgt = $bindable(null),
    navn,
    brevoverskrift,
    beskrivelse,
    krever,
    kravet,
    leselinje,
    foersteFelt,
    kontrollerVedFerdig,
    valgene,
    sumrad,
  }: {
    poster: readonly P[];
    /** Starten på ID-ene i lista, så feltene i posten kan nås fra oppsummeringen. */
    prefiks: string;
    /** Overskriften over navnene, som «Post» eller «Frist» (prototypen `fristkrav-te.html#svar`). */
    kolonne: string;
    /** `id` til den åpne posten: `null` er den første, og en tom streng er ingen. */
    valgt?: string | null;
    /** Navnet posten står med, som betegnelsen på kravposten eller fristen. */
    navn: (p: P) => string;
    /** Overskriften i den åpne posten, som punktet i brevet. Raden har navnet. */
    brevoverskrift?: (p: P) => string | undefined;
    /** Det TE kalte posten, etter navnet. Med én post står den alene. */
    beskrivelse?: (p: P) => string;
    /** Kravet i posten, som en setning under navnet i den åpne posten, eller `null` uten setning. */
    krever: (p: P) => string | null;
    /** Kravet i kortform, i kolonnen «Kravet» i en lukket post. */
    kravet: (p: P) => string;
    /** Svaret i en lukket post, én linje per vilkår og standpunkt. Tom før posten er besvart. */
    leselinje: (p: P) => Leselinje[];
    /** Feltet som får fokus når posten åpnes. */
    foersteFelt: (p: P) => string;
    /** ID-en til et felt som må rettes før posten kan lukkes. */
    kontrollerVedFerdig?: (p: P) => string | null;
    /** Valgene i den åpne posten. */
    valgene: Snippet<[P]>;
    /** Raden under postene, med summene i kolonnen for svaret. `null` når det ikke er noen sum. */
    sumrad?: { navn: string; summer: { tekst: string; beloep: string }[] } | null;
  } = $props();

  const flere = $derived(poster.length > 1);
  const aapen = $derived(flere ? (valgt ?? poster[0]?.id) : poster[0]?.id);

  export const erAapen = (id: string) => aapen === id;

  /** Åpner posten uten å flytte fokus, som når oppsummeringen over skal få det. */
  export function velg(id: string) {
    valgt = id;
  }

  export async function aapne(id: string, fokus?: string) {
    valgt = id;
    await fokuser(() => {
      const p = poster.find((x) => x.id === id);
      return document.getElementById(fokus ?? (p ? foersteFelt(p) : ''));
    });
  }
  async function kanLukkes(p: P) {
    const feilfelt = kontrollerVedFerdig?.(p);
    if (feilfelt) {
      await fokuser(() => document.getElementById(feilfelt));
      return false;
    }
    return true;
  }
  async function aapneFraRad(id: string) {
    const p = poster.find((rad) => rad.id === aapen);
    if (!p || (await kanLukkes(p))) await aapne(id);
  }
  const ubesvart = (p: P) => leselinje(p).length === 0;
  /** Neste ubesvarte post etter `p`, rundt lista (#2862). */
  function nesteUbesvarte(p: P) {
    const indeks = poster.findIndex((x) => x.id === p.id);
    return [...poster.slice(indeks + 1), ...poster.slice(0, indeks)].find(ubesvart);
  }
  async function lukk(p: P) {
    if (!(await kanLukkes(p))) return;
    const neste = ubesvart(p) ? undefined : nesteUbesvarte(p);
    if (neste) {
      await aapne(neste.id);
      return;
    }
    valgt = '';
    await fokuser(() => document.getElementById(`${prefiks}-endre-${p.id}`));
  }
</script>

<!-- Nummeret og navnet står én gang (#3142): den åpne posten har overskriften fra brevet, og den
  lukkede raden navnet under kolonneoverskriften. -->
{#snippet tittel(p: P, alene: boolean, overskrift?: string)}
  {@const b = beskrivelse?.(p)}
  <h4 id={`${prefiks}-postnavn-${p.id}`}>
    {#if overskrift}{overskrift}{:else}
      {#if !alene || !b}<span class="navn">{navn(p)}</span>{/if}
      {b}
    {/if}
  </h4>
{/snippet}

{#if flere}
  <!-- Overskriftene over de lukkede postene; hver rad sier det samme for skjermleseren. -->
  <div class="kolonner" aria-hidden="true">
    <span>{kolonne}</span>
    <span>{SVARSKJEMA.kravetKolonne}</span>
    <span>{SVARSKJEMA.svaretKolonne}</span>
  </div>
{/if}
<ul class="poster" class:flere>
  {#each poster as p (p.id)}
    <li class="post" id={`${prefiks}-post-${p.id}`} class:aapen-post={flere && aapen === p.id}>
      {#if aapen === p.id}
        <div class="posthode">
          {@render tittel(p, !flere, brevoverskrift?.(p))}
          {#if krever(p)}<p class="dempet">{krever(p)}</p>{/if}
        </div>
        {@render valgene(p)}
        {#if flere}
          <div class="postfot">
            <Knapp variant="primaer" onclick={() => lukk(p)}>{SKJEMA.ferdig}</Knapp>
          </div>
        {/if}
      {:else}
        {@const lest = leselinje(p)}
        <div class="postlinje">
          <div>{@render tittel(p, false)}</div>
          <p class="krav">
            <span class="visually-hidden">{SVARSKJEMA.kravetKolonne}:</span>
            {kravet(p)}
          </p>
          <div class="lest">
            <span class="visually-hidden">{SVARSKJEMA.svaret}:</span>
            {#if lest.length}
              <ul>
                {#each lest as l, i (i)}<li class:vilkaar={l.vilkaar}>{l.tekst}</li>{/each}
              </ul>
            {:else}
              <span class="dempet">{SKJEMA.ikkeBesvart}</span>
            {/if}
          </div>
          <Knapp
            variant="lenke"
            kompakt
            dempet={lest.length > 0}
            id={`${prefiks}-endre-${p.id}`}
            aria-label={lest.length ? SKJEMA.endrePost(navn(p)) : SKJEMA.svarPaaPost(navn(p))}
            onclick={() => aapneFraRad(p.id)}>{lest.length ? SKJEMA.endre : SKJEMA.svarPaa}</Knapp
          >
        </div>
      {/if}
    </li>
  {/each}
</ul>
{#if flere && sumrad !== undefined}
  <!-- Regionen står også uten summer, så den leses opp når summene kommer. -->
  <div aria-live="polite" aria-atomic="true">
    {#if sumrad}
      <div class="postlinje sum">
        <h4>{sumrad.navn}</h4>
        <dl>
          {#each sumrad.summer as s (s.tekst)}
            <div>
              <dt>{s.tekst}:</dt>
              <dd>{s.beloep}</dd>
            </div>
          {/each}
        </dl>
      </div>
    {/if}
  </div>
{/if}

<style>
  .poster {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .poster.flere > .post:not(.aapen-post) {
    border-bottom: var(--rule);
  }
  .post {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  h4 {
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }
  .navn {
    margin-right: var(--spacing-2);
    font-variant-numeric: tabular-nums;
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  /* Overskriften i den åpne posten er 16 px, som i kravskjemaene. */
  .posthode h4 {
    font-size: 16px;
  }
  .posthode {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
  }
  /* De lukkede postene står i kolonner under overskriftene: posten, kravet, svaret slik det står
     i brevet og handlingen (prototypen `fristkrav-te.html#svar`). */
  .kolonner,
  .postlinje {
    display: grid;
    /* Handlingen har fast bredde, så kolonnene står likt i overskriften og hver rad. */
    grid-template-columns: minmax(0, 1.4fr) minmax(0, 0.8fr) minmax(0, 1.2fr) 4rem;
    column-gap: var(--spacing-4);
    align-items: baseline;
  }
  .kolonner {
    padding-bottom: var(--spacing-2);
    border-bottom: var(--rule-strong);
    color: var(--ink-3);
    font-size: 12px;
  }
  /* Overskriften har ingen celle over handlingen. */
  .kolonner span:last-child {
    grid-column: 3 / -1;
  }
  .postlinje :global(button) {
    justify-self: end;
  }
  .postlinje {
    row-gap: var(--spacing-2);
    padding: var(--spacing-3) 0;
  }
  .krav {
    color: var(--ink-2);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  .lest {
    font-size: 14px;
    color: var(--ink-2);
  }
  .lest ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .sum {
    border-bottom: var(--rule);
  }
  .sum dl {
    grid-column: 3 / -1;
    display: grid;
    gap: var(--spacing-1);
    font-size: 14px;
  }
  .sum dl > div {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--spacing-2);
  }
  .sum dt {
    color: var(--ink-2);
  }
  .sum dd {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  /* Vilkåret har samme skrift som i panelet (`Standpunktlinje`). */
  .vilkaar {
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 500;
  }
  li + .vilkaar {
    margin-top: var(--spacing-1);
  }
  /* Smalt står posten og kravet over svaret, og overskriftene faller bort. */
  @media (max-width: 640px) {
    .kolonner {
      display: none;
    }
    .poster.flere {
      border-top: var(--rule-strong);
    }
    .postlinje {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .postlinje > div:first-child,
    .postlinje > h4,
    .sum dl,
    .krav,
    .lest {
      grid-column: 1;
    }
    .postlinje :global(button) {
      grid-column: 2;
      grid-row: 1;
    }
  }
</style>
