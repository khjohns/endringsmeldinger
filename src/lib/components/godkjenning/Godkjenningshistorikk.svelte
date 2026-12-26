<!-- Hva som har skjedd med brevene som er lagt fram til godkjenning i saken (U-26 i BF-56). -->
<script lang="ts">
  import type { Sakspakke } from '#lib/api/godkjenning.ts';
  import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';
  import { historikken } from './pakkene.ts';

  let { pakker }: { pakker: readonly Sakspakke[] } = $props();
  const uid = $props.id();
  const brevene = $derived(historikken(pakker));
</script>

{#if brevene.length}
  <section aria-labelledby={`${uid}-tittel`}>
    <h3 id={`${uid}-tittel`}>{T.godkjenningen}</h3>
    <p class="dempet">{T.bareTeamet}</p>
    {#each brevene as b (b.id)}
      {#if brevene.length > 1}<h4>{b.tittel}</h4>{/if}
      <ol>
        {#each b.rader as r, i (i)}
          <li>
            <time datetime={r.tidspunkt}>{T.tidspunkt(r.tidspunkt)}</time>
            <div>
              <p>{r.tekst}</p>
              {#if r.kommentar}<blockquote>{T.sitat(r.kommentar)}</blockquote>{/if}
            </div>
          </li>
        {/each}
      </ol>
    {/each}
  </section>
{/if}

<style>
  section {
    margin-top: var(--spacing-8);
    font-size: 14px;
  }
  h3 {
    font-size: 18px;
    font-weight: 700;
  }
  h4 {
    margin-top: var(--spacing-4);
    font-size: 14px;
    font-weight: 600;
  }
  .dempet,
  time {
    color: var(--ink-3);
  }
  ol {
    margin-top: var(--spacing-3);
    border-top: var(--rule);
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr);
    gap: 2px var(--spacing-4);
    padding: var(--spacing-3) 0;
    border-bottom: var(--rule);
  }
  blockquote {
    margin-top: 2px;
    color: var(--ink-2);
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  @media (max-width: 600px) {
    li {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
