<!-- Feilsiden for prosjektet og for en side som ikke finnes eller ikke kan åpnes (#3386). -->
<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import Feilside from '#lib/components/varden/Feilside.svelte';
  import { FEILSIDEN } from '#lib/components/varden/tekster/index.ts';

  const T = FEILSIDEN;
  const feilen = $derived.by(() => {
    const art = page.error?.art;
    if (art === 'prosjektet-finnes-ikke')
      return { tittel: T.prosjektetFinnesIkke, forklaring: T.prosjektetFinnesIkkeForklaring };
    if (page.status === 404)
      return { tittel: T.sidenFinnesIkke, forklaring: T.sidenFinnesIkkeForklaring };
    return {
      tittel: art ? T.prosjektet : T.siden,
      forklaring: art === 'prosjektet-nett' ? T.beklagerNett : T.beklager,
      onproevIgjen: () => location.reload(),
    };
  });
</script>

<Feilside
  {...feilen}
  lenke={{ tekst: T.tilProsjektene, href: resolve('/') }}
  bruker={page.data.user}
/>
