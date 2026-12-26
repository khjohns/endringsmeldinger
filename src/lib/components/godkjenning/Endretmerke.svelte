<!-- Merket når brevet krever en annen fullmakt enn før (U-27 i BF-56). -->
<script lang="ts">
  import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';
</script>

<span>{T.endret}</span>

<style>
  span {
    padding: 1px var(--spacing-2);
    border-radius: var(--r-merke);
    background: var(--brand-bg);
    color: var(--brand);
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
  }
</style>
