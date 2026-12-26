<!-- Alle brevene i saken, med brevene om det samme kravet først (U-6 i BF-56). -->
<script lang="ts">
  import type { Brevet } from '#lib/components/varden/lesing.ts';
  import {
    brevrefStor,
    brevtittel,
    dato,
    GODKJENNINGEN as T,
  } from '#lib/components/varden/tekster/index.ts';

  let {
    sammeKrav,
    andre,
    onles,
  }: { sammeKrav: Brevet[]; andre: Brevet[]; onles: (b: Brevet) => void } = $props();
  const gruppene = $derived(
    [
      { navn: T.sammeKrav, brev: sammeKrav },
      { navn: T.andreBrev, brev: andre },
    ].filter((g) => g.brev.length)
  );
</script>

<div class="lista">
  {#each gruppene as g (g.navn)}
    <h3>{g.navn}</h3>
    <ol>
      {#each g.brev as b (b.id)}
        <li>
          <span class="ring" data-part={b.avsender} aria-hidden="true">{b.avsender}</span>
          <div>
            <p class="linje">
              <b>{brevrefStor(b)}</b> <span>{dato(b.sendt ?? b.registrert)}</span>
            </p>
            <button type="button" onclick={() => onles(b)}>{brevtittel(b)}</button>
          </div>
        </li>
      {/each}
    </ol>
  {/each}
</div>

<style>
  .lista {
    padding: var(--spacing-5) var(--spacing-6);
    border: var(--rule);
    border-radius: var(--r-kort);
    background: var(--surface);
  }
  h3 {
    padding-bottom: var(--spacing-2);
    font-size: 16px;
    font-weight: 600;
  }
  ol + h3 {
    margin-top: var(--spacing-6);
  }
  ol {
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 32px minmax(0, 1fr);
    gap: var(--spacing-3);
    padding-block: var(--spacing-3);
    border-top: var(--rule);
  }
  .ring {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border: 1px solid var(--ink-3);
    border-radius: 50%;
    color: var(--ink-2);
    font-size: 11px;
    font-weight: 600;
  }
  .linje {
    color: var(--ink-3);
    font-size: 14px;
  }
  .linje b {
    color: var(--ink);
    font-weight: 600;
  }
  button {
    min-height: 24px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 15px;
    font-weight: 500;
    text-align: start;
    text-decoration: underline;
    text-underline-offset: 4px;
    overflow-wrap: anywhere;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
</style>
