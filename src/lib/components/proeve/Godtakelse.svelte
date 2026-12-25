<!--
  Totalentreprenørens godtakelse i prøven (#3498): hva partene blir enige om for hver kravpost.
  Tallene er brevets egne (F1). Har saken et dokument med en godtakelse, spør skjemaet om det.
-->
<script lang="ts">
  import type { SendBrev } from '#kjerne/proeve/kommando.ts';
  import Spoersmaal from '#lib/components/varden/Spoersmaal.svelte';
  import Valg from '#lib/components/varden/Valg.svelte';
  import { dato } from '#lib/components/varden/tekster/index.ts';
  import Skjemaramme from './Skjemaramme.svelte';
  import type { Proevesak } from './sak.svelte';

  let { sak, onferdig }: { sak: Proevesak; onferdig: () => void } = $props();
  const dokumentene = $derived(
    sak.saken.dokumenter.filter((d) =>
      d.innhold.some((i) => i.avsender === 'TE' && i.art === 'godtakelse')
    )
  );
  let foer = $state<string | null>(null);
  const kommando = $derived<SendBrev>({
    type: 'send_brev',
    aksept: {
      svar: sak.saken.stilling.vederlag.svar?.id ?? '',
      ...(foer ? { foerst_gitt: foer } : {}),
    },
  });
</script>

<Skjemaramme
  {sak}
  tittel="Godta byggherrens svar"
  {kommando}
  mottaker="byggherren"
  sendetekst="Godta svaret"
  {onferdig}
>
  {#snippet felter()}
    <Spoersmaal id="godtar" tittel="Det du godtar">
      <p>Du godtar hele svaret, med innsigelsen. Brevet viser beløpet for hver kravpost.</p>
      {#if dokumentene.length}
        <Valg
          navn="foerst-gitt"
          spoersmaal="Godtok totalentreprenøren svaret før dette brevet?"
          hjelp="Brevet sier når svaret først ble godtatt."
          valg={dokumentene.map((d) => ({
            verdi: d.id,
            tekst: `I e-posten av ${dato(d.sendt)}`,
          }))}
          stablet
          valgfri
          avkrysning={dokumentene.length === 1}
          bind:verdi={foer}
        />
      {/if}
    </Spoersmaal>
  {/snippet}
</Skjemaramme>
