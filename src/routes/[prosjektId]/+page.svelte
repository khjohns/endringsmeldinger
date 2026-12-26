<script lang="ts">
  import { teamhindring } from '#lib/api/client.ts';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { createCaseListQuery } from '#lib/queries/caseList.ts';
  import Venterad from '#lib/components/godkjenning/Venterad.svelte';
  import Saksliste from '#lib/components/varden/Saksliste.svelte';
  import { nySakUtkast } from '#lib/components/varden/utkastet.ts';
  import { endringsordrerI } from '#lib/components/varden/saksliste.ts';
  import { projectToMeta } from '#lib/constants/projectMeta.ts';
  import { projectStore } from '#lib/stores/project.svelte.ts';

  const prosjektId = $derived(page.params.prosjektId ?? '');
  const query = createCaseListQuery(() => prosjektId);
  const lest = $derived(nySakUtkast(page.data.user?.id, prosjektId).les());
  const projectMeta = $derived(projectToMeta(projectStore.current, prosjektId));
</script>

<svelte:head><title>Saker – {projectMeta.name} – Termino</title></svelte:head>

<Saksliste
  saker={query.data?.saker ?? []}
  part={query.data?.part ?? null}
  laster={query.isLoading}
  feil={query.isError}
  teamhindring={teamhindring(query.error)}
  onproevIgjen={() => query.refetch()}
  prosjektNavn={projectMeta.name}
  sakslenke={(sakId) => resolve('/[prosjektId]/[sakId]', { prosjektId, sakId })}
  nyttKrav={resolve('/[prosjektId]/ny', { prosjektId })}
  nyEndringsordre={resolve('/[prosjektId]/endringsordre', { prosjektId })}
  saksliste={resolve('/[prosjektId]', { prosjektId })}
  rapport={resolve('/[prosjektId]/rapport', { prosjektId })}
  prosjekter={page.data.flereProsjekter ? resolve('/') : null}
  bruker={page.data.user}
  inaktiv={projectStore.current?.is_active === false}
  utkast={lest?.forstaatt ? lest.utkast.utfylling : null}
  endringsordrer={endringsordrerI(query.data?.saker ?? [])}
>
  {#snippet oeverst()}<Venterad />{/snippet}
</Saksliste>
