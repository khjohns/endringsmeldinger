<!--
  Det totalentreprenøren har endret i posten siden byggherren begynte på svaret, rett over valgene som må
  tas på nytt (U-9 i BF-55, #3465).
-->
<script lang="ts">
  import type { Endretpost } from './oppdatertsvar';
  import { ENDRET_KRAV } from './tekster';

  let { endringene, post }: { endringene: readonly Endretpost[]; post: string | null } = $props();
  const endret = $derived(endringene.find((x) => x.post === post));
</script>

{#if endret}
  <p class="endret">{ENDRET_KRAV(endret)}</p>
{/if}

<style>
  .endret {
    margin: 0;
  }
</style>
