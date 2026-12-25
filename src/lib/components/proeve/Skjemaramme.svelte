<!--
  Rammen for skjemaene i prøven (#3498): feltene, det kjernen sier om dem, brevet slik det blir, og
  sendingen. Kjernen kontrollerer alt. Skjemaet viser feilen ved feltet kjernen peker på.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { SendBrev } from '#kjerne/proeve/kommando.ts';
  import type { Frosset } from '#kjerne/proeve/format.ts';
  import Arbeidsflate from '#lib/components/varden/Arbeidsflate.svelte';
  import Brev from '#lib/components/varden/Brev.svelte';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import Melding from '#lib/components/varden/Melding.svelte';
  import Skjemafot from '#lib/components/varden/Skjemafot.svelte';
  import Utkastkort from '#lib/components/varden/Utkastkort.svelte';
  import { dato } from '#lib/components/varden/tekster/index.ts';
  import type { Feil, Proevesak } from './sak.svelte';

  let {
    sak,
    tittel,
    kommando,
    manglerFoer = null,
    mottaker,
    sendetekst = `Send til ${mottaker}`,
    onferdig,
    felter,
  }: {
    sak: Proevesak;
    tittel: string;
    kommando: SendBrev;
    /** Det skjemaet mangler før kommandoen kan lages. */
    manglerFoer?: Feil;
    mottaker: string;
    sendetekst?: string;
    onferdig: () => void;
    felter: Snippet<[(felt: string) => string | null]>;
  } = $props();

  let proevd = $state(false);
  let avvist = $state<string | null>(null);
  const utfall = $derived(manglerFoer ? null : sak.vis(kommando));
  const feilen = $derived<Feil>(
    manglerFoer ?? (utfall && !utfall.godtatt ? utfall.avvisning : null)
  );
  const feil = (felt: string) => (proevd && feilen?.felt === felt ? feilen.melding : null);
  const brevet = $derived(
    utfall?.godtatt ? (utfall.rad.data as unknown as Frosset & Record<string, unknown>) : null
  );
  const nummer = $derived(Math.max(0, ...sak.saken.brev.map((b) => b.frosset.brevnummer)) + 1);

  function send() {
    proevd = true;
    if (feilen) return;
    const u = sak.send(kommando);
    if (u.godtatt) onferdig();
    else avvist = u.avvisning.melding;
  }
</script>

<Arbeidsflate>
  {#snippet hoved()}
    <Utkastkort id="skjemaet" {tittel} avsender={sak.part} {nummer} novalidate>
      {@render felter(feil)}
      <Skjemafot>
        {#snippet knapp()}<Knapp variant="primaer" onclick={send}>{sendetekst}</Knapp>{/snippet}
        {#if proevd && feilen}<p class="feil" role="alert">{feilen.melding}</p>{/if}
        {#if avvist}<Melding art="feil" tekst={avvist} />{/if}
      </Skjemafot>
    </Utkastkort>
  {/snippet}
  {#snippet hoeyre()}
    {#if brevet}
      <Brev
        avsender={sak.part}
        brevhode={brevet.brevhode}
        merking={brevet.merking}
        blankettramme={brevet.blankettramme}
        dato={dato(sak.iDag)}
        tittel={brevet.brevtittel}
        avsnitt={brevet.brevtekst}
        utkast
      />
    {:else}
      <p class="tomt">Brevet vises her når skjemaet er fylt ut.</p>
    {/if}
  {/snippet}
</Arbeidsflate>

<style>
  .feil {
    color: var(--danger);
    font-size: 14px;
  }
  .tomt {
    color: var(--ink-3);
    font-size: 14px;
  }
</style>
