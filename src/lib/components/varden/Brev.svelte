<!--
  Brevet som lesespalte (Varden, skjerm C og D). Hodet følger LV-U90.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Avsnitt, Avsnittsdel, Brevhode, Part } from '#kjerne/typer.ts';
  import osloLogo from '@oslokommune/punkt-assets/dist/logos/oslologo.svg?inline';
  import { erSumraden, underOverskriften, utenNummeret } from './lesing';
  import Utkaststempel from './Utkaststempel.svelte';
  import { MOTTATT } from './tekster';
  import { PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';
  import { partensTekst } from '#kjerne/frosset/tekst.ts';

  let {
    avsender,
    brevhode,
    merking,
    deresRef = [],
    dato,
    tittel,
    avsnitt,
    sendt,
    utkast = false,
    fot,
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
    tittel: string;
    /** Avsnittene kjernen lager. Et punkt med overskrift har den først i `laast` (#1824). */
    avsnitt: Pick<
      Avsnitt,
      'gjelder' | 'laast' | 'punkt' | 'overskrift' | 'utdypning' | 'oppbygning' | 'poster'
    >[];
    /** Tidspunktet brevet ble sendt. Bare et sendt brev har stempelet. */
    sendt?: string;
    /** Brevet i brevkontrollen før sending. */
    utkast?: boolean;
    fot?: Snippet;
    /**
     * Rammen brevet står i. `kant` har egen kant og bakgrunn. `innfelt` står i en ramme som har
     * kanten, som ved lesing ved siden av. `rullende` er innfelt i en ramme som ruller, med
     * fotlinja fast nederst mens brevet ruller over den (U-16 i BF-44). `rad` er innfelt i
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

  const avsenderpart = $derived(stor(PARTEN[avsender]));
  const mottakerpart = $derived(stor(PARTEN[avsender === 'TE' ? 'BH' : 'TE']));
  const websak = $derived(brevhode?.websak_saksnummer);
  const deresWebsak = $derived(avsender === 'TE' ? websak : null);
  const vaarWebsak = $derived(avsender === 'BH' ? websak : null);
  /**
   * Navnet på tabellen: overskriften i punktet, eller den nærmeste foran, når tabellen står under
   * overskriften i et annet punkt, som i vederlagskravet (LV-U97 punkt 6).
   */
  const tabellnavnet = (i: number): string | undefined => {
    const o = avsnitt.findLast((a, j) => j <= i && a.overskrift)?.overskrift;
    return o && utenNummeret(o);
  };
  const deresVerdier = $derived(deresWebsak ? [...deresRef, deresWebsak] : deresRef);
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
    class:bh={avsender === 'BH'}
    aria-label={tittel}
  >
    {#if hode}<header class="hode">
        <div class="topp">
          <div class="avsender">
            {#if avsender === 'BH'}<img class="logo" src={osloLogo} alt="Oslo kommune" />{/if}
            <p>
              <b>{brevhode?.avsender.organisasjon ?? avsenderpart}</b>
              {#if brevhode?.avsender.organisasjon}<span class="part">{avsenderpart}</span>{/if}
            </p>
          </div>
          {#if sendt}
            <span class="stempel" data-testid="stempel">{MOTTATT.sendtMerke(sendt)}</span>
          {:else if utkast}
            <Utkaststempel />
          {/if}
        </div>
        <p class="mottaker">
          {#if brevhode?.mottaker.organisasjon}<span>{brevhode.mottaker.organisasjon}</span>{/if}
          {#if brevhode?.mottaker.navn}<span>v/ {brevhode.mottaker.navn}</span>{/if}
          <span class="part">{mottakerpart}</span>
        </p>
        <dl class="ref">
          <div class="deres">
            <dt>{deresWebsak ? 'Deres ref. (saksnr.):' : 'Deres ref.:'}</dt>
            <dd data-testid="deres-ref">
              {#each deresVerdier as kode, i (i)}{#if i}<br />{/if}{kode}{/each}
            </dd>
          </div>
          {#if merking !== null || vaarWebsak}<div class="vaar">
              <dt>{vaarWebsak ? 'Vår ref. (saksnr.):' : 'Vår ref.:'}</dt>
              <dd data-testid="vaar-ref">
                {merking}{#if vaarWebsak}{#if merking}<br />{/if}{vaarWebsak}{/if}
              </dd>
            </div>{/if}
          <div class="dato">
            <dt>Dato:</dt>
            <dd>{dato}</dd>
          </div>
        </dl>
      </header>{/if}
    {#if hode && brevhode?.prosjektnavn}<p class="prosjekt">
        Prosjekt: {brevhode.prosjektnavn}
      </p>{/if}
    <h2>{tittel}</h2>
    <div class="tekst" data-testid="laast-tekst">
      {#each avsnitt as a, i (i)}
        {#if a.punkt !== undefined}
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
    {#if brevhode?.avsender.navn}<p class="avsendernavn">{brevhode.avsender.navn}</p>{/if}
    {#if brevhode?.kopi.length}
      <p class="kopi">Kopi:</p>
      <ul aria-label="Kopi">
        {#each brevhode.kopi as { navn, organisasjon }, i (i)}
          <li>{navn}, {organisasjon}</li>
        {/each}
      </ul>
    {/if}
    {#if fot}<footer class="fot">{@render fot()}</footer>{/if}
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
    font-size: 16px;
    color: var(--ink);
    line-height: 1.6;
  }
  /* Oslo Sans i 11 pt har samme x-høyde som Source Serif 4 i 16 px (system.md, «Typografi»). */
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
  .avsender {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--spacing-3);
    min-width: 0;
  }
  .logo {
    width: 7rem;
    max-width: 100%;
  }
  :global(:root.dark) .logo {
    filter: brightness(0) invert(1);
  }
  .avsender p {
    flex: 1 1 min-content;
    min-width: 0;
  }
  .avsender b {
    font-weight: 600;
  }
  .avsender span,
  .mottaker span {
    display: block;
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
  .stempel {
    font-family: var(--font-sans);
    padding: 2px var(--spacing-2);
    border: 1px solid var(--ink);
    border-radius: var(--r-merke);
    color: var(--ink);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.02em;
    white-space: nowrap;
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
  .avsendernavn,
  .kopi {
    margin-top: var(--spacing-5);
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
  /* V4 og V11 i brevform C: partens tekst under et punkt har innrykk, under ledeteksten. */
  .tekst .partstekst {
    margin-top: var(--spacing-3);
    padding-left: var(--spacing-4);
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
  /* Kravposten med betegnelsen og en venstrelinje, som i prototype v4 i BF-14 (#1849). */
  .tekst .postlinje {
    padding-left: var(--spacing-3);
    border-left: 2px solid var(--rule-strong-color);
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
  .tabell tr.sum > * {
    font-weight: 600;
    border-top: 1px solid var(--rule-strong-color);
    border-bottom: 0;
  }
  .fot {
    margin-top: var(--spacing-8);
    padding-top: var(--spacing-4);
    border-top: var(--rule);
    color: var(--ink-3);
    font-family: var(--font-sans);
    font-size: 14px;
  }
  .rullende .fot {
    border-top: var(--rule);
    position: sticky;
    bottom: 0;
    margin: var(--spacing-8) calc(-1 * var(--innfelt-luft)) calc(-1 * var(--innfelt-luft));
    padding: var(--spacing-3) var(--innfelt-luft) var(--spacing-4);
    background: var(--surface);
  }
  @media (max-width: 860px) {
    .brev {
      padding: var(--spacing-5) var(--spacing-4) calc(var(--spacing-6) + var(--spacing-1));
    }
  }
</style>
