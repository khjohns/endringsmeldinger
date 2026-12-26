<!-- Raden øverst i kortet på prosjektvelgeren og sakslisten når brev venter på den innloggede (U-2 i BF-56). -->
<script lang="ts">
  import { ArrowRight } from 'lucide-svelte';
  import { resolve } from '$app/paths';
  import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';
  import { tilGodkjenning } from '#lib/components/toppen/tilgodkjenning.svelte.ts';

  const brev = $derived(tilGodkjenning.koen?.godkjenninger ?? []);
</script>

{#if brev.length}
  <a class="venterad" href={resolve('/godkjenninger')}>
    <span class="tekst">
      <b>{T.venterPaaDeg(brev.length)}</b>
      <span class="under">{T.eldste(brev[0].lagt_fram)}</span>
    </span>
    <span class="videre">{T.seBrevene} <ArrowRight size={16} aria-hidden="true" /></span>
  </a>
{/if}

<style>
  .venterad {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-1) var(--spacing-6);
    padding: var(--spacing-4) var(--venterad-kant, var(--spacing-6));
    border-bottom: var(--rule);
    background: var(--brand-bg);
    color: var(--ink);
    font-size: 15px;
    text-decoration: none;
  }
  .venterad:hover .videre {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .venterad:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: -2px;
  }
  b {
    font-weight: 600;
  }
  .tekst {
    display: grid;
  }
  .under {
    color: var(--ink-2);
    font-size: 14px;
  }
  .videre {
    display: inline-flex;
    align-items: center;
    gap: var(--spacing-2);
    color: var(--brand);
    font-size: 14px;
    font-weight: 500;
  }
</style>
