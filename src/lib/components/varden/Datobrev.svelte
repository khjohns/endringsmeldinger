<!--
  Skjemaet for et eget brev der TE oppgir én dato: korrigeringen av datoen i påberopelsen (BF-02A),
  datoen etter punkt 34.1.3 (BF-48) og rettingen av datoen for et varsel i et dokument
  (VS-U146 punkt 11). Rammen er `Kortbrev`. Kalleren eier teksten, regelen for datoen og
  kommandoen (#3345).
-->
<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import Datofelt from './Datofelt.svelte';
  import type { Korrigeringsvalg } from './kommandoer';
  import Kortbrev from './Kortbrev.svelte';
  import { TIDSLINJE } from './tekster';

  type Rammen = ComponentProps<typeof Kortbrev>;
  let {
    tekster,
    dato,
    linjer,
    iTidslinja,
    valg = $bindable(),
    underDatoen,
    ...rammen
  }: Omit<Rammen, 'tekster' | 'mangel' | 'linjer' | 'utfylt' | 'forklaring' | 'felt'> & {
    /** Tekstene som ikke avhenger av opplysningen. */
    tekster: Rammen['tekster'] & { datoHjelp: string };
    /** `feil` er det som hindrer datoen, også før TE har forsøkt. */
    dato: { etikett: string; maks: string; feil: string | null };
    /** Hovedlinjene om en dato uten feil. */
    linjer: (dato: string) => string[];
    /** Navnet på datoen i tidslinja, der den står når den er uten feil. */
    iTidslinja: string;
    /** Datoen er «2026-09-20», og tom før TE har skrevet den. */
    valg: Korrigeringsvalg;
    /** Det som står rett under datofeltet, med ID-en til feltet. */
    underDatoen?: Snippet<[string]>;
  } = $props();
</script>

<Kortbrev
  {...rammen}
  {tekster}
  mangel={dato.feil}
  linjer={dato.feil ? [] : linjer(valg.dato)}
  utfylt={[{ naar: valg.dato, hva: iTidslinja, kilde: TIDSLINJE.nyDato }]}
  bind:forklaring={valg.forklaring}
>
  {#snippet felt(id, feil)}
    <div>
      <Datofelt
        {id}
        etikett={dato.etikett}
        hjelp={tekster.datoHjelp}
        maks={dato.maks}
        bind:verdi={valg.dato}
        paakrevd
        {feil}
      />
      {@render underDatoen?.(id)}
    </div>
  {/snippet}
</Kortbrev>
