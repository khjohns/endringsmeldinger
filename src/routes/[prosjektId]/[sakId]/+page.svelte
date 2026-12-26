<!--
  Saken i Varden (#1414). Saken åpner i forholdet, eller i sporet `?spor=`. Etter
  opprettelsen kommer TE hit med kvitteringen (S1 i #1414).
-->
<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import Vardensak from '#lib/components/varden/Vardensak.svelte';
  import { ENDRINGSORDREN, NYSAK } from '#lib/components/varden/tekster/index.ts';
  import { bliMensDetSendes } from '#lib/components/varden/sendingigang.svelte.ts';
  import { utkastlager } from '#lib/components/varden/lagredeutkast.ts';
  import { lagSaksgodkjenning } from '#lib/components/godkjenning/saksgodkjenning.svelte.ts';
  import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
  import { sakskortet } from '#lib/kjernesak/endringsordre.ts';
  import type { Spor } from '#kjerne/typer.ts';

  const prosjektId = $derived(page.params.prosjektId ?? '');
  const sakId = $derived(page.params.sakId ?? '');
  // Leserens side kommer fra serveren (#705).
  const kjernesak = $derived(lagKjernesak({ sakId, prosjektId }));
  const godkjenning = $derived(lagSaksgodkjenning({ prosjektId, sakId }));

  $effect(() => {
    if (sakId) void kjernesak.last();
  });

  bliMensDetSendes(() => kjernesak.sender);

  // `?spor=` tar også imot de gamle navnene på sporet for forholdet.
  const SPORENE: Record<string, Spor> = {
    ansvar: 'forhold',
    grunnlag: 'forhold',
    forhold: 'forhold',
    vederlag: 'vederlag',
    frist: 'frist',
  };
  const spor = $derived.by(() => {
    const navn = page.url.searchParams.get('spor') ?? '';
    return Object.hasOwn(SPORENE, navn) ? SPORENE[navn] : 'forhold';
  });
</script>

<svelte:head><title>{kjernesak.saksbilde?.tittel ?? 'Sak'} — Termino</title></svelte:head>

<!-- Med brukeren, så utkastene til en annen bruker ikke blir stående på siden (#3465). -->
{#key [prosjektId, sakId, page.data.user?.id].join(':')}
  <Vardensak
    {kjernesak}
    {godkjenning}
    {spor}
    kvittering={page.state.nySakSendt
      ? NYSAK.kvittering
      : page.state.endringsordreSendt
        ? ENDRINGSORDREN.sendt
        : undefined}
    saksliste={resolve('/[prosjektId]', { prosjektId })}
    prosjekter={page.data.flereProsjekter ? resolve('/') : null}
    nySakLenke={resolve('/[prosjektId]/ny', { prosjektId })}
    sakslenke={(annen) => resolve('/[prosjektId]/[sakId]', { prosjektId, sakId: annen })}
    bruker={page.data.user}
    oppslag={sakskortet(prosjektId)}
    utkastlager={(part) => utkastlager(page.data.user?.id, prosjektId, sakId, part)}
  />
{/key}
