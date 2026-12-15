<!--
  Panelet «Punktene i brevet» til høyre i TEs krav om vederlagsjustering (U-5, U-15 og U-16 i
  BF-14) og fristforlengelse (#2696), og i byggherrens svar (#2709): ett punkt per avsnitt i
  skjemaet med status, og kravpostene under punktet. Det skjemaet legger under punktene, som
  summene i vederlaget (`Kravsummer`), kommer i `etterPunktene`. Et punkt lenker til avsnittet,
  og en post lenker til posten, som skjemaet åpner med `onpost` (#2944). «Se brevet før
  sending» står nederst.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { KRAVSKJEMA } from './tekster';
  import Standpunktlinje from './Standpunktlinje.svelte';
  import type { Skjemalinje } from './svarskjema';

  let {
    punkter,
    tittel = KRAVSKJEMA.punktene,
    hjelp,
    onpunkt,
    onpost,
    merknad,
    handling,
    etterPunktene,
    aktiv = null,
    venter = null,
    levende = false,
  }: {
    punkter: {
      id: string;
      tittel: string;
      /** Én linje, eller en linje per frist. */
      status: string | readonly string[];
      /** Standpunktene i svaret, med laget, i stedet for statusen. */
      linjer?: readonly Skjemalinje[];
      /** `false` når skjemaet ikke har noe avsnitt for punktet. Da står tittelen uten lenke. */
      lenke?: boolean;
      poster?: {
        noekkel: string;
        /** Id-en til kravposten i skjemaet. */
        anker: string;
        /** Tom når posten ikke har en, som en frist uten nummer. Da står beskrivelsen i kanten. */
        betegnelse: string;
        beskrivelse: string;
        verdi: string;
        trukket: boolean;
      }[];
    }[];
    /** Varslene i ett brev har sin egen tittel (U-9 i BF-37). */
    tittel?: string;
    /** Linja under tittelen. */
    hjelp?: string;
    onpunkt?: (id: string) => void;
    /** Skjemaet åpner posten og flytter fokus dit, og hindrer hoppet til ankeret. */
    onpost?: (noekkel: string, e: MouseEvent) => void;
    /** En dempet linje under punktene, i den levende regionen når panelet er `levende`. */
    merknad?: string;
    handling?: Snippet;
    /** Under punktene og merknaden, over handlingen. */
    etterPunktene?: Snippet;
    /** Punktet for avsnittet som er i syne. */
    aktiv?: string | null;
    /** Det første punktet som trenger et svar. */
    venter?: string | null;
    /** Punktene leses opp når de endres, som dagene i fristkravet. */
    levende?: boolean;
  } = $props();
  const uid = $props.id();
</script>

<section class="kort" aria-labelledby={`${uid}-tittel`}>
  <div class="hode">
    <h2 id={`${uid}-tittel`} tabindex="-1">{tittel}</h2>
    {#if hjelp}<p class="dempet">{hjelp}</p>{/if}
  </div>
  <ol class="punkter" aria-live={levende ? 'polite' : undefined}>
    {#each punkter as p (p.id)}
      <li
        class:aktiv={aktiv === p.id}
        class:venter={venter === p.id}
        aria-current={venter === p.id ? 'step' : undefined}
      >
        <div class="innhold" class:setninger={!!p.linjer}>
          {#if p.lenke === false}
            <span class="tittel">{p.tittel}</span>
          {:else}
            <a
              href={`#${p.id}`}
              onclick={() => onpunkt?.(p.id)}
              aria-current={aktiv === p.id ? 'location' : undefined}>{p.tittel}</a
            >
          {/if}
          {#if p.linjer}
            {#each p.linjer as l, i (i)}
              <span class="status"><Standpunktlinje linje={l} forrige={p.linjer[i - 1]} /></span>
            {/each}
          {:else}
            {#each typeof p.status === 'string' ? [p.status] : p.status as linje, i (i)}
              <span class="status">{linje}</span>
            {/each}
          {/if}
          {#if p.poster?.length}
            <ul class="poster">
              {#each p.poster as q (q.noekkel)}
                <li class:trukket={q.trukket}>
                  <a
                    href={`#${q.anker}`}
                    class:uten-betegnelse={!q.betegnelse}
                    onclick={(e) => onpost?.(q.noekkel, e)}
                  >
                    {#if q.betegnelse}<span class="betegnelse">{q.betegnelse}</span>{/if}
                    <span class="beskrivelse"
                      ><span class="visually-hidden">&nbsp;</span>{q.beskrivelse}</span
                    >
                    <span class="verdi"><span class="visually-hidden">,&nbsp;</span>{q.verdi}</span>
                  </a>
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      </li>
    {/each}
  </ol>
  <!-- Regionen står også uten merknad, så den leses opp når merknaden kommer. -->
  <div class="merknad" aria-live={levende ? 'polite' : undefined}>
    {#if merknad}<p class="dempet">{merknad}</p>{/if}
  </div>
  {@render etterPunktene?.()}
  {#if handling}
    <div class="bunn">
      {@render handling()}
    </div>
  {/if}
</section>

<style>
  .kort {
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
  }
  .hode,
  .punkter,
  .bunn {
    padding: var(--spacing-4) var(--spacing-5);
  }
  .hode {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
  }
  h2 {
    font-size: 16px;
    font-weight: 600;
  }
  h2:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .dempet {
    color: var(--ink-3);
    font-size: 12px;
  }
  .punkter {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
    margin: 0;
    padding-top: 0;
    list-style: none;
  }
  .innhold {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .innhold a,
  .tittel {
    color: var(--ink);
    font-size: 14px;
    font-weight: 500;
    text-decoration: none;
  }
  /* Tittelen er lenken, som en blokk over hele bredden, og fokus vises som i resten av Varden. */
  .innhold a,
  .tittel {
    display: block;
    min-height: 24px;
    padding-block: var(--spacing-1);
  }
  .innhold a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .innhold a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  /* Vilkåret står på sin egen linje over standpunktet (system.md, «Leselinja for et svar med lag»). */
  .status {
    display: flex;
    flex-direction: column;
    color: var(--ink-3);
    font-size: 12px;
  }
  .merknad p {
    padding: 0 var(--spacing-5) var(--spacing-4);
  }
  .poster {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: var(--spacing-2) 0 0;
    padding: 0;
    list-style: none;
    font-size: 12px;
    color: var(--ink-2);
  }
  .poster a {
    display: grid;
    grid-template-columns: 24px minmax(0, 1fr) auto;
    gap: var(--spacing-2);
    color: inherit;
    font-size: inherit;
    font-weight: 400;
    align-items: center;
    min-height: 40px;
  }
  /* Punktet du står i: flaten for valgt og blekk i kanten, som i prototype v4 (U-15). */
  .punkter > li {
    padding: var(--spacing-1) var(--spacing-2);
    border-left: 3px solid transparent;
    border-radius: 0 var(--r-felt) var(--r-felt) 0;
  }
  .punkter > li.aktiv {
    background: var(--surface-selected);
    border-left-color: var(--ink);
  }
  .punkter > li.venter {
    border-left-color: var(--ink);
  }
  .punkter > li.aktiv > .innhold > a {
    font-weight: 600;
  }
  .poster a.uten-betegnelse {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .poster .beskrivelse {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .poster .trukket .beskrivelse {
    text-decoration: line-through;
  }
  .betegnelse,
  .verdi {
    font-variant-numeric: tabular-nums;
  }
  .bunn {
    border-top: var(--rule);
  }
  .bunn {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }

  :global(.formdrakt) :is(.hode, .punkter, .bunn) {
    padding-inline: 0;
  }
  :global(.formdrakt) .hode {
    padding-top: 0;
    border-bottom: var(--rule);
  }
  :global(.formdrakt) h2 {
    font-size: 20px;
    font-weight: 700;
  }
  :global(.formdrakt) .dempet {
    font-size: 14px;
  }
  :global(.formdrakt) .punkter {
    gap: 0;
    padding-top: var(--spacing-2);
    padding-bottom: var(--spacing-2);
  }
  :global(.formdrakt) .punkter > li {
    border-radius: 0;
    padding-inline: var(--spacing-3);
    border-left-color: transparent;
  }
  :global(.formdrakt) .punkter > li:is(.aktiv, .venter) {
    border-left-color: var(--brand);
  }
  :global(.formdrakt) .innhold {
    display: grid;
    grid-template-columns: minmax(0, 1fr) fit-content(60%);
    align-items: baseline;
    column-gap: var(--spacing-2);
  }
  :global(.formdrakt) .innhold > a {
    font-weight: 600;
  }
  :global(.formdrakt) .status {
    grid-column: -2;
    text-align: right;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  /* Standpunktene i et svar er setninger og står under tittelen, ikke i kolonnen for verdiene. */
  :global(.formdrakt) .setninger .status {
    grid-column: 1 / -1;
    text-align: left;
  }
  :global(.formdrakt) .merknad p {
    padding-inline: 0;
  }
  :global(.formdrakt) .poster {
    grid-column: 1/-1;
    margin-top: 0;
    font-size: 14px;
  }
  :global(.formdrakt) .poster a {
    grid-template-columns: auto minmax(0, 1fr) fit-content(52%);
    align-items: baseline;
    min-height: 32px;
  }
  :global(.formdrakt) .poster a.uten-betegnelse {
    grid-template-columns: minmax(0, 1fr) fit-content(52%);
  }
  :global(.formdrakt) .poster .beskrivelse {
    white-space: normal;
  }
  :global(.formdrakt) .betegnelse {
    font-weight: 600;
    color: var(--brand);
  }
  :global(.formdrakt) .verdi {
    text-align: right;
    font-weight: 500;
  }
  :global(.formdrakt) .bunn {
    padding-bottom: 0;
  }
  @media (max-width: 520px) {
    :global(.formdrakt) .innhold {
      grid-template-columns: minmax(0, 1fr);
    }
    :global(.formdrakt) .status {
      text-align: left;
    }
    :global(.formdrakt) .poster a {
      grid-template-columns: auto minmax(0, 1fr);
      row-gap: 0;
    }
    :global(.formdrakt) .verdi {
      grid-column: 2;
      text-align: left;
    }
    :global(.formdrakt) .poster a.uten-betegnelse {
      grid-template-columns: minmax(0, 1fr);
    }
    :global(.formdrakt) .uten-betegnelse .verdi {
      grid-column: 1;
    }
  }
</style>
