<!--
  Fanene «Saker» og «Rapport» rett under topplinja, på sakslisten og rapporten (U-1 i BF-53). De er
  lenker til hver sin side, og streken viser hvor leseren er. Saken har dem ikke.
-->
<script lang="ts">
  import { RAPPORTEN, SAKSLISTE } from './tekster';

  let {
    fane,
    saksliste,
    rapport,
  }: {
    /** Siden leseren er på. */
    fane: 'saker' | 'rapport';
    /** Kalleren gir lenkene løst. */
    saksliste: string;
    rapport: string;
  } = $props();

  const FANENE = $derived([
    { id: 'saker', navn: SAKSLISTE.saker, href: saksliste },
    { id: 'rapport', navn: RAPPORTEN.rapport, href: rapport },
  ]);
</script>

<nav class="prosjektfaner" aria-label={RAPPORTEN.prosjektet}>
  {#each FANENE as f (f.id)}
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
    <a href={f.href} aria-current={f.id === fane ? 'page' : undefined}
      ><span class="navn" data-tekst={f.navn}>{f.navn}</span></a
    >
  {/each}
</nav>

<style>
  .prosjektfaner {
    display: flex;
    gap: var(--spacing-6);
    padding: 0 var(--topplinje-kant, clamp(20px, 4vw, 72px));
    background: var(--surface);
    border-bottom: var(--rule);
    font-size: 14px;
  }
  a {
    display: flex;
    align-items: center;
    height: 44px;
    /* Streken ligger på skillelinja under fanene (system.md, #2992). */
    margin-bottom: -1px;
    border-bottom: 3px solid transparent;
    color: var(--ink-2);
    font-weight: 500;
    text-decoration: none;
  }
  a:hover {
    color: var(--ink);
  }
  a[aria-current] {
    border-bottom-color: var(--brand);
    color: var(--ink);
    font-weight: 600;
  }
  a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: -2px;
  }
  /* Fanen setter av bredden til den fete skriften, så den ikke flytter seg (system.md). */
  .navn {
    display: inline-grid;
  }
  .navn::after {
    content: attr(data-tekst);
    height: 0;
    visibility: hidden;
    overflow: hidden;
    font-weight: 600;
  }
  @media (max-width: 600px) {
    .prosjektfaner {
      padding: 0 var(--topplinje-kant, var(--spacing-4));
    }
  }
</style>
