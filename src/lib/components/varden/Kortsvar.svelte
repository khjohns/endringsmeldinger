<!-- Spørsmålet om varselet med de tidligere svarene over. -->
<script lang="ts">
  import type { Begrunnelsesfeltet, SvarISkjemaet } from './innsigelser';
  import Knapperad from './Knapperad.svelte';
  import Svarhistorikk from './Svarhistorikk.svelte';

  let {
    navn,
    spoersmaal,
    valg,
    verdi = $bindable(null),
    tidligere = [],
    felt = null,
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
    /** Feltet «Vis til» setter inn i. */
    felt?: Begrunnelsesfeltet | null;
    valgfri?: boolean;
    hjelp?: string;
    feil?: string | null;
    beskrevetAv?: string;
    /** Se `Svarhistorikk`. */
    naa?: readonly string[];
  } = $props();

  const standpunktet = $derived(`${navn}-standpunkt`);
  const beskrivelsen = $derived(
    [tidligere.length ? standpunktet : undefined, beskrevetAv].filter(Boolean).join(' ') ||
      undefined
  );
</script>

<Svarhistorikk id={standpunktet} {tidligere} {naa} {felt} innsigelse={verdi === false} />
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
