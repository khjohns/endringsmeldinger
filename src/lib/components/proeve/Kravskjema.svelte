<!-- Totalentreprenørens krav om vederlagsjustering i prøven (#3498): hver kravpost med varslene sine. -->
<script lang="ts">
  import { Plus } from 'lucide-svelte';
  import { DETTE_BREVET, varsleneKreves, type SendBrev } from '#kjerne/proeve/kommando.ts';
  import type { Vederlagshjemmel } from '#kjerne/proeve/format.ts';
  import { KJERNE } from '#kjerne/versjon.ts';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import Linjefelt from '#lib/components/varden/Linjefelt.svelte';
  import Spoersmaal from '#lib/components/varden/Spoersmaal.svelte';
  import Valg from '#lib/components/varden/Valg.svelte';
  import { lesKroner } from '#lib/utils/belop.ts';
  import Skjemaramme from './Skjemaramme.svelte';
  import Varselvalget from './Varselvalget.svelte';
  import type { Proevesak } from './sak.svelte';

  let { sak, onferdig }: { sak: Proevesak; onferdig: () => void } = $props();

  interface Post {
    beskrivelse: string;
    beloep: string;
    saerskilt: 'ja' | null;
    varsler: Partial<Record<Vederlagshjemmel, string[]>>;
  }
  const tom = (): Post => ({ beskrivelse: '', beloep: '', saerskilt: null, varsler: {} });
  let poster = $state<Post[]>([tom()]);

  const kategori = $derived(sak.saken.stilling.forhold.paaberopt!.hovedkategori);
  const kreves = (p: Post) =>
    varsleneKreves(p.saerskilt ? { saerskilt: 'produktivitet' } : {}, kategori, KJERNE.regler);
  const mulige = (h: Vederlagshjemmel) => sak.saken.varsler.filter((v) => v.hjemmel === h);
  /** Ett varsel i saken er valgt på forhånd. Uten et varsel er kravet selv varselet. */
  const forslag = (h: Vederlagshjemmel) => {
    const m = mulige(h);
    return m.length === 0 ? [DETTE_BREVET] : m.length === 1 ? [m[0]!.id] : [];
  };
  const valget = (p: Post, h: Vederlagshjemmel) => p.varsler[h] ?? forslag(h);

  const lestBeloep = (t: string) => {
    const b = lesKroner(t);
    return 'verdi' in b ? (b.verdi ?? 0) : 0;
  };
  const kommando = $derived<SendBrev>({
    type: 'send_brev',
    krav: {
      poster: poster.map((p, i) => ({
        betegnelse: `P${i + 1}`,
        beskrivelse: p.beskrivelse.trim() || 'Uten beskrivelse',
        beloep: lestBeloep(p.beloep),
        ...(p.saerskilt ? { saerskilt: 'produktivitet' as const } : {}),
        varsler: Object.fromEntries(
          kreves(p).flatMap((h) => (valget(p, h).length ? [[h, valget(p, h)]] : []))
        ),
      })),
    },
  });
  const manglerFoer = $derived.by(() => {
    const i = poster.findIndex((p) => !p.beskrivelse.trim());
    return i < 0 ? null : { felt: `poster.${i}.beskrivelse`, melding: 'Beskriv kravposten.' };
  });
</script>

<Skjemaramme
  {sak}
  tittel="Krav om vederlagsjustering"
  {kommando}
  {manglerFoer}
  mottaker="byggherren"
  {onferdig}
>
  {#snippet felter(feil)}
    {#each poster as p, i (i)}
      <Spoersmaal id={`post-${i}`} tittel={`Kravpost P${i + 1}`}>
        <Linjefelt
          id={`poster.${i}.beskrivelse`}
          etikett="Beskrivelse av kravposten"
          bredde="tekst"
          paakrevd
          bind:verdi={p.beskrivelse}
          feil={feil(`poster.${i}.beskrivelse`)}
        />
        <Linjefelt
          id={`poster.${i}.beloep`}
          etikett="Fast sum"
          hjelp="Beløpet eks. mva."
          enhet="kr"
          bredde="tall"
          inputmode="decimal"
          paakrevd
          bind:verdi={p.beloep}
          feil={feil(`poster.${i}.beloep`)}
        />
        <Valg
          navn={`saerskilt-${i}`}
          spoersmaal="Særskilt vederlagsjustering"
          avkrysning
          valg={[
            {
              verdi: 'ja',
              tekst: 'Kravposten gjelder nedsatt produktivitet eller forstyrrelser på annet arbeid',
            },
          ]}
          bind:verdi={p.saerskilt}
        />
        <div class="varslene">
          <h3>Varslene {`P${i + 1}`} bygger på</h3>
          {#each kreves(p) as h (h)}
            <Varselvalget
              id={`poster.${i}.${h}`}
              posten={`P${i + 1}`}
              hjemmel={h}
              saken={sak.saken}
              mulige={mulige(h)}
              bind:valgt={() => valget(p, h), (v) => (p.varsler[h] = v)}
              feil={feil(`poster.${i}.${h}`)}
            />
          {/each}
        </div>
        {#if poster.length > 1}
          <Knapp variant="lenke" iFlukt onclick={() => poster.splice(i, 1)}
            >Fjern {`P${i + 1}`}</Knapp
          >
        {/if}
      </Spoersmaal>
    {/each}
    <p class="legg-til">
      <Knapp variant="lenke" iFlukt dempet onclick={() => poster.push(tom())}
        ><Plus size={16} aria-hidden="true" /> Legg til kravpost</Knapp
      >
    </p>
  {/snippet}
</Skjemaramme>

<style>
  h3 {
    font-size: 16px;
    font-weight: 600;
  }
  .varslene {
    padding-top: var(--spacing-2);
  }
  .legg-til {
    padding: var(--spacing-4) 0;
  }
</style>
