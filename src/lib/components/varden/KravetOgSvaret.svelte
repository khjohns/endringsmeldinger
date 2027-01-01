<!--
  Kortet «Kravet og svaret» på siden for vederlaget (BF-44, U-2–U-4, U-13 og U-14): målestokken
  med kravet åpent og det byggherren godkjenner i svaret fylt, vilkåret og det svaret bygger på
  ved beløpet, tabellen per post slik brevet har den, og forbeholdet én gang. Regningsarbeid står
  som liste. Tallene og standpunktene er de byggherren sendte i brevet (MM-U50).
-->
<script lang="ts">
  import { bortfalletISporet } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Brevet, Sideprops } from './lesing';
  import { fordelSvarene, svareneFoer } from './innsigelser';
  import Svarutfelling from './Svarutfelling.svelte';
  import { kroner } from '#kjerne/frosset/tekst.ts';
  import { forholdetIKortet } from './svarvilkaar';
  import Forbeholdet from './Forbeholdet.svelte';
  import Tidligeresvar from './Tidligeresvar.svelte';
  import Dokumentsier from './Dokumentsier.svelte';
  import { endringsordrenFor, type EndringsordrenISaken } from './endringsordresvaret';
  import Endringsordrenavn from './Endringsordrenavn.svelte';
  import Kravkort from './Kravkort.svelte';
  import Maalrad, { maalestokken } from './Maalrad.svelte';
  import Standpunktliste from './Standpunktliste.svelte';
  import { ENDRINGSORDREN, VEDERLAGET } from './tekster';
  import { kolonnenITidligereSvar, tidligereSvarI } from './tekster/standpunktliste';
  import { postIRaden, varsleneFoerArbeidet, type KravetOgSvaret } from './vederlagsoversikt';
  import type { Utledning } from '#kjerne/utledning/typer.ts';

  let {
    k,
    u,
    alle,
    endringsordren = null,
    onforholdet,
    sporvisning = null,
  }: {
    k: KravetOgSvaret;
    u: Utledning;
    /** Brevene i saken (`brevene(u)`). */
    alle: Brevet[];
    endringsordren?: EndringsordrenISaken | null;
    /** Brukeren går til siden for forholdet fra forbeholdet (U-3). */
    onforholdet?: () => void;
    /** Senkningen og enighetene om eldre svar (S-1 og S-2 i #2014). */
    sporvisning?: Sideprops['sporvisning'];
  } = $props();
  const uid = $props.id();
  const forhold = $derived(forholdetIKortet(u, 'vederlag', alle));
  const tidligere = $derived(svareneFoer(u, 'vederlag', k.svarbrev?.id ?? null));
  /** Endringsordren er byggherrens siste svar på kravet, etter svaret i brevet (EO-U49 punkt 69). */
  const erErstattet = $derived(
    k.svarbrev !== null && endringsordrenFor(u, 'vederlag') === 'svaret'
  );
  /** Linjene under tabellen som gjengir svaret i brevet. */
  const harMerknader = $derived(
    k.merknader.length > 0 ||
      k.poster.some((p) => p.besvart?.svar.tapt || p.forklaring || p.staarIgjen || p.unntak.length)
  );
  const faltBort = $derived(bortfalletISporet(u, 'vederlag') !== null);

  const regning = $derived(k.poster.filter((p) => p.oppgjoersform === 'regningsarbeid'));
  const fast = $derived(k.poster.filter((p) => p.oppgjoersform !== 'regningsarbeid'));
  // Tabellen slik brevet har den (U-14, LV-U97), og uten tabell i brevet postene i kravet (U-4).
  // Regningsarbeid står som liste, også når brevet har tabellen (U-13).
  const tabellen = $derived.by(() => {
    if (k.tabell && fast.length) {
      const [kolonner, ...rader] = k.tabell;
      return {
        kolonner:
          erErstattet && k.svarbrev
            ? kolonner!.map((c) => kolonnenITidligereSvar(c, k.svarbrev!))
            : kolonner!,
        rader: rader.map((celler, r) => ({
          celler,
          post: postIRaden(k, r),
          sum: r >= k.postradene.length,
        })),
      };
    }
    if (!fast.length) return null;
    return {
      kolonner: [VEDERLAGET.post, VEDERLAGET.krevd],
      rader: fast.map((p) => ({
        celler: [p.navn, p.krevd === null ? '' : kroner(p.krevd)],
        post: p,
        sum: false,
      })),
    };
  });
  const { trinn, andel, steg, ende } = $derived(
    maalestokken(Math.max(k.krevd ?? 0, k.godkjent ?? 0), true)
  );
  const postfordeling = (felt: 'krevd' | 'godkjent') =>
    fast
      .flatMap((p) => (p[felt] === null ? [] : [VEDERLAGET.postbeloep(p.navn, kroner(p[felt]))]))
      .join(' + ');
  const formen = (kravpost: string) =>
    k.liste.standpunkter.find(
      (s) => s.standpunkt.art === 'oppgjoersform' && s.standpunkt.gjelder === kravpost
    )?.standpunkt;
</script>

<Kravkort
  tittel={VEDERLAGET.kortet}
  kilde={`${VEDERLAGET.kilde(k.kravbrev, erErstattet ? null : k.svarbrev)} · ${VEDERLAGET.eksMva}`}
>
  <div class="maalestokk" style:--steg={steg}>
    {#if erErstattet}
      <p class="erstattet">
        <Endringsordrenavn eo={endringsordren} />
        {ENDRINGSORDREN.erSvaret('vederlag')}
      </p>
    {/if}
    {#if k.krevd !== null}
      <Maalrad
        navn={faltBort ? VEDERLAGET.krevde : VEDERLAGET.krever}
        verdi={kroner(k.krevd)}
        poster={postfordeling('krevd')}
        andel={andel(k.krevd)}
        aapen={k.kravbrev.avsender === 'TE'}
        trinn={k.godkjent === null ? trinn : []}
        {ende}
      />
    {/if}
    {#if k.svarbrev}
      {#if erErstattet}<h3 class="tidligere-svar">{tidligereSvarI(k.svarbrev)}</h3>{/if}
      <!-- Forbeholdet nederst sier det samme om svaret i brevet. -->
      {#if erErstattet && k.forbehold}{:else if k.forbehold && forhold.vilkaar.length}
        <p>{VEDERLAGET.senereVilkaar(forhold.vilkaar)}</p>
      {:else if k.liste.grunner.length}
        <p>
          {erErstattet ? VEDERLAGET.tidligereBetinget(k.svarbrev) : VEDERLAGET.betinget}
        </p>
        {#if u.avklartVedEndringsordren && !k.forbehold}
          <p>{VEDERLAGET.endringsordrenErSvaret}</p>
        {/if}
      {/if}
      <Standpunktliste
        liste={k.liste}
        nivaa="h3"
        poster={k.poster}
        leder
        {tidligere}
        {...erErstattet ? { overskrift: null } : {}}
      />
      {#if k.godkjent !== null}
        <Maalrad
          navn={VEDERLAGET.godkjent(k.vilkaar, erErstattet)}
          vilkaaret={erErstattet ? VEDERLAGET.gjaldtBareHvis(k.vilkaar) : null}
          verdi={kroner(k.godkjent)}
          poster={postfordeling('godkjent')}
          andel={andel(k.godkjent)}
          aapen={k.svarbrev.avsender === 'TE'}
          {trinn}
          {ende}
        />
      {/if}
    {:else if !faltBort}
      <p class="ikke-svart">
        <Dokumentsier {u} spor="vederlag" ikkeBesvart={VEDERLAGET.ikkeSvart} {endringsordren} />
      </p>
    {/if}
    {#if !k.svarbrev && tidligere.length}
      <div>
        {#each fordelSvarene([], tidligere).resten as svar (svar[0]!.standpunkt.id)}
          <Svarutfelling {svar} />
        {/each}
      </div>
    {/if}
  </div>

  {#if tabellen}
    <!-- Tabellen kan rulles på smal skjerm, så rammen kan få fokus med tastaturet (WCAG 2.1.1). -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      class="tabell"
      role="region"
      aria-labelledby={`${uid}-perpost`}
      tabindex="0"
      style:--kolonner={tabellen.kolonner.length - 1}
    >
      <!-- Rollene står i markeringen, så tabellen beholder dem når radene blir rutenett på smal
             skjerm (WCAG 1.3.1). -->
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <table role="table">
        <caption id={`${uid}-perpost`}>{VEDERLAGET.perPost}</caption>
        <!-- svelte-ignore a11y_no_redundant_roles -->
        <thead role="rowgroup">
          <!-- svelte-ignore a11y_no_redundant_roles -->
          <tr role="row"
            >{#each tabellen.kolonner as c, m (m)}<th
                scope="col"
                role="columnheader"
                class:krevdkol={m === 1}>{c}</th
              >{/each}</tr
          >
        </thead>
        <!-- svelte-ignore a11y_no_redundant_roles -->
        <tbody role="rowgroup">
          {#each tabellen.rader as { celler, post, sum }, r (r)}
            <!-- svelte-ignore a11y_no_redundant_roles -->
            <tr role="row" class:sum>
              <th scope="row" role="rowheader"
                >{celler[0]}{#if post}<span class="hj"
                    >{VEDERLAGET.oppgjoersform(post.oppgjoersform, post.kravpost)}</span
                  >{#if post.innsigelser.length}<span class="hj"
                      >{VEDERLAGET.postvilkaar(post.innsigelser)}</span
                    >{/if}{/if}</th
              >
              {#each celler.slice(1) as c, m (m)}
                <td role="cell" class:krevdkol={m === 0}>{c}</td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}

  {#each regning as p (p.navn)}
    {@const s = formen(p.kravpost.id)}
    <dl class="fakta">
      <div>
        <dt>{VEDERLAGET.post}</dt>
        <dd>{p.navn}</dd>
      </div>
      <div>
        <dt>{VEDERLAGET.regning.oppgjoersform}</dt>
        <dd>
          <b>{VEDERLAGET.regning.regningsarbeid}</b>
          {#if s?.art === 'oppgjoersform' && k.svarbrev}{VEDERLAGET.regning.svaret(
              s.aksepterer,
              k.svarbrev,
              erErstattet
            )}{/if}
        </dd>
      </div>
      {#each varsleneFoerArbeidet(p, alle) as v (v.id)}
        <div>
          <dt>{VEDERLAGET.regning.varsel}</dt>
          <dd>{VEDERLAGET.regning.varselet(v.brev, v.dato)}</dd>
        </div>
      {/each}
      {#if p.kravpost.kostnadsoverslag !== undefined}
        <div>
          <dt>{VEDERLAGET.regning.overslag}</dt>
          <dd>{VEDERLAGET.regning.overslaget(p.kravpost.kostnadsoverslag, k.kravbrev)}</dd>
        </div>
      {/if}
    </dl>
  {/each}

  {#if erErstattet && k.svarbrev && harMerknader}
    <h3 class="tidligere-svar ved-merknadene">{tidligereSvarI(k.svarbrev)}</h3>
  {/if}
  {#each k.merknader as { standpunkt, post } (standpunkt.id)}
    <p class="uten-lag">{VEDERLAGET.utenLag(standpunkt, k.poster.length > 1 ? post : null)}</p>
  {/each}

  {#each k.poster as p (p.post)}
    {#if VEDERLAGET.stilling[p.tilstand]}<p class="forklaring">
        {p.post} · {VEDERLAGET.stilling[p.tilstand]}
      </p>{/if}
    {#if p.besvart?.svar.tapt && k.svarbrev}<p class="forklaring">
        {p.post} · {VEDERLAGET.tapt}
      </p>{/if}
    {#if p.forklaring}<p class="forklaring">{p.forklaring}</p>{/if}
    {#if p.staarIgjen}<p class="forklaring">
        * <span>{VEDERLAGET.staarIgjen(p.post, p.staarIgjen)}</span>
      </p>{/if}
    {#each p.unntak as tekst, i (i)}
      <p class="forklaring">{p.post} <span>{tekst}</span></p>
    {/each}
  {/each}
  {#each k.trukket as p (p.id)}
    <p class="forklaring">{p.betegnelse} {p.beskrivelse} · {VEDERLAGET.stilling.trukket}</p>
  {/each}
  <Tidligeresvar {u} spor="vederlag" {sporvisning} svarbrev={k.svarbrev} />

  {#if k.forbehold && k.svarbrev}
    <Forbeholdet
      svarbrev={k.svarbrev}
      forholdssvar={forhold.brev}
      avklartVedEndringsordren={u.avklartVedEndringsordren}
      tidligere={erErstattet}
      {onforholdet}
    />
  {/if}
</Kravkort>

<style>
  /* Kravet er åpent og det godkjente fylt, som ringene i tråden (U-2). */
  .maalestokk {
    --steg: 25%;
    display: grid;
    gap: var(--spacing-4);
    margin-top: var(--spacing-1);
  }
  .forklaring {
    margin-top: var(--spacing-2);
    font-size: 14px;
    color: var(--ink-2);
  }
  .uten-lag {
    margin-top: var(--spacing-3);
    font-size: 14px;
    color: var(--ink-2);
  }
  .erstattet {
    font-size: 14px;
    color: var(--ink-2);
  }
  .tidligere-svar {
    margin-top: var(--spacing-4);
    font-size: 14px;
    font-weight: 600;
    color: var(--ink-2);
  }
  .ved-merknadene {
    margin-top: var(--spacing-5);
  }
  .ikke-svart {
    margin-top: 6px;
    font-size: 14px;
    color: var(--ink-2);
  }
  .tabell {
    margin-top: var(--spacing-6);
    overflow-x: auto;
  }
  .tabell:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }
  caption {
    padding-bottom: 2px;
    text-align: left;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  th,
  td {
    padding: 10px 0 10px var(--spacing-4);
    text-align: right;
    vertical-align: top;
    border-bottom: var(--rule-subtle);
    font-variant-numeric: tabular-nums;
  }
  th:first-child {
    padding-left: 0;
    text-align: left;
  }
  thead th {
    font-weight: 600;
    border-bottom: 1px solid var(--rule-strong-color);
    vertical-align: bottom;
    line-height: 1.3;
  }
  tbody th {
    font-weight: 400;
  }
  .hj {
    display: block;
    font-size: 12px;
    color: var(--ink-3);
  }
  tr.sum th,
  tr.sum td {
    font-weight: 600;
    border-bottom: 0;
    border-top: 1px solid var(--rule-strong-color);
  }
  .krevdkol {
    color: var(--ink-2);
  }
  .fakta {
    display: grid;
    gap: var(--spacing-2);
    font-size: 14px;
  }
  .fakta + .fakta {
    margin-top: var(--spacing-4);
    padding-top: var(--spacing-4);
    border-top: var(--rule-subtle);
  }
  .fakta div {
    display: grid;
    grid-template-columns: 13rem minmax(0, 1fr);
    gap: var(--spacing-1) var(--spacing-4);
  }
  .fakta dt {
    color: var(--ink-2);
  }
  .fakta b {
    font-weight: 600;
  }
  /* Smal skjerm: posten står over beløpene sine, så beløpene er synlige uten vannrett rulling. */
  @media (max-width: 720px) {
    .tabell tr {
      display: grid;
      grid-template-columns: repeat(var(--kolonner), minmax(0, 1fr));
      column-gap: var(--spacing-2);
    }
    .tabell thead,
    .tabell tbody {
      display: block;
    }
    .tabell th,
    .tabell td {
      padding: 0 0 10px;
      border-bottom: 0;
    }
    .tabell thead th {
      font-size: 12px;
      padding-bottom: 6px;
    }
    /* «Post» står for skjermleseren; posten står over beløpene sine. */
    .tabell thead th:first-child {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .tabell tbody th {
      grid-column: 1 / -1;
      padding: 10px 0 var(--spacing-1);
    }
    .tabell thead tr {
      border-bottom: 1px solid var(--rule-strong-color);
    }
    .tabell tbody tr {
      border-bottom: var(--rule-subtle);
    }
    .tabell tr.sum th,
    .tabell tr.sum td {
      border-top: 0;
    }
    .fakta div {
      grid-template-columns: 1fr;
    }
  }
</style>
