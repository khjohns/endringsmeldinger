<!--
  En del av et brev i blankettform (#3165, BL-1–BL-27 i docs/design/prototyper/brevblankett.md):
  overskriften med delnummeret, rutene, tabellene med fotnotene og partens egne ord.
-->
<script lang="ts">
  import type {
    Blankett,
    Blankettcelle,
    Blankettledd,
    Blankettrad,
    Blankettradrute,
    Blankettrute,
  } from '#kjerne/typer.ts';
  import { talletISammendraget, type Tallet } from '#kjerne/innganger/blankett.ts';
  import { boksene, delbar, erPostnummer, harTall, tallkolonnene } from './blanketten';

  import Samlettekst from './Samlettekst.svelte';

  let { overskrift, blankett }: { overskrift?: string; blankett: Blankett } = $props();
  const uid = $props.id();

  const nummer = $derived(blankett.del);
  /** Overskriften uten delnummeret, som har sin egen plass foran (BL-17). */
  const navnet = $derived(
    nummer === undefined ? overskrift : overskrift?.slice(String(nummer).length).trimStart()
  );
  const fotnoten = (merke: string, boks: number) => `${uid}-note-${boks}-${merke.length}`;
  /** Plassen til cellen som navngir raden: nummeret, eller navnet på en post uten nummer. */
  const navneplassen = (celler: readonly Blankettcelle[]) => (celler[0]?.tekst.length ? 0 : 1);
  type Tabell = Extract<Blankettrute, { art: 'tabell' }>;
</script>

{#snippet leddet(
  l: Blankettledd,
  deles: boolean
)}{#if l.art === 'delhenvisning'}{l.del}{:else}<Samlettekst
      tekst={l.tekst}
      {deles}
      hel={harTall([l])}
    />{/if}{/snippet}

{#snippet leddene(ledd: Blankettledd[], deles = false)}{#each ledd as l, i (i)}{#if l.standpunkt}<b
        >{@render leddet(l, deles)}</b
      >{:else}{@render leddet(l, deles)}{/if}{/each}{/snippet}

{#snippet cellen(c: Blankettcelle)}{#if c.ledetekst}<span class="ledetekst">{c.ledetekst}</span
    >{/if}
  {@render leddene(c.tekst, true)}{c.merke ?? ''}
  {#if c.tillegg}<span class="tillegg"><Samlettekst tekst={c.tillegg} deles /></span>{/if}{/snippet}

{#snippet tallinjen({ navn, tall }: Tallet)}<span class="tallinje"
    ><span>{@render leddene(navn, true)}</span>
    <b>{@render leddet(tall, true)}</b></span
  >{/snippet}

{#snippet ruten(r: Blankettradrute)}
  {#if r.art === 'tallrad'}
    <div class="svarrad tallrad" class:betinget={r.vilkaar !== undefined}>
      <p>{r.ledetekst}{r.vilkaar === undefined ? '' : ` ${r.vilkaar}`}</p>
      <p class="tall"><b>{@render leddene(r.verdi, true)}</b></p>
    </div>
  {:else if r.art === 'utdypning'}
    <div class="felt partstekst">
      <p class="ledetekst">{r.ledetekst}</p>
      {#if r.tekster.some((t) => t.navn !== undefined)}
        <dl>
          {#each r.tekster as t (t.noekkel)}
            <dt>{t.navn}</dt>
            <dd data-testid="utdypning"><Samlettekst tekst={t.tekst} /></dd>
          {/each}
        </dl>
      {:else}
        {#each r.tekster as t (t.noekkel)}
          <p class="utdypning" data-testid="utdypning"><Samlettekst tekst={t.tekst} /></p>
        {/each}
      {/if}
    </div>
  {:else if r.tillegg !== undefined || r.verdi || (r.ledetekst && r.tekst.some((l) => l.standpunkt))}
    <div class="svarrad" class:med-verdi={r.verdi}>
      <p class="sporsmaal">
        {#if r.ledetekst}<span><Samlettekst tekst={r.ledetekst} deles /></span>{/if}
        {#if r.tillegg}<span>{r.tillegg}</span>{/if}
      </p>
      <p>{@render leddene(r.tekst)}</p>
      {#if r.verdi}
        <p class="tall">
          {#if harTall(r.verdi)}<b>{@render leddene(r.verdi, true)}</b>{:else}<span
              class="uten-tall">{@render leddene(r.verdi, true)}</span
            >{/if}
        </p>
      {/if}
    </div>
  {:else}
    <div class="felt">
      {#if r.ledetekst}<p class="ledetekst">{r.ledetekst}</p>{/if}
      <p>{@render leddene(r.tekst)}</p>
    </div>
  {/if}
{/snippet}

{#snippet posten(rad: Blankettrad, id: string)}
  {@const navn = erPostnummer(rad.celler[0]) ? 2 : 1}
  {@const oppgjoer = rad.celler.length > navn + 1}
  <div class="postrad" class:nummerert={navn === 2} class:med-oppgjoer={oppgjoer}>
    {#each rad.celler as c, i (i)}
      <p
        id={i < navn ? `${id}-${i}` : undefined}
        class:nummer={i === 0 && navn === 2}
        class:oppgjoer={i >= navn && i < rad.celler.length - 1}
        class:tall={i === rad.celler.length - 1}
        class:uten-tall={i === rad.celler.length - 1 && !harTall(c.tekst)}
      >
        {@render cellen(c)}
      </p>
    {/each}
  </div>
  {#each rad.ruter ?? [] as r, i (i)}{@render ruten(r)}{/each}
{/snippet}

{#snippet tabellen(t: Tabell, boks: number, plass: number)}
  {@const tall = tallkolonnene(t)}
  {@const nummerert = t.gjelder === 'kravpost' && erPostnummer(t.rader[0]?.celler[0])}
  <table
    class:nummerert
    class:poster={t.gjelder === 'kravpost'}
    class:sammendrag={t.gjelder === 'del'}
    class:krevd={t.gjelder === 'frist' && t.kolonner.length === 2}
    aria-labelledby={navnet && boks === 0 ? `${uid}-tittel` : undefined}
  >
    <thead>
      <tr>
        {#each t.kolonner as k, i (i)}
          <th
            scope="col"
            class:tall={tall[i]}
            aria-describedby={k.merke === undefined ? undefined : fotnoten(k.merke, boks)}
            >{delbar(k.overskrift)}{k.merke ?? ''}</th
          >
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each t.rader as rad, r (rad.noekkel)}
        <tr>
          {#each rad.celler as c, i (i)}
            {@const tallet =
              t.gjelder === 'del' && i === 1 && t.kolonner.length === 2
                ? talletISammendraget(c.tekst)
                : null}
            {@const beskrevet = c.merke === undefined ? undefined : fotnoten(c.merke, boks)}
            {#if i === navneplassen(rad.celler)}
              <th scope="row" id={`${uid}-rad-${boks}-${plass}-${r}`} aria-describedby={beskrevet}
                >{@render cellen(c)}</th
              >
            {:else}
              <td
                class:tall={tall[i]}
                class:uten-tall={tall[i] && !harTall(c.tekst)}
                aria-describedby={beskrevet}
                >{#if tallet}{@render tallinjen(tallet)}{:else}{@render cellen(c)}{/if}</td
              >
            {/if}
          {/each}
        </tr>
        {#each rad.ruter ?? [] as x, i (i)}
          <tr class="under" class:partens={x.art === 'utdypning'}>
            {#if nummerert}<td></td>{/if}
            <td
              colspan={rad.celler.length - (nummerert ? 1 : 0)}
              headers={`${uid}-rad-${boks}-${plass}-${r}`}>{@render ruten(x)}</td
            >
          </tr>
        {/each}
      {/each}
      {#if t.sum}
        <tr class="sum">
          {#each t.sum as c, i (i)}
            {#if tall[i] || !c.tekst.length}<td class:tall={tall[i]}>{@render cellen(c)}</td>
            {:else}<th scope="row">{@render cellen(c)}</th>{/if}
          {/each}
        </tr>
      {/if}
    </tbody>
  </table>
{/snippet}

<div class="del">
  {#each boksene(blankett) as boks, b (b)}
    {#if boks.art === 'kravpost'}
      <div class="boks" role="group" aria-labelledby={`${uid}-post-${b}-0 ${uid}-post-${b}-1`}>
        {@render posten(boks.rad, `${uid}-post-${b}`)}
      </div>
    {:else if (b === 0 && navnet) || boks.ruter.length}
      <div class="boks">
        {#if b === 0 && navnet}
          <h3 id={`${uid}-tittel`}>
            {#if nummer !== undefined}<span class="delnummer">{nummer}</span>{/if}
            {navnet}
          </h3>
        {/if}
        {#each boks.ruter as r, i (i)}
          {#if r.art === 'tabell'}
            {@render tabellen(r, b, i)}
          {:else if r.art === 'post'}
            <div role="group" class="frist" aria-labelledby={`${uid}-frist-${b}-${i}-0`}>
              {@render posten(r.rad, `${uid}-frist-${b}-${i}`)}
            </div>
          {:else if r.art === 'forutsetning'}
            <p class="felt betinget"><b>{@render leddene(r.tekst)}</b></p>
          {:else}
            {@render ruten(r)}
          {/if}
        {/each}
      </div>
      {#each boks.fotnoter as f (f.merke)}
        <p class="fotnote" id={fotnoten(f.merke, b)}>
          {f.merke}
          {@render leddene(f.tekst)}
        </p>
      {/each}
    {/if}
  {/each}
</div>

<style>
  .del {
    --nr: 40px;
    --oppgjoer: 150px;
    --tallbredde: 120px;
    /* Et langt beløp gjør kolonnen bredere, så det ikke går ut av boksen. */
    --tall: minmax(var(--tallbredde), min-content);
    --cellerom: 5px 9px 6px;
    container-type: inline-size;
    margin-bottom: var(--spacing-3);
    color: var(--blankett-strek);
    font-family: var(--font-brev);
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .boks {
    border: 1.5px solid var(--blankett-strek);
  }
  .boks + .boks,
  .fotnote + .boks {
    margin-top: var(--spacing-3);
  }
  .boks > * + *,
  .frist > * + * {
    border-top: 1px solid var(--blankett-strek);
  }
  h3 {
    padding: 4px 9px;
    background: var(--blankett-strek);
    color: var(--surface);
    font-size: calc(10.5em / 11);
    font-weight: 600;
    line-height: 1.36;
  }
  .delnummer {
    display: inline-block;
    min-width: 1.4em;
  }
  b {
    font-weight: 600;
  }
  .felt,
  .svarrad > p,
  .postrad > p {
    padding: var(--cellerom);
  }
  .ledetekst {
    display: block;
    color: var(--blankett-dempet);
    font-size: calc(9em / 11);
    font-weight: 500;
  }
  .tillegg {
    display: block;
    color: var(--blankett-dempet);
    font-weight: 400;
  }
  .uten-tall {
    color: var(--blankett-dempet);
  }
  .tall {
    text-align: right;
    font-weight: 500;
  }
  .partstekst,
  .betinget {
    background: var(--blankett-felt);
  }
  .utdypning,
  dd {
    white-space: pre-wrap;
  }
  dt {
    font-weight: 600;
  }
  dd + dt {
    margin-top: 7px;
  }
  .svarrad {
    display: grid;
    grid-template-columns: var(--oppgjoer) minmax(0, 1fr);
  }
  .svarrad.med-verdi {
    grid-template-columns: var(--oppgjoer) minmax(0, 1fr) var(--tall);
  }
  .svarrad.tallrad {
    grid-template-columns: minmax(0, 1fr) var(--tall);
  }
  .svarrad > p + p,
  .postrad > p + p {
    border-left: 1px solid var(--blankett-strek);
  }
  .svarrad > .sporsmaal {
    padding-top: 7px;
    color: var(--blankett-dempet);
    font-size: calc(9em / 11);
  }
  .sporsmaal > span {
    display: block;
  }
  .postrad {
    display: grid;
    grid-template-columns: minmax(0, 1fr) var(--tall);
    background: var(--blankett-flate);
  }
  .postrad.nummerert {
    grid-template-columns: var(--nr) minmax(0, 1fr) var(--tall);
  }
  .postrad.med-oppgjoer {
    grid-template-columns: minmax(0, 1fr) var(--oppgjoer) var(--tall);
  }
  .postrad.nummerert.med-oppgjoer {
    grid-template-columns: var(--nr) minmax(0, 1fr) var(--oppgjoer) var(--tall);
  }
  .postrad .nummer,
  .frist .postrad > :first-child {
    font-weight: 600;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th,
  td {
    padding: var(--cellerom);
    text-align: left;
    vertical-align: top;
  }
  :is(th, td) + :is(th, td) {
    border-left: 1px solid var(--blankett-strek);
  }
  tbody tr {
    border-top: 1px solid var(--blankett-strek);
  }
  /* Tallkolonnen får minst bredden til det lengste ordet, så verken tallet eller ordet deles. */
  :is(th, td).tall {
    overflow-wrap: break-word;
    text-align: right;
  }
  thead th {
    background: var(--blankett-flate);
    color: var(--blankett-dempet);
    font-size: calc(9em / 11);
    font-weight: 500;
  }
  tbody th {
    font-weight: 600;
  }
  /* Navnet på en post uten nummer har samme vekt som de andre navnene. */
  tbody tr:not(.sum) th:nth-child(2) {
    font-weight: 400;
  }
  td.tall {
    width: var(--tallbredde);
  }
  table.nummerert :is(th, td):first-child {
    width: var(--nr);
    white-space: nowrap;
  }
  .under td {
    padding: 0;
  }
  .under.partens {
    background: var(--blankett-felt);
  }
  .sum,
  .sum td {
    background: var(--blankett-flate);
    font-weight: 600;
  }
  .sammendrag th:first-child {
    width: 30%;
  }
  .tallinje {
    display: flex;
    justify-content: space-between;
    gap: var(--spacing-1);
  }
  .tallinje b {
    flex: none;
    margin-left: auto;
    white-space: nowrap;
  }
  .krevd tbody th {
    font-weight: 400;
  }
  .krevd tbody td.tall {
    font-weight: 600;
  }
  .fotnote {
    margin-top: var(--spacing-1);
    color: var(--blankett-dempet);
    font-size: calc(9em / 11);
  }
  @container (max-width: 560px) {
    .boks {
      --nr: 32px;
      --oppgjoer: 28%;
      --tallbredde: max(26%, 92px);
      --tall: minmax(var(--tallbredde), min-content);
      --cellerom: 5px;
    }
    table {
      font-size: calc(9em / 11);
    }
    /* Spørsmålet står over teksten når raden har en verdi, så ordene ikke deles midt i. */
    .svarrad.med-verdi {
      grid-template-columns: minmax(0, 1fr) var(--tall);
    }
    .svarrad.med-verdi > .sporsmaal {
      padding-bottom: 0;
    }
    .svarrad.med-verdi > .tall {
      grid-row: 1 / span 2;
      grid-column: 2;
    }
    .svarrad.med-verdi > .sporsmaal + p {
      border-left: 0;
    }
    /* Oppgjørsformen står under navnet, så ordene i postraden ikke deles midt i. */
    .postrad.med-oppgjoer {
      grid-template-columns: minmax(0, 1fr) var(--tall);
    }
    .postrad.nummerert.med-oppgjoer {
      grid-template-columns: var(--nr) minmax(0, 1fr) var(--tall);
    }
    .postrad.med-oppgjoer > :is(.nummer, .tall) {
      grid-row: 1 / span 2;
    }
    .postrad.med-oppgjoer > .tall {
      grid-column: -2;
    }
    .postrad.med-oppgjoer > .oppgjoer {
      grid-row: 2;
      grid-column: -3;
      padding-top: 0;
    }
    .poster :is(th, td) {
      padding-inline: 4px;
    }
    /* Navnene får bredden tallene ikke trenger. */
    :is(th, td).tall {
      width: 1%;
    }
  }
</style>
