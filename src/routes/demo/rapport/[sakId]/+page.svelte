<script lang="ts">
  /**
   * En sak i eksempelprosjektet for rapporten (#3101), som i et forløp med flere saker (#3057).
   * «Saker» fører til rapporten, fordi demoen ikke har sakslisten. Det brukeren sender, står bare i
   * saken og ikke i rapporten.
   */
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';
  import { RAPPORTPROSJEKTET, RAPPORTPUNKTET } from '#lib/kjernesak/demorapport.ts';

  const sakId = $derived(page.params.sakId ?? '');
</script>

{#key sakId}
  <Demoforloep
    forloep={RAPPORTPROSJEKTET}
    punkt={RAPPORTPUNKTET.id}
    onpunkt={() => {}}
    sak={sakId}
    saksliste={resolve('/demo/rapport')}
    nySakLenke={resolve('/demo/[forlop]', { forlop: 'BF-05' })}
    sakslenke={(id) => resolve('/demo/rapport/[sakId]', { sakId: id })}
  />
{/key}
