<script lang="ts">
  import { createQuery } from '@tanstack/svelte-query';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { hentRapporten, hentRapportenSomExcel } from '#lib/api/rapport.ts';
  import Rapport from '#lib/components/varden/Rapport.svelte';
  import { rapportadresse } from '#lib/components/varden/rapportadresse.svelte.ts';
  import { projectToMeta } from '#lib/constants/projectMeta.ts';
  import { projectStore } from '#lib/stores/project.svelte.ts';

  const prosjektId = $derived(page.params.prosjektId ?? '');
  const query = createQuery(() => ({
    queryKey: ['rapport', prosjektId],
    queryFn: () => hentRapporten(prosjektId),
    enabled: !!prosjektId,
  }));
  const adresse = rapportadresse();
  const projectMeta = $derived(projectToMeta(projectStore.current, prosjektId));
</script>

<svelte:head><title>Rapport – {projectMeta.name} – Termino</title></svelte:head>

<Rapport
  bind:valg={adresse.valg}
  tilbakeTil={adresse.tilbakeTil}
  rapport={query.data ?? null}
  laster={query.isLoading}
  feil={query.isError
    ? query.error instanceof Error
      ? query.error.message
      : 'Prøv igjen senere.'
    : null}
  onproevIgjen={() => query.refetch()}
  hentExcel={() => hentRapportenSomExcel(prosjektId)}
  prosjektNavn={projectMeta.name}
  sakslenke={(sakId) => resolve('/[prosjektId]/[sakId]', { prosjektId, sakId })}
  saksliste={resolve('/[prosjektId]', { prosjektId })}
  rapportside={resolve('/[prosjektId]/rapport', { prosjektId })}
  prosjekter={page.data.flereProsjekter ? resolve('/') : null}
  bruker={page.data.user}
/>
