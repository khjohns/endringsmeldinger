<!--
  Tidslinja ved siden av et skjema (U-10 til U-14 i BF-52): datoene i forholdet og i kravet brevet
  gjelder, datoene parten fyller ut, og fristene. Med flere enn ti oppføringer står de brevet bygger på.
-->
<script lang="ts">
  import type { Regelsett } from '#kjerne/regler/regelsett.ts';
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Tidslinje from './Tidslinje.svelte';
  import { akseptfristlinjen, tidslinjelinjene, type Utfyltlinje } from './tidslinjelinjene';
  import type { Fristlinje } from './varsellinjene';

  let {
    u,
    spor,
    regler,
    utfylt,
    frister = [],
    gjelder,
    aapen = true,
  }: {
    u: Utledning;
    /** Sporet brevet gjelder. Forholdet står alltid. */
    spor: Spor;
    regler?: Regelsett;
    /** Datoene parten fyller ut, og dagen brevet sendes. */
    utfylt: Utfyltlinje[];
    /** Fristene i kontrakten. Akseptfristen kommer i tillegg (U-14). */
    frister?: Fristlinje[];
    /** Brevet skjemaet gjelder, som står også når tidslinja er kortet ned (U-13). */
    gjelder?: string;
    aapen?: boolean;
  } = $props();
</script>

<Tidslinje
  linjer={tidslinjelinjene(u, spor, regler, gjelder)}
  {utfylt}
  frister={[...frister, ...akseptfristlinjen(u, spor)]}
  {aapen}
/>
