<!--
  Byggherrens svar i prøven (#3498): forholdet, varslene kravet bygger på, og beløpet for hver
  kravpost. Et varsel flere kravposter bygger på, besvares én gang (VS-U146 punkt 12 og 15).
-->
<script lang="ts">
  import { innsigelseneMot, TAPER_KRAVET, type SendBrev } from '#kjerne/proeve/kommando.ts';
  import type { Mening } from '#kjerne/proeve/kommando.ts';
  import type { Varsel, Vederlagshjemmel, Vederlagspost } from '#kjerne/proeve/format.ts';
  import { kroner } from '#kjerne/frosset/tekst.ts';
  import Avkrysninger from '#lib/components/varden/Avkrysninger.svelte';
  import Datorader, { type Datorad } from '#lib/components/varden/Datorader.svelte';
  import Knapperad from '#lib/components/varden/Knapperad.svelte';
  import Linjefelt from '#lib/components/varden/Linjefelt.svelte';
  import Spoersmaal from '#lib/components/varden/Spoersmaal.svelte';
  import { dato, kalenderdager, oppramset } from '#lib/components/varden/tekster/index.ts';
  import { grupperKroner, lesKroner } from '#lib/utils/belop.ts';
  import Skjemaramme from './Skjemaramme.svelte';
  import { brevnummeret, type Feil, type Proevesak } from './sak.svelte';

  let { sak, onferdig }: { sak: Proevesak; onferdig: () => void } = $props();

  // Svaret gjelder saken slik den er når skjemaet åpnes.
  // svelte-ignore state_referenced_locally
  const { forhold, vederlag } = sak.saken.stilling;
  const paaberopt = forhold.paaberopt!;
  const krav = vederlag.krav!;
  const varsler = krav.varsler ?? [];

  let enig = $state<'godkjent' | 'avslaatt' | null>(null);
  let mener = $state<Record<string, Mening | null>>({});
  let gjelder = $state<Record<string, string[]>>({});
  let beloep = $state<Record<string, string>>({});

  const NAVN: Record<Vederlagshjemmel, string> = {
    '34.1.2': 'Varselet om vederlagsjustering',
    '34.1.3': 'Varselet om særskilt vederlagsjustering',
    '34.3.3': 'Varselet om justering av enhetsprisene',
    '34.4': 'Varselet før regningsarbeidet settes i gang',
  };
  const FOELGEN: Record<Vederlagshjemmel, string> = {
    '34.1.2': 'kravet er tapt',
    '34.1.3': 'påløpte utgifter er tapt',
    '34.3.3': 'justeringen begrenses',
    '34.4': '',
  };
  const postene = (v: Varsel) => krav.poster.filter((p) => p.varsler?.includes(v.id));
  const felles = varsler.filter((v) => postene(v).length > 1);
  const egne = (p: Vederlagspost) =>
    varsler.filter((v) => postene(v).length === 1 && p.varsler?.includes(v.id));

  const datoene = (v: Varsel): Datorad[] => {
    const klar = v.hjemmel === '34.1.3' ? v.klar_over_utgiftene : paaberopt.klar_over_forholdet;
    return [
      ...(klar
        ? [
            {
              navn: v.hjemmel === '34.1.3' ? 'Klar over utgiftene' : 'Klar over forholdet',
              verdi: dato(klar),
              kilde: 'oppgitt av totalentreprenøren',
            },
          ]
        : []),
      {
        navn: 'Varslet',
        verdi: dato(v.sted.dato),
        kilde: `brev ${brevnummeret(sak.saken, v.sted.hendelse)}`,
      },
      ...(klar
        ? [
            {
              navn: 'Tid brukt',
              verdi: `${kalenderdager(klar, v.sted.dato)} kalenderdager`,
              sum: true,
            },
          ]
        : []),
    ];
  };

  const svarene = $derived(
    varsler.flatMap((v) => {
      const m = mener[v.id];
      const valgte = gjelder[v.id];
      return m
        ? [{ varsel: v.id, mener: m, ...(valgte && m !== 'ingen' ? { poster: valgte } : {}) }]
        : [];
    })
  );
  /** Bestemmelsene med en innsigelse mot kravposten, der byggherren oppgir et beløp. */
  const leddene = (p: Vederlagspost) =>
    innsigelseneMot(p, { krav: krav.id, varsler: svarene, poster: [] }, varsler);
  const medBeloep = (p: Vederlagspost) =>
    leddene(p)
      .map(([h]) => h)
      .filter((h) => !TAPER_KRAVET.has(h));
  const noekkel = (p: Vederlagspost, felt: string) => `poster.${p.id}.${felt}`;
  const lest = (n: string) => {
    const b = lesKroner(beloep[n] ?? '');
    return 'verdi' in b ? b.verdi : undefined;
  };
  const krevd = (p: Vederlagspost) => (p.oppgjoersform === 'tilbud' ? p.beloep : 0);

  const manglerFoer = $derived.by<Feil>(() => {
    if (!enig) return { felt: 'enig', melding: 'Svar på forholdet.' };
    const uten = [...felles, ...krav.poster.flatMap(egne)].find((v) => !mener[v.id]);
    if (uten) return { felt: `varsler.${uten.id}`, melding: 'Svar på om varselet kom i tide.' };
    const tomt = varsler.find((v) => mener[v.id] !== 'ingen' && gjelder[v.id]?.length === 0);
    if (tomt) return { felt: `gjelder.${tomt.id}`, melding: 'Velg kravposten.' };
    for (const p of krav.poster)
      for (const f of [...medBeloep(p), 'ellers'])
        if (lest(noekkel(p, f)) === undefined)
          return { felt: noekkel(p, f), melding: 'Skriv beløpet.' };
    return null;
  });
  const kommando = $derived<SendBrev>({
    type: 'send_brev',
    svar: {
      forhold: { paaberopelse: paaberopt.id, resultat: enig ?? 'godkjent' },
      vederlag: {
        krav: krav.id,
        varsler: svarene,
        poster: krav.poster.map((p) => {
          const hvis = medBeloep(p);
          return {
            post: p.id,
            ...(hvis.length
              ? { hvis: Object.fromEntries(hvis.map((h) => [h, lest(noekkel(p, h)) ?? 0])) }
              : {}),
            ellers: lest(noekkel(p, 'ellers')) ?? 0,
          };
        }),
      },
    },
  });
</script>

{#snippet varselet(v: Varsel, feil: (f: string) => string | null)}
  <Datorader rader={datoene(v)} />
  <Knapperad
    navn={`varsler.${v.id}`}
    spoersmaal="Ble det varslet uten ugrunnet opphold?"
    valg={[
      { verdi: 'ingen', tekst: 'Ja' },
      { verdi: 'for_sent', tekst: `Nei, ${FOELGEN[v.hjemmel]}` },
      { verdi: 'mangler', tekst: 'Varselet gjelder noe annet' },
    ]}
    bind:verdi={() => mener[v.id] ?? null, (m) => (mener[v.id] = m)}
    feil={feil(`varsler.${v.id}`)}
  />
  {#if postene(v).length > 1 && mener[v.id] && mener[v.id] !== 'ingen'}
    <Avkrysninger
      id={`gjelder.${v.id}`}
      spoersmaal="Hvilke kravposter gjelder innsigelsen?"
      stablet
      valg={postene(v).map((p) => ({ verdi: p.id, tekst: `${p.betegnelse} ${p.beskrivelse}` }))}
      erValgt={(id) => (gjelder[v.id] ?? postene(v).map((p) => p.id)).includes(id)}
      onendre={(id, ja) => {
        const naa = gjelder[v.id] ?? postene(v).map((p) => p.id);
        gjelder[v.id] = ja ? [...naa, id] : naa.filter((x) => x !== id);
      }}
      feil={feil(`gjelder.${v.id}`)}
    />
  {/if}
{/snippet}

<Skjemaramme
  {sak}
  tittel="Svar på påberopelsen og kravet"
  {kommando}
  {manglerFoer}
  mottaker="totalentreprenøren"
  {onferdig}
>
  {#snippet felter(feil)}
    <Spoersmaal id="forholdet" tittel="Forholdet">
      <Knapperad
        navn="enig"
        spoersmaal="Har byggherren risikoen for forholdet?"
        valg={[
          { verdi: 'godkjent', tekst: 'Ja' },
          { verdi: 'avslaatt', tekst: 'Nei' },
        ]}
        bind:verdi={enig}
        feil={feil('enig')}
      />
    </Spoersmaal>
    {#each felles as v (v.id)}
      <Spoersmaal
        id={`varsel-${v.id}`}
        tittel={NAVN[v.hjemmel]}
        tillegg={`for ${oppramset(postene(v).map((p) => p.betegnelse))}`}
        hjemmel={[v.hjemmel]}
      >
        {@render varselet(v, feil)}
      </Spoersmaal>
    {/each}
    {#each krav.poster as p (p.id)}
      <Spoersmaal id={`post-${p.id}`} tittel={`${p.betegnelse} ${p.beskrivelse}`}>
        <Datorader rader={[{ navn: 'Krevd', verdi: `${kroner(krevd(p))} som fast sum` }]} />
        {#each egne(p) as v (v.id)}
          <h3>{NAVN[v.hjemmel]} <span class="merke">pkt.&nbsp;{v.hjemmel}</span></h3>
          {@render varselet(v, feil)}
        {/each}
        {#if leddene(p).some(([h]) => TAPER_KRAVET.has(h))}
          <p class="tapt">Fører innsigelsen etter punkt 34.1.2 frem, er beløpet 0 kr.</p>
        {/if}
        {#each medBeloep(p) as h (h)}
          <Linjefelt
            id={noekkel(p, h)}
            etikett={`Hvor mye godkjenner du hvis innsigelsen etter punkt ${h} fører frem?`}
            enhet="kr"
            bredde="tall"
            inputmode="decimal"
            paakrevd
            bind:verdi={() => beloep[noekkel(p, h)] ?? '', (t) => (beloep[noekkel(p, h)] = t)}
            feil={feil(noekkel(p, h))}
          />
        {/each}
        <Linjefelt
          id={noekkel(p, 'ellers')}
          etikett={leddene(p).length > 1
            ? 'Hvor mye godkjenner du hvis ingen av innsigelsene fører frem?'
            : leddene(p).length
              ? 'Hvor mye godkjenner du hvis innsigelsen ikke fører frem?'
              : 'Hvor mye godkjenner du?'}
          enhet="kr"
          bredde="tall"
          inputmode="decimal"
          paakrevd
          bind:verdi={
            () => beloep[noekkel(p, 'ellers')] ?? '', (t) => (beloep[noekkel(p, 'ellers')] = t)
          }
          feil={feil(noekkel(p, 'ellers'))}
        >
          <button
            type="button"
            class="alt"
            onclick={() => (beloep[noekkel(p, 'ellers')] = grupperKroner(String(krevd(p))) ?? '')}
            >Hele beløpet</button
          >
        </Linjefelt>
      </Spoersmaal>
    {/each}
  {/snippet}
</Skjemaramme>

<style>
  h3 {
    font-size: 16px;
    font-weight: 600;
  }
  .merke {
    color: var(--ink-3);
    font-size: 14px;
    font-weight: 400;
  }
  .tapt {
    color: var(--ink-2);
    font-size: 14px;
  }
  .alt {
    min-height: 24px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--primary);
    font: inherit;
    font-size: 14px;
    text-align: left;
    cursor: pointer;
  }
  .alt:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
</style>
