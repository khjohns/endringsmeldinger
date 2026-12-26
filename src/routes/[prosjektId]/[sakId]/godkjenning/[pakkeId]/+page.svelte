<!-- Brevet hos godkjenneren (BF-56). -->
<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import Godkjenningsside from '#lib/components/godkjenning/Godkjenningsside.svelte';
  import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
  import { projectToMeta } from '#lib/constants/projectMeta.ts';
  import { projectStore } from '#lib/stores/project.svelte.ts';

  const prosjektId = $derived(page.params.prosjektId ?? '');
  const sakId = $derived(page.params.sakId ?? '');
  const pakkeId = $derived(page.params.pakkeId ?? '');
  const kjernesak = $derived(lagKjernesak({ sakId, prosjektId }));
</script>

{#key [prosjektId, sakId, pakkeId, page.data.user?.id].join(':')}
  <Godkjenningsside
    {kjernesak}
    {prosjektId}
    {pakkeId}
    prosjekt={{
      navn: projectToMeta(projectStore.current, prosjektId).name,
      href: page.data.flereProsjekter ? resolve('/') : null,
    }}
    bruker={page.data.user}
  />
{/key}
