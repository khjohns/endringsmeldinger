<!--
  Brevet som lesespalte (Varden, skjerm C og D). Hodet følger LV-U90.
-->
<script lang="ts">
  import type {
    Avsnitt,
    Avsnittsdel,
    Blankettramme,
    Brevhode,
    Part,
    Rammetekst,
  } from '#kjerne/typer.ts';
  import osloLogo from '@oslokommune/punkt-assets/dist/logos/oslologo.svg?inline';
  import Blankettbrev from './Blankettbrev.svelte';
  import Blankettdel from './Blankettdel.svelte';
  import { erSumraden, underOverskriften, utenNummeret } from './lesing';
  import Utkaststempel from './Utkaststempel.svelte';
  import { BREVET } from './tekster';
  import { postadresselinjer, rammetekst as ordeneIDag } from '#kjerne/frosset/brevhode.ts';
  import { medLedeteksten, partensTekst } from '#kjerne/frosset/tekst.ts';

  let {
    avsender,
    brevhode,
    merking,
    deresRef = [],
    dato,
    rammetekst,
    blankettramme,
    tittel,
    avsnitt,
    utkast = false,
    ramme = 'kant',
    hode = true,
    dempet = false,
  }: {
    avsender: Part;
    /** Null når formatet krever et brevhode som mangler. Eldre brev har undefined. */
    brevhode?: Brevhode | null;
    /** Vår ref., merkingen kjernen fryser (LV-U44, LV-U27). */
    merking: string | null;
    /**
     * Deres ref., kodene kjernen fryser, én per linje (LV-U27, LV-U49, U-2 i BF-07).
     */
    deresRef?: string[];
    dato: string;
    /**
     * Ordene rundt brevteksten slik de ble frosset med et sendt brev (LV-U100). Uten dem, i et brev
     * som ikke er sendt eller er eldre enn format 3, settes de sammen med ordene i dag.
     */
    rammetekst?: Rammetekst;
    /** Ordene rundt et brev i blankettform (#3160). Brevet vises da som blankett, uten `hode` og `dempet`. */
    blankettramme?: Blankettramme;
    tittel: string;
    /** Avsnittene kjernen lager. Et punkt med overskrift har den først i `laast` (#1824). */
    avsnitt: Pick<
      Avsnitt,
      | 'gjelder'
      | 'laast'
      | 'punkt'
      | 'overskrift'
      | 'utdypning'
      | 'oppbygning'
      | 'poster'
      | 'ledetekst'
    >[];
    /** Brevet i brevkontrollen før sending. */
    utkast?: boolean;
    /**
     * Rammen brevet står i. `kant` har egen kant og bakgrunn. `innfelt` står i en ramme som har
     * kanten, som ved lesing ved siden av. `rullende` er innfelt i en ramme som ruller. `rad` er innfelt i
     * brevtråden, uten egen bakgrunn.
     */
    ramme?: 'kant' | 'innfelt' | 'rullende' | 'rad';
    /**
     * Partene og referansene øverst. Uten dem står bare tittelen og teksten, der raden over
     * brevet allerede sier hvem som sendte det og når (lesepanelet i BF-10).
     */
    hode?: boolean;
    /** Tittelen ett hakk ned, når brevet leses ved siden av et utkast og raden over navngir det. */
    dempet?: boolean;
  } = $props();

  const ord = $derived(
    rammetekst ?? ordeneIDag(brevhode ?? undefined, avsender, merking, deresRef, dato)
  );
  /** Ledetekstene er frosset med et sendt brev i format 3, og settes ellers etter regelen i dag. */
  const punktene = $derived(rammetekst ? avsnitt : avsnitt.map(medLedeteksten));
  /** LV-U102: mottakerens organisasjon er lett fremhevet, som i PDF-en (`server/levering.ts`). */
  const erMottakeren = (i: number, tekst: string) =>
    i === 0 && !!brevhode?.mottaker.organisasjon && tekst === brevhode.mottaker.organisasjon;
  /** Bunnteksten: avsenderen, som organisasjonen eller parten, og dokumentreferansen. */
  const fra = $derived((ord.avsender.find((l) => !l.dempet) ?? ord.avsender[0]).tekst);
  const postadresse = $derived(postadresselinjer(brevhode));
  /**
   * Navnet på tabellen: overskriften i punktet, eller den nærmeste foran, når tabellen står under
   * overskriften i et annet punkt, som i vederlagskravet (LV-U97 punkt 6).
   */
  const tabellnavnet = (i: number): string | undefined => {
    const o = avsnitt.findLast((a, j) => j <= i && a.overskrift)?.overskrift;
    return o && utenNummeret(o);
  };
</script>

{#snippet delene(deler: Avsnittsdel[])}
  {#each deler as del, k (k)}
    {#if del.art === 'lagslinje'}
      <p class="lagslinje"><b>{del.etikett}</b>{del.fortsettelse ?? ''}</p>
    {:else if del.art === 'kravpost'}
      <p class="postlinje"><b>{del.betegnelse}</b>{del.fortsettelse ?? ''}</p>
    {:else}
      <p>{del.tekst}</p>
    {/if}
  {/each}
{/snippet}

{#if brevhode === null}
  <p class="brevfeil">Brevet kan ikke vises fordi brevhodet mangler.</p>
{:else}
  <article
    class="brev"
    class:innfelt={ramme !== 'kant'}
    class:rullende={ramme === 'rullende'}
    class:rad={ramme === 'rad'}
    class:dempet
    class:utkast
    class:bh={avsender === 'BH' && !blankettramme}
    aria-label={tittel}
  >
    {#if blankettramme}
      <Blankettbrev ramme={blankettramme} {tittel} {avsnitt} {utkast} {dato} />
    {:else}
      {#if hode}<header class="hode">
          <div class="topp">
            <p class="avsender">
              {#each ord.avsender as l, i (i)}{#if l.dempet}<span class="part">{l.tekst}</span
                  >{:else}<b>{l.tekst}</b>{/if}{/each}
            </p>
            {#if utkast || avsender === 'BH'}<div class="merker">
                {#if utkast}<Utkaststempel />{/if}
                {#if avsender === 'BH'}<img
                    class="logo"
                    src={osloLogo}
                    alt={BREVET.logoensEier}
                  />{/if}
              </div>{/if}
          </div>
          <p class="mottaker">
            {#each ord.mottaker as l, i (i)}{#if erMottakeren(i, l.tekst)}<b>{l.tekst}</b
                >{:else}<span class:part={l.dempet}>{l.tekst}</span>{/if}{/each}
          </p>
          <dl class="ref">
            <div class="deres">
              <dt>{ord.deres.etikett}</dt>
              <dd data-testid="deres-ref">
                {#each ord.deres.verdier as kode, i (i)}{#if i}<br />{/if}{kode}{/each}
              </dd>
            </div>
            {#if ord.vaar.verdier.length}<div class="vaar">
                <dt>{ord.vaar.etikett}</dt>
                <dd data-testid="vaar-ref">
                  {#each ord.vaar.verdier as kode, i (i)}{#if i}<br />{/if}{kode}{/each}
                </dd>
              </div>{/if}
            <div class="dato">
              <dt>{ord.dato.etikett}</dt>
              <dd>{ord.dato.verdier.join(' ')}</dd>
            </div>
          </dl>
        </header>{/if}
      {#if hode && ord.prosjekt}<p class="prosjekt">{ord.prosjekt}</p>{/if}
      <h2>{tittel}</h2>
      <div class="tekst" data-testid="laast-tekst">
        {#each punktene as a, i (i)}
          {#if a.oppbygning?.art === 'blankett'}
            <Blankettdel avsnitt={{ overskrift: a.overskrift, oppbygning: a.oppbygning }} />
          {:else if a.punkt !== undefined}
            {#if a.overskrift}<h3>{a.overskrift}</h3>{/if}
            {#if a.oppbygning?.art === 'tabell'}
              {@const [kolonner, ...rader] = a.oppbygning.rader}
              <!-- Tabellen kan rulles på smal skjerm, så rammen kan få fokus med tastaturet (WCAG 2.1.1). -->
              <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
              <div class="tabell" role="region" aria-label={tabellnavnet(i)} tabindex="0">
                <table>
                  <thead>
                    <tr>
                      {#each kolonner as c, m (m)}<th scope="col">{c}</th>{/each}
                    </tr>
                  </thead>
                  <tbody>
                    {#each rader as rad, r (r)}
                      <tr class:sum={erSumraden(r, rader.length, a.poster)}>
                        {#each rad as c, m (m)}
                          {#if m === 0}<th scope="row">{c}</th>{:else}<td>{c}</td>{/if}
                        {/each}
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {:else if a.oppbygning?.art === 'avsnitt'}
              {@render delene(a.oppbygning.deler ?? [])}
            {:else}
              {#each underOverskriften(a) as tekst, k (k)}
                <p>{tekst}</p>
              {/each}
            {/if}
          {:else if a.oppbygning?.art === 'avsnitt'}
            {@render delene(a.oppbygning.deler ?? [])}
          {:else}
            <p>{a.laast}</p>
          {/if}
          {#if a.utdypning}
            {@const parten = partensTekst(a)}
            {#if parten}
              <div class="partstekst">
                {#if parten.ledetekst}<p class="ledetekst">{parten.ledetekst}</p>{/if}
                <p class="utdypning" data-testid="utdypning">{parten.partstekst}</p>
              </div>
            {:else}<p class="utdypning" data-testid="utdypning">{a.utdypning}</p>{/if}
          {/if}
        {/each}
      </div>
      {#if ord.hilsen}<p class="hilsen">{ord.hilsen}</p>{/if}
      {#each ord.underskrift as navn, i (i)}<p class="avsendernavn">{navn}</p>{/each}
      {#if ord.kopi}
        <p class="kopi">{ord.kopi.etikett}</p>
        <ul aria-label="Kopi">
          {#each ord.kopi.verdier as linje, i (i)}
            <li>{linje}</li>
          {/each}
        </ul>
      {/if}
      {#if hode}<footer class="bunntekst">
          <p>
            <b>{fra}</b>{#if avsender === 'BH'}<span class="part">{BREVET.logoensEier}</span>{/if}
          </p>
          <p>
            {#each postadresse as linje, i (i)}<span>{linje}</span>{/each}
          </p>
          <p>{merking ?? ''}</p>
        </footer>{/if}
    {/if}
  </article>
{/if}

<style>
  .brev {
    max-width: var(--varden-ark);
    padding: calc(var(--spacing-6) + var(--spacing-1)) var(--spacing-10)
      calc(var(--spacing-8) + var(--spacing-1));
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
    font-family: var(--font-brev);
    font-size: 11.5pt;
    color: var(--ink);
    line-height: 1.6;
  }
  /* IBM Plex Sans i 11,5 pt ser like stor ut som Oslo Sans i 11 pt (system.md, «Typografi»). */
  .brev.bh {
    font-family: var(--font-brev-bh);
    font-size: 11pt;
  }
  .brev.utkast {
    width: 100%;
    border: 1px dashed var(--draft);
  }
  .brev.innfelt {
    --innfelt-luft: var(--spacing-6);
    padding: var(--innfelt-luft);
    border: 0;
    border-radius: 0;
  }
  .brev.rad {
    background: transparent;
  }
  .brevfeil {
    color: var(--ink-2);
    padding: var(--spacing-4);
  }
  .hode {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-5);
    padding-bottom: var(--spacing-6);
    margin-bottom: var(--spacing-6);
    border-bottom: var(--rule);
    container-type: inline-size;
  }
  .topp {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--spacing-3);
  }
  /* LV-U102: organisasjonen stor og fet, og parten dempet og liten under, som i PDF-en. */
  .avsender {
    flex: 1 1 min-content;
    min-width: 0;
    line-height: 1.3;
  }
  .avsender b {
    display: block;
    font-size: calc(17em / 11);
    font-weight: 700;
  }
  .avsender .part {
    font-size: calc(10em / 11);
  }
  .merker {
    display: flex;
    align-items: flex-start;
    gap: var(--spacing-3);
  }
  /* Omtrent 20 mm, som i PDF-en. */
  .logo {
    width: 57pt;
    max-width: 100%;
  }
  :global(:root.dark) .logo {
    filter: brightness(0) invert(1);
  }
  .avsender span,
  .mottaker > * {
    display: block;
  }
  .mottaker b {
    font-weight: 700;
  }
  .mottaker .part {
    font-size: calc(10em / 11);
  }
  .part,
  .prosjekt {
    color: var(--ink-3);
  }
  .hode,
  .prosjekt,
  .avsendernavn,
  li {
    overflow-wrap: anywhere;
  }
  /* Faste plasser (system.md, «Typografi»). Et felt som mangler, står tomt. */
  .ref {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-areas: 'deres vaar dato';
    gap: var(--spacing-3);
    font-variant-numeric: tabular-nums;
  }
  .ref .deres {
    grid-area: deres;
  }
  .ref .vaar {
    grid-area: vaar;
  }
  .ref .dato {
    grid-area: dato;
  }
  .ref dt {
    color: var(--ink-3);
  }
  /* Referansene brytes bare ved bindestreken, ikke midt i en kode. */
  .ref dd {
    overflow-wrap: normal;
  }
  /* #2701: uten plass til tre kolonner står referansene under hverandre, så en kode og datoen
     ikke brytes midt i. Dato står fortsatt øverst (LV-U91). */
  @container (max-width: 30rem) {
    .ref {
      grid-template-columns: max-content minmax(0, 1fr);
      grid-template-areas: none;
      column-gap: var(--spacing-3);
      row-gap: var(--spacing-1);
    }
    .ref > div {
      display: contents;
    }
    .ref .dato > * {
      order: -1;
    }
  }
  h2 {
    font-size: 20px;
    font-weight: 600;
    line-height: 1.3;
    margin-bottom: var(--spacing-4);
  }
  /* Samme størrelse som brødteksten hos begge parter; vekten bærer tittelen (oppdragsgiver 07.11, #1659). */
  .dempet h2 {
    font-size: 1em;
    margin-bottom: var(--spacing-3);
  }
  .tekst p {
    white-space: pre-line;
  }
  .tekst p + p {
    margin-top: var(--spacing-3);
  }
  .hilsen,
  .kopi {
    margin-top: var(--spacing-5);
  }
  /* Plass til underskriften mellom hilsenen og navnet (#818), som i PDF-en. */
  .avsendernavn {
    margin-top: var(--spacing-10);
  }
  /* Overskriften i et punkt har brødtekstens størrelse; vekten bærer den, som tittelen i et dempet brev. */
  .tekst h3 {
    font-size: 1em;
    font-weight: 600;
    line-height: 1.3;
    margin-top: var(--spacing-5);
    margin-bottom: var(--spacing-2);
  }
  .tekst h3:first-child {
    margin-top: 0;
  }
  /* I et dempet brev har tittelen samme størrelse og vekt; fargen skiller punktene fra den. */
  .dempet .tekst h3 {
    color: var(--ink-2);
  }
  .tekst .utdypning {
    white-space: pre-wrap;
  }
  /* V4 og V11 i brevform C: partens tekst under et punkt står i margen, under ledeteksten (#2857). */
  .tekst .partstekst {
    margin-top: var(--spacing-3);
  }
  .tekst .partstekst + p {
    margin-top: var(--spacing-3);
  }
  .tekst .partstekst .ledetekst {
    color: var(--ink-3);
    font-size: 0.875em;
    font-weight: 600;
  }
  .tekst .partstekst .ledetekst + p {
    margin-top: var(--spacing-1);
  }
  /* Lagslinjen står over standpunktet i laget (LV-U34); etiketten bærer vekten. */
  .tekst .lagslinje {
    color: var(--ink-3);
    font-size: 0.875em;
  }
  .tekst .lagslinje b {
    color: var(--ink);
    font-weight: 600;
  }
  .tekst .lagslinje + p {
    margin-top: var(--spacing-1);
  }
  .tekst .postlinje b {
    font-weight: 600;
  }
  /* En skygge i kanten viser at tabellen fortsetter når den rulles på smal skjerm (design-review #1858). */
  .tabell {
    overflow-x: auto;
    margin-top: var(--spacing-2);
    background:
      linear-gradient(to right, var(--surface) 30%, transparent) left / 24px 100% no-repeat local,
      linear-gradient(to left, var(--surface) 30%, transparent) right / 24px 100% no-repeat local,
      linear-gradient(to right, color-mix(in srgb, var(--ink) 18%, transparent), transparent) left /
        10px 100% no-repeat scroll,
      linear-gradient(to left, color-mix(in srgb, var(--ink) 18%, transparent), transparent) right /
        10px 100% no-repeat scroll;
  }
  .tabell:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .tabell table {
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }
  .tabell th,
  .tabell td {
    padding: var(--spacing-1) var(--spacing-3);
    border-bottom: var(--rule);
    text-align: right;
    white-space: nowrap;
  }
  .tabell th[scope='row'],
  .tabell th:first-child {
    text-align: left;
    padding-left: 0;
  }
  .tabell thead th {
    font-weight: 600;
  }
  .tabell th[scope='row'] {
    font-weight: 400;
  }
  /* LV-U102: avsenderen, postadressen og dokumentreferansen nederst, under en tynn linje, som i PDF-en. */
  /* Referansen står omtrent under Dato og brytes ikke. */
  .bunntekst {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(max-content, 1fr);
    gap: var(--spacing-3);
    margin-top: var(--spacing-10);
    padding-top: var(--spacing-3);
    border-top: var(--rule);
    color: var(--ink-3);
    font-size: calc(9em / 11);
    font-variant-numeric: tabular-nums;
    overflow-wrap: break-word;
  }
  .bunntekst b {
    color: var(--ink);
    font-weight: 700;
  }
  .bunntekst span {
    display: block;
  }
  .tabell tr.sum > * {
    font-weight: 600;
    border-top: 1px solid var(--rule-strong-color);
    border-bottom: 0;
  }
  @media (max-width: 860px) {
    .brev {
      padding: var(--spacing-5) var(--spacing-4) calc(var(--spacing-6) + var(--spacing-1));
    }
    /* Smalt ark: postadressen under avsenderen, så avsenderen ikke brytes midt i ordet. */
    .bunntekst {
      grid-template-columns: minmax(0, 1fr) max-content;
    }
    .bunntekst > p:nth-child(2) {
      grid-column: 1;
    }
    .bunntekst > p:last-child {
      grid-column: 2;
      grid-row: 1 / span 2;
    }
  }
  /* Bare arket ved siden av tråden. Brevkontrollen og brevet i raden har egne mål. */
  @media (min-width: 1181px) {
    :global(.sporlesing) .brev.rullende {
      --innfelt-luft: clamp(28px, 3vw, 48px);
      border: var(--rule);
      box-shadow: var(--overlay-shadow-sm);
    }
  }
</style>
