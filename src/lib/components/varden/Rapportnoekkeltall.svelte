<!--
  Nøkkeltallene for prosjektet i én sammenhengende flate uten kort (U-2 og U-15 i BF-53): de tre
  tallene for vederlag uten sumstrek, og under dem fristforlengelsen i mindre skrift. Tallene er
  kjernens. Et tall som bare har ukjente beløp, står med ordet og ikke som 0 (MM-U45 punkt 2).
-->
<script lang="ts">
  import { kroner } from '#lib/kjernesak/endringsordre.ts';
  import type { Rapportsummer } from '#kjerne/utledning/rapport.ts';
  import { KAN_IKKE_REGNES } from '#lib/kontroll/rapport.ts';
  import { antalleneIFristen, antalleneIKrevd, linjer, type Linje } from './rapporten';
  import Knapp from './Knapp.svelte';
  import type { Utvalg } from './rapportvalg';
  import { medSkille, RAPPORTEN as T } from './tekster';

  let {
    summer: s,
    utvalg,
    antallet,
    onvelg,
  }: {
    summer: Rapportsummer;
    /** Nøkkeltallet leseren undersøker sakene bak (U-5). */
    utvalg: Utvalg | null;
    /** Antallet saker bak hvert nøkkeltall. */
    antallet: Record<Utvalg, number>;
    onvelg: (utvalg: Utvalg) => void;
  } = $props();

  interface Tallet {
    utvalg: Utvalg;
    navn: string;
    verdi: string;
    linjer: Linje[];
  }

  const vederlaget = $derived.by((): Tallet[] => {
    const { krevd, i_endringsordrer: eo, uenighet } = s;
    const bareUkjent = !eo.poster && eo.uten_beloep + eo.fradrag_uten_beloep > 0;
    return [
      {
        utvalg: 'krevd',
        navn: T.vederlagUtenforEo,
        verdi:
          !krevd.krav && krevd.uten_beloep + krevd.varslet > 0
            ? T.beloepMangler
            : kroner(krevd.sum),
        linjer: linjer(antalleneIKrevd(s, T.kravMedBeloep) || T.krav(0)),
      },
      {
        utvalg: 'i-eo',
        navn: T.vederlagIEo,
        verdi: bareUkjent ? T.beloepMangler : kroner(eo.sum),
        linjer: [
          ...linjer(
            !bareUkjent && T.posterIEo(eo.poster, eo.endringsordrer),
            eo.uten_beloep > 0 &&
              medSkille(
                T.posterUtenBeloep(eo.uten_beloep),
                eo.overslag.poster &&
                  T.overslag(eo.overslag.sum, eo.overslag.poster, eo.uten_beloep)
              )
          ),
          ...(eo.fradrag_uten_beloep
            ? [{ tekst: T.fradragIkkeTrukket(eo.fradrag_uten_beloep), art: 'viktig' as const }]
            : []),
        ],
      },
      {
        utvalg: 'uenighet',
        navn: T.uenighet,
        verdi:
          !uenighet.regnet && uenighet.kan_ikke_regnes ? KAN_IKKE_REGNES : kroner(uenighet.sum),
        linjer: linjer(
          medSkille(
            T.differansenI(uenighet.regnet),
            uenighet.kan_ikke_regnes && T.differansenMangler(uenighet.kan_ikke_regnes)
          )
        ),
      },
    ];
  });
  const fristen = $derived<Tallet[]>([
    {
      utvalg: 'frist',
      navn: T.fristUtenforEo,
      verdi: T.krav(s.frist.krav),
      linjer: linjer(antalleneIFristen(s)),
    },
    {
      utvalg: 'frist-i-eo',
      navn: T.fristIEo,
      verdi: T.endringsordrer(s.frist.endringsordrer),
      linjer: [],
    },
  ]);
</script>

{#snippet raden(tallene: Tallet[], klasse: string)}
  <dl class={klasse}>
    {#each tallene as t (t.navn)}
      <div class:valgt={t.utvalg === utvalg}>
        <dt>{t.navn}</dt>
        <dd class="verdi">{t.verdi}</dd>
        {#each t.linjer as l (l.tekst)}<dd class="under {l.art ?? ''}">{l.tekst}</dd>{/each}
        {#if antallet[t.utvalg]}
          <dd class="vis">
            <Knapp
              id="vis-{t.utvalg}"
              variant="lenke"
              kompakt
              aria-pressed={t.utvalg === utvalg}
              onclick={() => onvelg(t.utvalg)}>{T.visSakene[t.utvalg]}</Knapp
            >
          </dd>
        {/if}
      </div>
    {/each}
  </dl>
{/snippet}

<section aria-labelledby="rapport-summene">
  <h2 id="rapport-summene" class="visually-hidden">{T.summene}</h2>
  {@render raden(vederlaget, 'vederlag')}
  {@render raden(fristen, 'frist')}
</section>

<style>
  section {
    border-top: var(--rule);
    border-bottom: var(--rule);
  }
  dl {
    display: grid;
    margin: 0;
  }
  dd {
    margin: 0;
  }
  .vederlag {
    grid-template-columns: repeat(3, 1fr);
  }
  .frist {
    grid-template-columns: repeat(2, 1fr);
    border-top: var(--rule);
  }
  dl > div {
    display: flex;
    flex-direction: column;
    padding: 16px 20px;
  }
  /* Samme flate og strek som feltet som er med i tallet, i tabellen. */
  dl > div.valgt {
    background: var(--surface-selected);
    box-shadow: inset 0 -2px 0 var(--ink);
  }
  dl > div + div {
    border-left: var(--rule-subtle);
  }
  dl > div:first-child {
    padding-left: 0;
  }
  dl > div.valgt:first-child {
    margin-left: -20px;
    padding-left: 20px;
  }
  /* Knappene i en rad står på samme linje. */
  .vis {
    margin-top: auto;
    padding-top: var(--spacing-2);
  }
  dt {
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 600;
  }
  .verdi {
    margin: 4px 0 2px;
    font-size: 27px;
    font-weight: 600;
    letter-spacing: var(--sperring-24);
    line-height: 1.2;
    white-space: nowrap;
  }
  .frist .verdi {
    font-size: 20px;
    letter-spacing: var(--sperring-20);
  }
  .under {
    color: var(--ink-3);
    font-size: 12px;
    text-wrap: pretty;
  }
  .viktig {
    color: var(--ink);
    font-weight: 500;
  }
  @media (max-width: 799px) {
    .vederlag {
      grid-template-columns: 1fr;
    }
    .vederlag > div {
      padding-inline: 0;
    }
    .vederlag > div + div {
      border-top: var(--rule-subtle);
      border-left: 0;
    }
    .verdi {
      font-size: 24px;
    }
    .frist > div {
      padding: 12px 12px 14px;
    }
    .vederlag > div.valgt,
    .frist > div.valgt:first-child {
      margin-left: calc(-1 * var(--rapportkant));
      padding-left: var(--rapportkant);
    }
    .vederlag > div.valgt,
    .frist > div.valgt:last-child {
      margin-right: calc(-1 * var(--rapportkant));
      padding-right: var(--rapportkant);
    }
  }
</style>
