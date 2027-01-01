<!-- Spørsmålet om varselet med de tidligere svarene over. -->
<script lang="ts">
  import type { SvarISkjemaet } from './innsigelser';
  import Knapperad from './Knapperad.svelte';
  import TidligereInnsigelse from './TidligereInnsigelse.svelte';

  let {
    navn,
    spoersmaal,
    valg,
    verdi = $bindable(null),
    tidligere = [],
    tittel = null,
    valgfri = false,
    hjelp,
    feil = null,
    beskrevetAv,
    naa,
  }: {
    navn: string;
    spoersmaal: string;
    /** `verdi` er om varselet kom i tide. */
    valg: { verdi: boolean; tekst: string }[];
    verdi: boolean | null;
    tidligere?: readonly SvarISkjemaet[];
    /** Navnet på varselet foran innsigelsen, når spørsmålet ikke har en egen overskrift. */
    tittel?: string | null;
    valgfri?: boolean;
    hjelp?: string;
    feil?: string | null;
    beskrevetAv?: string;
    /** Se `TidligereInnsigelse`. */
    naa?: readonly string[];
  } = $props();

  const standpunktet = $derived(`${navn}-standpunkt`);
  const beskrivelsen = $derived(
    [tidligere.length ? standpunktet : undefined, beskrevetAv].filter(Boolean).join(' ') ||
      undefined
  );
</script>

<TidligereInnsigelse id={standpunktet} {tidligere} {tittel} {naa} />
<Knapperad
  {navn}
  {spoersmaal}
  beskrevetAv={beskrivelsen}
  {valgfri}
  {hjelp}
  {valg}
  bind:verdi
  {feil}
/>
