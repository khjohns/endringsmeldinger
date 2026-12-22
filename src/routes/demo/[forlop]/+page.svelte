<script lang="ts">
  /**
   * Et brukerforløp i Varden (#1330, #1331), fra kontrollpunktet i `?punkt=`, ellers fra
   * det første. Ingenting sendes; journalen ligger i minnet.
   */
  import Varseldemo from './Varseldemo.svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';
  import { finnForloep, sakenFinnesVedPunktet } from '#lib/kjernesak/demosak.ts';

  const forloep = $derived(finnForloep(page.params.forlop ?? ''));
  // `?brukertest` viser saken uten demopanelet; tilstanden settes med lenken.
  const brukertest = $derived(page.url.searchParams.has('brukertest'));
  // `?varsler` prøver kravet med varslene gitt før (#3224). I BF-05 er det skjemaet for ny sak.
  const varsleneIKravet = $derived(page.url.searchParams.has('varsler') && forloep?.id !== 'BF-05');
  function gaaTil(id: string, punkt: string) {
    const href = `${resolve('/demo/[forlop]', { forlop: id })}?punkt=${encodeURIComponent(punkt)}${varsleneIKravet ? '&varsler' : ''}`;
    void goto(href);
  }

  // En annen sak i forløpet, fra «Knyttet til» (#3057), ved samme kontrollpunkt.
  const sak = $derived(page.url.searchParams.get('sak') ?? undefined);
  // Lenken beholder `brukertest`, så panelet holdes skjult i en brukertest.
  const sakslenke = (id: string, punkt: string) => (sakId: string) =>
    `${resolve('/demo/[forlop]', { forlop: id })}?punkt=${encodeURIComponent(punkt)}&sak=${encodeURIComponent(sakId)}${brukertest ? '&brukertest' : ''}`;

  const punkt = $derived.by(() => {
    const valgt = page.url.searchParams.get('punkt');
    const punkter = forloep?.kontrollpunkter ?? [];
    return punkter.find((p) => p.id === valgt)?.id ?? (valgt ? null : (punkter[0]?.id ?? null));
  });
  const sakFinnes = $derived(
    !sak || (!!forloep && !!punkt && sakenFinnesVedPunktet(forloep, punkt, sak))
  );
</script>

{#if forloep && punkt && sakFinnes}
  {#key forloep.id + ':' + punkt + ':' + (sak ?? '')}
    <Demoforloep
      Skjema={forloep.id === 'BF-05' && page.url.searchParams.has('varsler')
        ? Varseldemo
        : undefined}
      {forloep}
      {punkt}
      panel={!brukertest}
      {varsleneIKravet}
      onpunkt={(neste) => gaaTil(forloep.id, neste)}
      nySakLenke={resolve('/demo/[forlop]', { forlop: 'BF-05' })}
      {sak}
      sakslenke={forloep.saker?.length ? sakslenke(forloep.id, punkt) : undefined}
    />
  {/key}
{:else}
  <main class="termino melding" role="alert">
    <h1>Fant ikke forløpet</h1>
    <p>Forløpet, kontrollpunktet eller saken finnes ikke.</p>
    <a href={resolve('/demo')}>Til brukerforløpene</a>
  </main>
{/if}

<style>
  .melding {
    min-height: 100dvh;
    box-sizing: border-box;
    padding: var(--spacing-10) var(--spacing-4);
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 14px;
  }
  h1 {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: var(--sperring-20);
    margin-bottom: var(--spacing-3);
  }
  p {
    margin-bottom: var(--spacing-4);
  }
  a {
    color: var(--ink);
    text-decoration: underline;
  }
  a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
</style>
