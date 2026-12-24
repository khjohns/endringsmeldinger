<script lang="ts">
  import { QueryClientProvider, QueryClient } from '@tanstack/svelte-query';
  import type { Project } from '#lib/types/project.ts';
  import { projectStore } from '#lib/stores/project.svelte.ts';
  import type { Snippet } from 'svelte';
  import { skalPrøveIgjen } from '#lib/api/client.ts';
  import type { AuthUser } from '#lib/api/auth.ts';
  import { lagreSistAapnet } from '#lib/components/prosjektvelger/sistAapnet.ts';
  let {
    children,
    data,
  }: { children: Snippet; data: { project: Project | null; user?: AuthUser | null } } = $props();
  $effect(() => {
    projectStore.set(data.project);
  });
  // Her og ikke i `load`, som også kjøres når en lenke forhåndslastes ved hover (#2966).
  $effect(() => {
    if (data.project) lagreSistAapnet(data.user?.id, data.project.id);
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: skalPrøveIgjen } } });
</script>

<QueryClientProvider client={queryClient}>
  <!-- SvelteKit bruker ellers den samme siden, med teksten i skjemaet, i det andre prosjektet. -->
  {#key data.project?.id}{@render children()}{/key}
</QueryClientProvider>
