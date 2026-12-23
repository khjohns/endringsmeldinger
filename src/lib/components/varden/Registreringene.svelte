<!--
  Registreringene av korrespondanse lagt til, i høyre kolonne ved brevtråden og i raden under
  1181 px (U-16 i BF-49, prototypen `brevtraaden-registrert.html`): det sidene oppga om sendingen,
  vedleggene per registrering med leveringen ved filen, og rettingene ved det de retter. Arket har
  ikke brevhode, så det ikke ligner et sendt brev.
-->
<script lang="ts">
  import { File } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import Knapp from './Knapp.svelte';
  import Melding from './Melding.svelte';
  import Rettingslinjer from './Rettingslinjer.svelte';
  import {
    registreringene,
    type Brevet,
    type Brevref,
    type Datolinjene,
    type Leveringen,
  } from './lesing';
  import { LEGG_TIL, LEVERINGEN, REGISTRERT, TRAADEN } from './tekster';

  let {
    brev,
    dokumentasjon = false,
    vedleggslevering = new Map(),
    datoene = new Map(),
    rettbare = [],
    onrett,
    egen,
    onpaanytt,
    sammeDag = [],
    iRaden = false,
    oeverst,
  }: {
    /** Det siden viser først ved et brev, som beløpet i et krav og varselet i et eldre krav (U-15). */
    oeverst?: Snippet<[Brevet]>;
    brev: Brevet;
    /** Under 1181 px står registreringene i raden, som alt har kategorien, typen og tittelen. */
    iRaden?: boolean;
    /** Korrespondansen står som dokumentasjon (OV-U19). */
    dokumentasjon?: boolean;
    vedleggslevering?: ReadonlyMap<string, Leveringen>;
    /** Datoene for varslene og kravene lagt til, og rettingene av dem, per registrering (`datolinjene`). */
    datoene?: ReadonlyMap<string, Datolinjene>;
    rettbare?: readonly string[];
    onrett?: (gjelder: string) => void;
    /** Egen registrering parten kan rette (U-12 i BF-49, OV-U133). */
    egen?: Brevet;
    onpaanytt?: (b: Brevet) => void;
    /** Brevene kjernen har sammenliknet med et brev sendt samme dag (`sendtSammeDag`, OV-U104). */
    sammeDag?: readonly Brevref[];
  } = $props();

  const alle = $derived(registreringene(brev));
  const sendt = $derived(REGISTRERT.sendtRadene(alle));
  const antall = $derived(alle.reduce((n, r) => n + r.vedlegg.length, 0));
  const stansede = $derived(
    alle.flatMap((r) => r.vedlegg).filter((v) => vedleggslevering.get(v.vedlegg_id)?.stanset).length
  );
  const kategori = $derived(
    dokumentasjon ? TRAADEN.dokumentasjon : LEGG_TIL.merke[brev.kategori ?? 'dokumentasjon']
  );
  const flereSider = $derived(new Set(alle.map((r) => r.lagtTilAv)).size > 1);
</script>

<article class="registreringene" class:iRaden>
  {#if !iRaden}
    <p class="stempel">{REGISTRERT.stempel}</p>
    <p class="type">{kategori} · {REGISTRERT.typen(brev)}</p>
    <h3>{TRAADEN.hva(brev)}</h3>
  {/if}
  <p class="lagt-til">
    {#if flereSider}<span class="begge" aria-hidden="true"></span>{/if}{REGISTRERT.lagtTil(
      alle,
      brev.sammeOppgittAv
    )}
  </p>
  {#if brev.ikkeFyltUt && !brev.rettetAv && !iRaden}<p class="merke">{LEGG_TIL.ikkeFyltUt}</p>{/if}

  {#if oeverst}<div class="oeverst">{@render oeverst(brev)}</div>{/if}

  <section>
    <h4>{REGISTRERT.sendtTittel}</h4>
    {#if sendt.om}<p class="om">{sendt.om}</p>{/if}
    <dl>
      {#each sendt.rader as rad (rad.id ?? '')}
        <div class="par">
          <dt>{rad.navn}</dt>
          <dd class:ulikt={sendt.rader.length > 1 && !!rad.verdi} class:tom={!rad.verdi}>
            {rad.verdi ?? REGISTRERT.ikkeOppgitt}
          </dd>
        </div>
      {/each}
    </dl>
    {#each alle as r (r.id)}
      {#if datoene.has(r.id)}
        <div class="datoene">
          <Rettingslinjer linjene={datoene.get(r.id)!} {rettbare} {onrett} />
        </div>
      {/if}
    {/each}
  </section>

  <section>
    <h4>
      {#if antall}{REGISTRERT.vedlegg}
        <span class="antall">{antall}</span>{:else}{REGISTRERT.registreringene}{/if}
    </h4>
    {#each alle as r (r.id)}
      <div class="gruppe" data-registrering={r.id}>
        <p class="gruppehode">
          <b>{REGISTRERT.siden(r.lagtTilAv)}</b>
          <span>{REGISTRERT.lagtTilDag(r.registrert)}</span>
          {#if egen?.id === r.id && onpaanytt}
            <Knapp
              variant="lenke"
              kompakt
              aria-label={REGISTRERT.rettNavn(egen.beskrivelse ?? '')}
              onclick={() => onpaanytt(egen)}>{REGISTRERT.rett}</Knapp
            >
          {/if}
        </p>
        {#if r.retter}<p class="retter">{REGISTRERT.retterLang(r.retter)}</p>{/if}
        {#if r.vedlegg.length}
          <ul aria-label={REGISTRERT.vedleggeneLagtTilAv(r.lagtTilAv)}>
            {#each r.vedlegg as fil, k (k)}
              {@const l = vedleggslevering.get(fil.vedlegg_id)}
              <li>
                <File size={16} aria-hidden="true" /><span class="navn">{fil.filnavn}</span>
                {#if l?.levert === null}
                  <span class="levering">{TRAADEN.vedleggetIkkeLevert(l.stanset)}</span>
                {/if}
              </li>
            {/each}
          </ul>
        {:else}
          <p class="retter">{REGISTRERT.ingenVedlegg}</p>
        {/if}
      </div>
    {/each}
  </section>

  {#if brev.rettetAv}<p class="om erstattet">{REGISTRERT.erstattet(brev.rettetAv)}</p>{/if}
  {#if stansede}
    <div class="melding">
      <Melding art="info" ikon levende={false} data-stanset>
        <strong>{LEVERINGEN.stanset}</strong>
        <p>{REGISTRERT.stanset(stansede, antall)}</p>
      </Melding>
    </div>
  {/if}
  {#if sammeDag.length}
    <div class="melding">
      <Melding art="info" levende={false} underStatus={Boolean(stansede)}
        >{LEGG_TIL.sammeDag(sammeDag)}</Melding
      >
    </div>
  {/if}
</article>

<style>
  .registreringene {
    padding: var(--spacing-8) var(--spacing-10);
    background: var(--surface);
    font-family: var(--font-sans);
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink);
  }
  .stempel {
    float: right;
    margin-left: var(--spacing-3);
    padding: 2px var(--spacing-2);
    border: 1px solid var(--rule-strong-color);
    border-radius: var(--r-merke);
    font-size: 12px;
    color: var(--ink-3);
  }
  .type {
    font-size: 12px;
    color: var(--ink-3);
  }
  h3 {
    margin-top: 2px;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .lagt-til,
  .om,
  .retter {
    color: var(--ink-2);
  }
  .lagt-til {
    margin-top: var(--spacing-1);
  }
  /* Lagt til av begge sider: halvt åpen og halvt fylt, som ringen i raden. */
  .begge {
    display: inline-block;
    width: 16px;
    height: 16px;
    margin-right: var(--spacing-2);
    vertical-align: -3px;
    border: 1.5px solid var(--brand);
    border-radius: 50%;
    background: linear-gradient(90deg, var(--surface) 50%, var(--brand) 50%);
  }
  .merke {
    display: inline-block;
    margin-top: var(--spacing-2);
    padding: 1px var(--spacing-2);
    border: 1px solid var(--rule-strong-color);
    border-radius: var(--r-merke);
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-2);
  }
  section {
    margin-top: var(--spacing-6);
  }
  .oeverst:not(:empty) {
    margin-top: var(--spacing-3);
    font-variant-numeric: tabular-nums;
  }
  .iRaden .lagt-til {
    margin-top: 0;
  }
  .iRaden section {
    margin-top: var(--spacing-4);
  }
  h4 {
    font-size: 14px;
    font-weight: 600;
  }
  .antall {
    font-weight: 400;
    color: var(--ink-3);
  }
  dl {
    margin-top: var(--spacing-2);
  }
  .par {
    display: grid;
    grid-template-columns: 14rem minmax(0, 1fr);
    gap: 0 var(--spacing-4);
    padding: var(--spacing-2) 0;
    border-top: var(--rule-subtle);
  }
  dt {
    color: var(--ink-2);
  }
  dd {
    font-variant-numeric: tabular-nums;
  }
  dd.ulikt {
    font-weight: 600;
  }
  dd.tom {
    color: var(--ink-2);
  }
  .datoene {
    padding-top: var(--spacing-2);
    border-top: var(--rule-subtle);
  }
  .gruppe {
    margin-top: var(--spacing-2);
    padding-top: var(--spacing-2);
    border-top: var(--rule);
  }
  .gruppehode {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--spacing-3);
  }
  .gruppehode b {
    margin-right: auto;
    font-weight: 600;
  }
  .gruppehode span,
  .retter {
    font-size: 12px;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }
  .gruppe > .retter {
    padding: var(--spacing-1) 0;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: grid;
    grid-template-columns: 16px minmax(0, 1fr);
    gap: 0 var(--spacing-2);
    padding: var(--spacing-2) 0;
    overflow-wrap: anywhere;
  }
  li + li {
    border-top: var(--rule-subtle);
  }
  li :global(svg) {
    margin-top: 3px;
    color: var(--ink-3);
  }
  .levering {
    grid-column: 2;
    font-size: 12px;
    color: var(--ink-2);
  }
  .erstattet,
  .melding {
    margin-top: var(--spacing-5);
  }
  .melding + .melding {
    margin-top: var(--spacing-2);
  }
  @media (max-width: 560px) {
    .registreringene {
      padding: var(--spacing-4);
    }
    .par {
      grid-template-columns: 1fr;
    }
  }
</style>
