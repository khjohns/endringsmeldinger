<!-- Returen til saksbehandleren, med grunnen og kommentaren (U-14 i BF-56). -->
<script lang="ts">
  import type { Returgrunn } from '#lib/api/godkjenning.ts';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import Melding from '#lib/components/varden/Melding.svelte';
  import Tekstomraade from '#lib/components/varden/Tekstomraade.svelte';
  import Valg from '#lib/components/varden/Valg.svelte';
  import { fokuser, iGruppen } from '#lib/components/varden/mangler.ts';
  import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';

  let {
    saksbehandler,
    grunn = $bindable(),
    kommentar = $bindable(),
    sender,
    feil,
    onreturner,
    onavbryt,
  }: {
    saksbehandler: string;
    grunn: Returgrunn | null;
    kommentar: string;
    sender: boolean;
    /** Hvorfor returen ikke ble lagret. */
    feil: string | null;
    onreturner: (grunn: Returgrunn, kommentar: string | null) => void;
    onavbryt: () => void;
  } = $props();
  const uid = $props.id();
  let kontrollert = $state(false);
  let felt = $state<HTMLTextAreaElement | null>(null);
  const uten = $derived(grunn === 'endres' && !kommentar.trim());

  async function returner() {
    kontrollert = true;
    if (!grunn) return fokuser(() => iGruppen(document.getElementById(`${uid}-grunn`)));
    if (uten) return fokuser(() => felt);
    onreturner(grunn, kommentar.trim() || null);
  }
</script>

<section class="retur" aria-labelledby={`${uid}-tittel`}>
  <div>
    <h2 id={`${uid}-tittel`} tabindex="-1">{T.returnerTil(saksbehandler)}</h2>
    <p class="dempet">{T.ingentingSendes}</p>
  </div>
  <Valg
    navn={`${uid}-grunn`}
    spoersmaal={T.hvorfor}
    stablet
    bind:verdi={grunn}
    valg={[
      { verdi: 'endres' as const, tekst: T.endres },
      {
        verdi: 'fullmakt' as const,
        tekst: T.utenFullmakt,
        forklaring: T.velgerEnAnnen(saksbehandler),
      },
    ]}
    feil={kontrollert && !grunn ? T.velgHvorfor : null}
  />
  <Tekstomraade
    id={`${uid}-kommentar`}
    etikett={T.kommentarTil(saksbehandler)}
    rader={4}
    valgfri={grunn === 'fullmakt'}
    paakrevd={grunn === 'endres'}
    bind:verdi={kommentar}
    bind:felt
    feil={kontrollert && uten ? T.skrivEndring : null}
  />
  {#if feil && !sender}<Melding art="feil"><p>{feil}</p></Melding>{/if}
  <div class="knapper">
    <Knapp variant="primaer" opptatt={sender} onclick={returner}
      >{sender ? T.returnerer : T.returner}</Knapp
    >
    {#if !sender}<Knapp variant="lenke" onclick={onavbryt}>{T.avbryt}</Knapp>{/if}
  </div>
</section>

<style>
  .retur {
    display: grid;
    gap: var(--spacing-5);
    padding: var(--spacing-5);
    border: var(--rule);
    border-radius: var(--r-kort);
    background: var(--surface);
  }
  h2 {
    font-size: 16px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  h2:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  .knapper {
    display: grid;
    gap: var(--spacing-2);
  }
</style>
