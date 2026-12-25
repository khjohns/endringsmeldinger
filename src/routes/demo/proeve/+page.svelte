<script lang="ts">
  /**
   * Prøven av kjernen (#3498) i Varden: `?steg=0..5` er hvor langt forløpet er kommet, og
   * `?skjema=krav|svar|godta` åpner et skjema. Ingenting sendes. Grenen merges ikke.
   */
  import { page } from '$app/state';
  import Godtakelse from '#lib/components/proeve/Godtakelse.svelte';
  import Kravskjema from '#lib/components/proeve/Kravskjema.svelte';
  import { Proevesak } from '#lib/components/proeve/sak.svelte.ts';
  import Stillingen from '#lib/components/proeve/Stillingen.svelte';
  import Svarskjema from '#lib/components/proeve/Svarskjema.svelte';
  import Vardenskall from '#lib/components/varden/Vardenskall.svelte';
  import { DEMOKONTRAKT } from '#lib/kjernesak/demosak.ts';

  type Skjema = 'krav' | 'svar' | 'godta' | null;
  const steg = Number(page.url.searchParams.get('steg') ?? 2);
  let skjema = $state<Skjema>(page.url.searchParams.get('skjema') as Skjema);
  // svelte-ignore state_referenced_locally
  const sak = new Proevesak(steg, skjema === 'svar' ? 'BH' : 'TE');

  const v = $derived(sak.saken.stilling.vederlag);
  const handlinger = $derived([
    ...(sak.part === 'TE' && v.svar && !v.aksept
      ? [{ tekst: 'Godta svaret', utfoer: () => (skjema = 'godta') }]
      : []),
    ...(sak.part === 'TE' && !v.krav && sak.saken.stilling.forhold.paaberopt
      ? [{ tekst: 'Krev vederlagsjustering', utfoer: () => (skjema = 'krav') }]
      : []),
    ...(sak.part === 'BH' && v.krav && !v.svar
      ? [{ tekst: 'Svar på kravet', utfoer: () => (skjema = 'svar') }]
      : []),
    {
      tekst: sak.part === 'TE' ? 'Bytt til byggherren' : 'Bytt til totalentreprenøren',
      utfoer: () => (sak.part = sak.part === 'TE' ? 'BH' : 'TE'),
    },
  ]);
  const ferdig = () => (skjema = null);
</script>

<Vardenskall
  prosjekt={{ navn: DEMOKONTRAKT.prosjekt }}
  sakskode="KOE-17"
  kontrakt={DEMOKONTRAKT}
  visKontrakten={false}
  bred
  toArk
  sakstittel={sak.saken.tittel}
>
  <main class:lesing={!skjema}>
    {#if skjema === 'krav'}
      <Kravskjema {sak} onferdig={ferdig} />
    {:else if skjema === 'svar'}
      <Svarskjema {sak} onferdig={ferdig} />
    {:else if skjema === 'godta'}
      <Godtakelse {sak} onferdig={ferdig} />
    {:else}
      <Stillingen {sak} {handlinger} />
    {/if}
  </main>
</Vardenskall>

<style>
  main {
    min-width: 0;
    padding: 28px var(--kant) 64px;
    background: var(--surface);
  }
  @media (min-width: 1181px) {
    main {
      background: linear-gradient(
        to left,
        var(--canvas) calc(var(--kant) + var(--varden-panelbredde) + var(--varden-sporrom) / 2),
        var(--surface) 0
      );
    }
    main.lesing {
      background: linear-gradient(to right, var(--surface) 50%, var(--canvas) 50%);
    }
  }
</style>
