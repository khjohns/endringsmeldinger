<!--
  Tidslinja ved siden av et skjema (U-10 til U-14 i BF-52): datoene i forholdet og i kravet brevet
  gjelder, datoene parten fyller ut, og fristene. Med flere enn ti oppføringer står de brevet bygger på.
-->
<script lang="ts">
  import type { Regelsett } from '#kjerne/regler/regelsett.ts';
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { sakenPaaDagen } from '#lib/kjernesak/kontekst.svelte.ts';
  import Tidslinje from './Tidslinje.svelte';
  import { akseptfristlinjen, tidslinjelinjene } from './tidslinjelinjene';
  import type { Fristlinje } from './varsellinjene';

  let {
    u,
    spor,
    regler,
    svaretSendt = null,
    utfylt,
    frister = [],
    aapen = true,
  }: {
    u: Utledning;
    /** Sporet brevet gjelder. Forholdet står alltid. */
    spor: Spor;
    regler?: Regelsett;
    /** Dagen et svar lagt til oppgir at det ble sendt. Saken leses slik den var den dagen (G-10). */
    svaretSendt?: string | null;
    /** Datoene parten fyller ut, og dagen brevet sendes. */
    utfylt: { naar: string; hva: string; kilde: string }[];
    /** Fristene i kontrakten. Akseptfristen kommer i tillegg (U-14). */
    frister?: Fristlinje[];
    aapen?: boolean;
  } = $props();

  const paaDagen = $derived(sakenPaaDagen(u, svaretSendt));
</script>

<Tidslinje
  linjer={tidslinjelinjene(paaDagen, spor, regler)}
  {utfylt}
  frister={[...frister, ...akseptfristlinjen(paaDagen, spor)]}
  {aapen}
/>
