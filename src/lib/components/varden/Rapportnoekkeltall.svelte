<!--
  Nøkkeltallene for prosjektet i én sammenhengende flate uten kort (U-2 og U-15 i BF-53): de tre
  tallene for vederlag uten sumstrek, og under dem fristforlengelsen i mindre skrift. Tallene er
  kjernens. Et tall som bare har ukjente beløp, står med ordet og ikke som 0 (MM-U45 punkt 2).
-->
<script lang="ts">
  import { kroner } from '#lib/kjernesak/endringsordre.ts';
  import type { Rapportsummer } from '#kjerne/utledning/rapport.ts';
  import { KAN_IKKE_REGNES } from '#lib/kontroll/rapport.ts';
  import { antalleneIFristen, antalleneIKrevd, type Linje } from './rapporten';
  import { RAPPORTEN as T } from './tekster';

  let { summer: s }: { summer: Rapportsummer } = $props();

  interface Tallet {
    navn: string;
    verdi: string;
    linjer: Linje[];
  }
  const linjer = (...tekster: (string | false)[]): Linje[] =>
    tekster.flatMap((tekst) => (tekst ? [{ tekst }] : []));

  const vederlaget = $derived.by((): Tallet[] => {
    const { krevd, i_endringsordrer: eo, uenighet } = s;
    return [
      {
        navn: T.vederlagUtenforEo,
        verdi: !krevd.krav && krevd.uten_beloep ? T.beloepMangler : kroner(krevd.sum),
        linjer: linjer(antalleneIKrevd(s, T.kravMedBeloep) || T.krav(0)),
      },
      {
        navn: T.vederlagIEo,
        verdi: !eo.poster && eo.uten_beloep ? T.beloepMangler : kroner(eo.sum),
        linjer: [
          ...linjer(
            eo.poster || !eo.uten_beloep ? T.posterIEo(eo.poster, eo.endringsordrer) : false,
            eo.uten_beloep > 0 &&
              [
                T.posterUtenBeloep(eo.uten_beloep),
                eo.overslag.poster &&
                  T.overslag(eo.overslag.sum, eo.overslag.poster, eo.uten_beloep),
              ]
                .filter(Boolean)
                .join(' · ')
          ),
          ...(eo.fradrag_uten_beloep
            ? [{ tekst: T.fradragIkkeTrukket(eo.fradrag_uten_beloep), art: 'viktig' as const }]
            : []),
        ],
      },
      {
        navn: T.uenighet,
        verdi:
          !uenighet.regnet && uenighet.kan_ikke_regnes ? KAN_IKKE_REGNES : kroner(uenighet.sum),
        linjer: linjer(
          [
            T.differansenI(uenighet.regnet),
            uenighet.kan_ikke_regnes && T.differansenMangler(uenighet.kan_ikke_regnes),
          ]
            .filter(Boolean)
            .join(' · ')
        ),
      },
    ];
  });
  const fristen = $derived<Tallet[]>([
    { navn: T.fristUtenforEo, verdi: T.krav(s.frist.krav), linjer: linjer(antalleneIFristen(s)) },
    { navn: T.fristIEo, verdi: T.endringsordrer(s.frist.endringsordrer), linjer: [] },
  ]);
</script>

{#snippet raden(tallene: Tallet[], klasse: string)}
  <dl class={klasse}>
    {#each tallene as t (t.navn)}
      <div>
        <dt>{t.navn}</dt>
        <dd class="verdi">{t.verdi}</dd>
        {#each t.linjer as l (l.tekst)}<dd class="under {l.art ?? ''}">{l.tekst}</dd>{/each}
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
    padding: 16px 20px;
  }
  dl > div + div {
    border-left: var(--rule-subtle);
  }
  dl > div:first-child {
    padding-left: 0;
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
  }
</style>
