<!--
  Innholdet på arket i et brev i blankettform (#3165, LV-U112): hodet, delene, underskriften,
  vedleggene, kopimottakerne og bunnteksten (BL-9 og BL-14–BL-17). Likt for begge parter og uten logo.
-->
<script lang="ts">
  import { visteDeler } from '#kjerne/innganger/blankett.ts';
  import type { Avsnitt, Blankettramme, Referansefelt } from '#kjerne/typer.ts';
  import Blankettdel from './Blankettdel.svelte';
  import Samlettekst from './Samlettekst.svelte';
  import Utkaststempel from './Utkaststempel.svelte';
  import { GODKJENNINGEN } from './tekster';

  let {
    ramme,
    tittel,
    avsnitt,
    utkast = false,
    datoSettes = utkast,
    tilGodkjenning = false,
    dato,
  }: {
    ramme: Blankettramme;
    tittel: string;
    avsnitt: Pick<Avsnitt, 'overskrift' | 'oppbygning'>[];
    utkast?: boolean;
    /** Brevet er ikke sendt, eller det er ikke kjent om det er sendt, så `dato` står i stedet for datoen i `ramme`. */
    datoSettes?: boolean;
    /** Underskriften settes ved godkjenningen. Hos godkjenneren er brevet ikke et `utkast` og har dagens dato (U-5 i BF-56). */
    tilGodkjenning?: boolean;
    /** Teksten i datofeltet med `datoSettes`. Et sendt brev har sin egen i `ramme`. */
    dato: string;
  } = $props();

  // Datoen settes ved sendingen, så utkastet viser ikke datoen brevkontrollen ble laget.
  const datofeltet = $derived(datoSettes ? { ...ramme.dato, verdier: [dato] } : ramme.dato);
</script>

{#snippet feltet(f: Referansefelt, felt: string)}
  <div class={felt}>
    <dt>{f.etikett}</dt>
    {#each f.verdier as v, i (i)}<dd><Samlettekst tekst={v} deles /></dd>{/each}
  </div>
{/snippet}

{#snippet listen(f: Referansefelt)}
  <div class="fordeling">
    <p class="ledetekst">{f.etikett}</p>
    <ul aria-label={f.etikett}>
      {#each f.verdier as v, i (i)}<li>{v}</li>{/each}
    </ul>
  </div>
{/snippet}

<div class="blankett">
  <header>
    {#if utkast || tilGodkjenning}<div class="stempel">
        <Utkaststempel tekst={tilGodkjenning && !utkast ? GODKJENNINGEN.stempel : undefined} />
      </div>{/if}
    {#if ramme.prosjekt !== null || ramme.kontrakt !== null}
      <p class="prosjekt">
        {#if ramme.prosjekt !== null}<b>{ramme.prosjekt}</b>{/if}
        {#if ramme.kontrakt !== null}<span>{ramme.kontrakt}</span>{/if}
      </p>
    {/if}
    <div class="topp">
      <h2><Samlettekst tekst={tittel} deles /></h2>
      {#if ramme.merknad !== null}<p>{ramme.merknad}</p>{/if}
    </div>
    <dl class="hodefelt">
      {@render feltet(ramme.sak, 'sak')}
      {@render feltet(ramme.brev, 'brevet')}
      {@render feltet(datofeltet, 'dato')}
      {@render feltet(ramme.fra, 'fra')}
      {@render feltet(ramme.til, 'til')}
      {#each ramme.viser_til as v, i (i)}
        <div class="viser-til">
          <dt>{v.etikett}</dt>
          {#each v.linjer as linje, j (j)}
            <dd>
              {#each linje as l, k (k)}<Samlettekst
                  tekst={l.art === 'delhenvisning' ? String(l.del) : l.tekst}
                  deles
                />{/each}
            </dd>
          {/each}
        </div>
      {/each}
    </dl>
  </header>
  <div data-testid="laast-tekst">
    {#each visteDeler(avsnitt) as del, i (i)}
      <Blankettdel overskrift={del.overskrift} blankett={del.blankett} />
    {/each}
  </div>
  <section class="underskrift">
    <h3>{ramme.underskrift.overskrift}</h3>
    <div class="navnene">
      {#each ramme.underskrift.navn as n, i (i)}
        <p>
          {#if n.etikett !== null}<span class="ledetekst">{n.etikett}</span>{/if}
          {#if tilGodkjenning && i === ramme.underskrift.navn.length - 1}
            <span class="settes">{GODKJENNINGEN.settes}</span>
          {:else}
            <b>{n.navn}</b>
            {#if n.stilling !== null}<span>{n.stilling}</span>{/if}
          {/if}
          {#if n.telefon !== null}<span><Samlettekst tekst={n.telefon} deles /></span>{/if}
        </p>
      {/each}
    </div>
    {#if ramme.underskrift.bekreftelse !== null && !tilGodkjenning}
      <p class="bekreftelse">{ramme.underskrift.bekreftelse}</p>
    {/if}
  </section>
  {#if ramme.vedlegg}{@render listen(ramme.vedlegg)}{/if}
  {#if ramme.kopi}{@render listen(ramme.kopi)}{/if}
  <footer>
    {#each ramme.bunntekst as linje, i (i)}
      {#if i === ramme.bunntekst.length - 1}<b>{linje}</b>{:else}<span>{linje}</span>{/if}
    {/each}
  </footer>
</div>

<style>
  .blankett {
    container-type: inline-size;
    color: var(--blankett-strek);
    font-family: var(--font-brev);
    font-size: 11pt;
    line-height: 1.36;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  b,
  h2,
  h3 {
    font-weight: 600;
  }
  .stempel {
    display: flex;
    justify-content: flex-end;
    margin-bottom: var(--spacing-2);
  }
  .prosjekt,
  footer {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 14px;
  }
  .prosjekt {
    margin-bottom: var(--spacing-3);
    padding-bottom: 6px;
    border-bottom: 2px solid var(--blankett-strek);
  }
  .prosjekt span {
    font-size: calc(10em / 11);
  }
  .topp {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--spacing-3);
    margin-bottom: 14px;
  }
  h2 {
    font-size: calc(17em / 11);
    line-height: 1.2;
  }
  .topp p {
    flex: none;
    color: var(--blankett-dempet);
    font-size: calc(9em / 11);
  }
  .hodefelt {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    margin-bottom: var(--spacing-3);
    border: 1.5px solid var(--blankett-strek);
  }
  .hodefelt > div {
    padding: 5px 9px 6px;
  }
  .hodefelt :is(.brevet, .dato, .til) {
    border-left: 1px solid var(--blankett-strek);
  }
  .hodefelt :is(.fra, .til, .viser-til) {
    border-top: 1px solid var(--blankett-strek);
  }
  .sak,
  .fra,
  .til {
    grid-column: span 6;
  }
  .brevet,
  .dato {
    grid-column: span 3;
  }
  .viser-til {
    grid-column: 1 / -1;
  }
  dt,
  .ledetekst {
    display: block;
    color: var(--blankett-dempet);
    font-size: calc(9em / 11);
    font-weight: 500;
  }
  .underskrift {
    margin: 18px 0 14px;
    padding-top: var(--spacing-2);
    border-top: 2px solid var(--blankett-strek);
  }
  .navnene {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--spacing-4);
    margin-top: 7px;
  }
  .navnene > p > :is(b, span) {
    display: block;
  }
  .navnene > p > span:not(.ledetekst) {
    font-size: calc(10em / 11);
  }
  .navnene .settes {
    color: var(--blankett-dempet);
  }
  .bekreftelse {
    margin-top: 7px;
    font-size: calc(9.5em / 11);
    font-style: italic;
  }
  .fordeling {
    display: grid;
    grid-template-columns: 6em 1fr;
    padding-bottom: 6px;
  }
  .fordeling li {
    display: inline;
  }
  .fordeling li:not(:last-child)::after {
    content: ' · ';
  }
  footer {
    margin-top: 10px;
    padding-top: 7px;
    border-top: 1px solid var(--blankett-dempet);
    color: var(--blankett-dempet);
    font-size: calc(8.5em / 11);
  }
  footer b {
    color: var(--blankett-strek);
  }
  @container (max-width: 560px) {
    .topp {
      display: block;
    }
    .topp p {
      margin-top: 4px;
    }
    .hodefelt > div {
      padding: 5px;
    }
    .sak {
      grid-column: 1 / -1;
    }
    .brevet,
    .dato {
      grid-column: span 6;
      border-top: 1px solid var(--blankett-strek);
    }
    .hodefelt .brevet {
      border-left: 0;
    }
  }
  @container (max-width: 260px) {
    .hodefelt > :is(.brevet, .dato, .fra, .til) {
      grid-column: 1 / -1;
      border-left: 0;
    }
    .hodefelt > div + div {
      border-top: 1px solid var(--blankett-strek);
    }
  }
</style>
