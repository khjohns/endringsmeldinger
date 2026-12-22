<script lang="ts">
  /**
   * Rapporten for prosjektet i demoruta (BF-53, #3101): den samme siden som i prosjektet, med et
   * eksempelprosjekt kjernen regner rapporten av i nettleseren. Demoen har ingen saksliste, så
   * fanen «Saker» fører til brukerforløpene, som i demosakene.
   */
  import { resolve } from '$app/paths';
  import Rapport from '#lib/components/varden/Rapport.svelte';
  import { rapportadresse } from '#lib/components/varden/rapportadresse.svelte.ts';
  import { demorapporten } from '#lib/kjernesak/demorapport.ts';
  import { DEMOKONTRAKT } from '#lib/kjernesak/demosak.ts';

  const rapport = demorapporten();
  const adresse = rapportadresse();
</script>

<svelte:head><title>Rapport – demo</title></svelte:head>

<Rapport
  bind:valg={adresse.valg}
  tilbakeTil={adresse.tilbakeTil}
  {rapport}
  hentExcel={null}
  prosjektNavn={DEMOKONTRAKT.prosjekt}
  sakslenke={(sakId) => resolve('/demo/rapport/[sakId]', { sakId })}
  saksliste={resolve('/demo')}
  rapportside={resolve('/demo/rapport')}
/>
