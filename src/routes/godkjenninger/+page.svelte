<!-- Brevene som venter på godkjenning, på tvers av prosjektene (BF-56). -->
<script lang="ts">
  import type { AuthUser } from '#lib/api/auth.ts';
  import Godkjenningskoe from '#lib/components/godkjenning/Godkjenningskoe.svelte';
  import { GODKJENNINGEN } from '#lib/components/varden/tekster/index.ts';

  let { data }: { data: { user: AuthUser | null } } = $props();
</script>

<svelte:head><title>{GODKJENNINGEN.tittel} – Termino</title></svelte:head>

<Godkjenningskoe bruker={data.user} />
