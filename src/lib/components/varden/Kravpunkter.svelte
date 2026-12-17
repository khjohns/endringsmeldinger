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
  import Hjemmel from './Hjemmel.svelte';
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
      /** Bestemmelsen i NS 8407, dempet ved tittelen og ikke i den (#3021). */
      hjemmel?: readonly string[];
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
          {#if p.hjemmel}<span class="hjemmel"><Hjemmel numre={p.hjemmel} /></span>{/if}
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
  .hode {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-1);
    padding: 0 0 var(--spacing-4);
    border-bottom: var(--rule);
  }
  h2 {
    font-size: 20px;
    font-weight: 700;
  }
  h2:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  .punkter {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: var(--spacing-2) 0;
    list-style: none;
  }
  .innhold {
    display: grid;
    grid-template-columns: minmax(0, 1fr) fit-content(60%);
    align-items: baseline;
    gap: 2px var(--spacing-2);
    min-width: 0;
  }
  .innhold a,
  .tittel {
    color: var(--ink);
    font-size: 14px;
    font-weight: 500;
    text-decoration: none;
  }
  .innhold > a {
    font-weight: 600;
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
  .hjemmel {
    display: flex;
    grid-column: -2;
    padding-block: var(--spacing-1);
  }
  /* Vilkåret står på sin egen linje over standpunktet (system.md, «Leselinja for et svar med lag»). */
  .status {
    display: flex;
    flex-direction: column;
    grid-column: -2;
    text-align: right;
    color: var(--ink-3);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  /* Standpunktene i et svar er setninger og står under tittelen, ikke i kolonnen for verdiene. */
  .setninger .status {
    grid-column: 1 / -1;
    text-align: left;
  }
  .merknad p {
    padding: 0 0 var(--spacing-4);
  }
  .poster {
    display: flex;
    flex-direction: column;
    grid-column: 1/-1;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 14px;
    color: var(--ink-2);
  }
  .poster a {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) fit-content(52%);
    gap: var(--spacing-2);
    color: inherit;
    font-size: inherit;
    font-weight: 400;
    align-items: baseline;
    min-height: 32px;
  }
  /* Punktet du står i: flaten for valgt og blekk i kanten, som i prototype v4 (U-15). */
  .punkter > li {
    padding: var(--spacing-1) var(--spacing-3);
    border-left: 3px solid transparent;
  }
  .punkter > li.aktiv {
    background: var(--surface-selected);
  }
  .punkter > li:is(.aktiv, .venter) {
    border-left-color: var(--brand);
  }
  .punkter > li.aktiv > .innhold > a {
    font-weight: 600;
  }
  .poster a.uten-betegnelse {
    grid-template-columns: minmax(0, 1fr) fit-content(52%);
  }
  .poster .beskrivelse {
    overflow: hidden;
  }
  .poster .trukket .beskrivelse {
    text-decoration: line-through;
  }
  .betegnelse,
  .verdi {
    font-variant-numeric: tabular-nums;
  }
  .betegnelse {
    font-weight: 600;
    color: var(--brand);
  }
  .verdi {
    text-align: right;
    font-weight: 500;
  }
  .bunn {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
    padding: var(--spacing-4) 0 0;
    border-top: var(--rule);
  }
  @media (max-width: 520px) {
    .innhold {
      grid-template-columns: minmax(0, 1fr);
    }
    /* Henvisningen står på linja med tittelen, som overskriften i skjemaet. */
    .innhold.setninger {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .status {
      text-align: left;
    }
    .poster a {
      grid-template-columns: auto minmax(0, 1fr);
      row-gap: 0;
    }
    .verdi {
      grid-column: 2;
      text-align: left;
    }
    .poster a.uten-betegnelse {
      grid-template-columns: minmax(0, 1fr);
    }
    .uten-betegnelse .verdi {
      grid-column: 1;
    }
  }
</style>
