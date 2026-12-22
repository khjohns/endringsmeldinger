<script lang="ts">
  /** Brukerforløpene som kan kjøres i demoruta (#1330), fra startjournalene. */
  import { resolve } from '$app/paths';
  import { FORLOEP } from '#lib/kjernesak/demosak.ts';
  import { SAKEN } from '#lib/components/varden/tekster/index.ts';
</script>

<svelte:head><title>Brukerforløp — demo</title></svelte:head>

<main class="termino oversikt">
  <div class="innhold">
    <p class="demomerke">{SAKEN.prototype}</p>
    <h1>Brukerforløp</h1>
    <p class="merknad">Forløpene kjøres mot en journal i minnet i nettleseren. Ingenting sendes.</p>
    <ul class="forloep">
      <li>
        <a href={resolve('/demo/[forlop]', { forlop: 'BF-05' }) + '?varsler&brukertest'}>
          <span class="id">BF-05</span>
          <span class="tekst"
            ><span class="tittel">Ny sak med varsler</span>
            <span class="historie"
              >Prøv å sende flere varsler i samme brev som påberopelsen. Sendingen er simulert.</span
            ></span
          >
        </a>
      </li>
      <li>
        <a
          href={resolve('/demo/[forlop]', { forlop: 'BF-51' }) +
            '?punkt=sporene-er-tomme&varsler&brukertest'}
        >
          <span class="id">BF-51</span>
          <span class="tekst"
            ><span class="tittel">Krav med varsler gitt før</span>
            <span class="historie"
              >Prøv å si at et varsel er gitt før uten å forlate kravet. Sendingen er simulert.</span
            ></span
          >
        </a>
      </li>
      <li>
        <a href={resolve('/demo/rapport')}>
          <span class="id">BF-53</span>
          <span class="tekst"
            ><span class="tittel">Rapporten for prosjektet</span>
            <span class="historie"
              >Undersøk summene og sakene i et eksempelprosjekt, og åpne en sak fra rapporten.</span
            ></span
          >
        </a>
      </li>
      {#each FORLOEP as f (f.id)}
        <li>
          <a href={resolve('/demo/[forlop]', { forlop: f.id })}>
            <span class="id">{f.id}</span>
            <span class="tekst">
              <span class="tittel">{f.tittel}</span>
              <span class="historie">{f.brukerhistorie}</span>
            </span>
          </a>
        </li>
      {/each}
    </ul>
  </div>
</main>

<style>
  .oversikt {
    min-height: 100dvh;
    box-sizing: border-box;
    padding: var(--spacing-10) var(--spacing-4);
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
  }
  .innhold {
    max-width: var(--varden-ark);
    margin: 0 auto;
  }
  .demomerke {
    font-size: 12px;
    color: var(--ink-3);
    margin-bottom: var(--spacing-4);
  }
  h1 {
    font-size: 24px;
    font-weight: 700;
    letter-spacing: var(--sperring-24);
    margin-bottom: var(--spacing-2);
  }
  .merknad {
    font-size: 14px;
    color: var(--ink-2);
    margin-bottom: var(--spacing-6);
  }
  .forloep {
    list-style: none;
    margin: 0;
    padding: 0;
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
    overflow: hidden;
  }
  .forloep li + li {
    border-top: var(--rule-subtle);
  }
  .forloep a {
    display: grid;
    grid-template-columns: 72px 1fr;
    gap: var(--spacing-4);
    padding: var(--spacing-4) var(--spacing-5);
    color: var(--ink);
    text-decoration: none;
  }
  .forloep a:hover {
    background: var(--surface-warm);
  }
  .forloep a:hover .tittel {
    text-decoration: underline;
  }
  .forloep a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: -2px;
  }
  .id {
    font-size: 12px;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
    padding-top: var(--spacing-1);
  }
  .tittel {
    display: block;
    font-size: 16px;
    font-weight: 600;
  }
  .historie {
    display: block;
    font-size: 14px;
    color: var(--ink-2);
    margin-top: var(--spacing-1);
  }
  @media (max-width: 559px) {
    .forloep a {
      grid-template-columns: 1fr;
      gap: var(--spacing-1);
    }
  }
</style>
