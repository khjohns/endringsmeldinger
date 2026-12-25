<!-- Saken i prøven (#3498): utfallet for hver kravpost, brevene og dokumentene. -->
<script lang="ts">
  import { kroner } from '#kjerne/frosset/tekst.ts';
  import { foerst, vederlaget } from '#kjerne/proeve/utfall.ts';
  import type { OmVederlaget, Ingenting } from '#kjerne/proeve/format.ts';
  import Arbeidsflate from '#lib/components/varden/Arbeidsflate.svelte';
  import Brev from '#lib/components/varden/Brev.svelte';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import Spoersmaal from '#lib/components/varden/Spoersmaal.svelte';
  import { dato } from '#lib/components/varden/tekster/index.ts';
  import type { Proevesak } from './sak.svelte';

  let { sak, handlinger }: { sak: Proevesak; handlinger: { tekst: string; utfoer: () => void }[] } =
    $props();

  const s = $derived(sak.saken.stilling.vederlag);
  const utfall = $derived(vederlaget(sak.saken.stilling));
  const tall = (g: OmVederlaget | Ingenting) => ('beloep' in g ? g.beloep : 0);
  const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
  let valgt = $state<string | null>(null);
  const brevet = $derived(sak.saken.brev.find((b) => b.id === valgt) ?? sak.saken.brev.at(-1));
  const rader = $derived(
    (s.krav?.poster ?? []).map((p) => {
      const t = s.svar?.poster.find((x) => x.post === p.id);
      const e = utfall.sammenfall ? utfall.poster.find((x) => x.post === p.id) : undefined;
      return {
        p,
        krevd: p.oppgjoersform === 'tilbud' ? p.beloep : 0,
        godkjent: t ? tall(foerst(t)) : null,
        ellers: t?.ledd ? tall(t.ellers) : null,
        enige: e ? tall(e.enige_om) : null,
      };
    })
  );
  const ART = {
    varsel: 'varsel',
    krav: 'krav',
    svar: 'svar',
    godtakelse: 'godtakelse',
    annet: 'dokument',
  };
</script>

<Arbeidsflate sporlesing leser>
  {#snippet hoved()}
    <h1>Vederlagsjustering</h1>
    <p class="status">
      {#if utfall.sammenfall}
        {utfall.grunn === 'godtatt'
          ? 'Totalentreprenøren har godtatt byggherrens svar.'
          : 'Byggherren har godkjent hele kravet.'}
      {:else if s.svar}Byggherren har svart. Totalentreprenøren har ikke godtatt svaret i et brev.
      {:else if s.krav}Byggherren har ikke svart på kravet.
      {:else}Totalentreprenøren har varslet, men ikke sendt krav.{/if}
    </p>
    {#if handlinger.length}
      <div class="handlinger">
        {#each handlinger as h, i (h.tekst)}
          <Knapp variant={i === 0 ? 'primaer' : 'sekundaer'} onclick={h.utfoer}>{h.tekst}</Knapp>
        {/each}
      </div>
    {/if}
    {#if rader.length}
      <Spoersmaal id="utfallet" tittel="Kravet og svaret">
        <table>
          <thead>
            <tr>
              <th scope="col">Kravpost</th>
              <th scope="col">Krevd</th>
              <th scope="col">Godkjent</th>
              {#if utfall.sammenfall}<th scope="col">Enige om</th>{/if}
            </tr>
          </thead>
          <tbody>
            {#each rader as r (r.p.id)}
              <tr>
                <th scope="row">{r.p.betegnelse} {r.p.beskrivelse}</th>
                <td>{kroner(r.krevd)}</td>
                <td>
                  {r.godkjent === null ? '–' : kroner(r.godkjent)}
                  {#if r.ellers !== null && !utfall.sammenfall}
                    <span class="ellers">
                      {kroner(r.ellers)} hvis innsigelsen ikke fører frem
                    </span>
                  {/if}
                </td>
                {#if r.enige !== null}<td class="enige">{kroner(r.enige)}</td>{/if}
              </tr>
            {/each}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Sum</th>
              <td>{kroner(sum(rader.map((r) => r.krevd)))}</td>
              <td>{s.svar ? kroner(sum(rader.map((r) => r.godkjent ?? 0))) : '–'}</td>
              {#if utfall.sammenfall}<td class="enige">{kroner(utfall.sum)}</td>{/if}
            </tr>
          </tfoot>
        </table>
      </Spoersmaal>
    {/if}
    <Spoersmaal id="brevene" tittel="Brevene og dokumentene">
      <ol>
        {#each [...sak.saken.hendelser].reverse() as h (h.id)}
          <li>
            {#if h.type === 'brev'}
              <Knapp
                variant="lenke"
                iFlukt
                aria-pressed={brevet?.id === h.id}
                onclick={() => (valgt = h.id)}>{h.frosset.traadtittel}</Knapp
              >
              <span class="linje"
                >Brev {h.frosset.brevnummer} fra {h.part === 'TE'
                  ? 'totalentreprenøren'
                  : 'byggherren'}, {dato(h.dato)}</span
              >
            {:else}
              <span class="dokument"
                >E-post med {h.innhold.map((i) => ART[i.art]).join(' og ')} fra {h.innhold[0]
                  .avsender === 'TE'
                  ? 'totalentreprenøren'
                  : 'byggherren'}, {dato(h.sendt)}</span
              >
              <span class="linje"
                >Lagt til {dato(h.dato)}. Ikke sendt som brev, og endrer ikke utfallet.</span
              >
            {/if}
          </li>
        {/each}
      </ol>
    </Spoersmaal>
  {/snippet}
  {#snippet hoeyre()}
    {#if brevet}
      <Brev
        avsender={brevet.part}
        brevhode={brevet.frosset.brevhode}
        merking={brevet.frosset.merking}
        blankettramme={brevet.frosset.blankettramme}
        dato={dato(brevet.dato)}
        tittel={brevet.frosset.brevtittel}
        avsnitt={brevet.frosset.brevtekst}
      />
    {/if}
  {/snippet}
</Arbeidsflate>

<style>
  h1 {
    font-size: 27px;
    font-weight: 700;
  }
  .status {
    color: var(--ink-2);
    font-size: 14px;
  }
  .handlinger {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-3);
    padding: var(--spacing-4) 0 var(--spacing-2);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }
  th,
  td {
    padding: var(--spacing-2) 0;
    border-bottom: var(--rule-subtle);
    text-align: left;
    vertical-align: top;
    font-weight: 400;
  }
  td,
  thead th:not(:first-child) {
    padding-left: var(--spacing-4);
    text-align: right;
  }
  thead th,
  tfoot th,
  tfoot td,
  .enige {
    font-weight: 600;
  }
  .ellers,
  .linje {
    display: block;
    color: var(--ink-3);
    font-size: 13px;
  }
  ol {
    display: grid;
    gap: var(--spacing-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .dokument {
    font-weight: 500;
  }
</style>
