<!-- Hele siden når prosjektet, innloggingen eller siden selv ikke kan åpnes (system.md, «Meldingene har tre former»). -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import Topplinje from '#lib/components/toppen/Topplinje.svelte';
  import Lastefeil from './Lastefeil.svelte';

  let {
    bruker = null,
    ...feilen
  }: {
    bruker?: ComponentProps<typeof Topplinje>['bruker'];
  } & Pick<ComponentProps<typeof Lastefeil>, 'tittel' | 'forklaring' | 'onproevIgjen' | 'lenke'> =
    $props();
</script>

<svelte:head><title>{feilen.tittel} – Termino</title></svelte:head>

<div class="termino side">
  <Topplinje {bruker} />
  <main>
    <div class="ark"><Lastefeil {...feilen} nivaa={1} /></div>
  </main>
</div>

<style>
  .side {
    /* Arket står under merket i topplinja (system.md, «Én venstreakse i arbeidet»). */
    --topplinje-kant: clamp(16px, 4vw, 72px);
    min-height: 100dvh;
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 14px;
  }
  main {
    padding: var(--spacing-8) var(--topplinje-kant);
  }
  .ark {
    max-width: var(--varden-ark);
  }
  @media (max-width: 560px) {
    main {
      padding-block: var(--spacing-5);
    }
  }
</style>
