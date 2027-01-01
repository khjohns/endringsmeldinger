<!--
  Varslene etter punkt 32.2 påberopelsen bygger på, i en sak som finnes (VS-U146 punkt 9 og 10):
  varslene i dokumenter og brev i saken, tidligere krav, og brevet selv. De påberopelsen bygger på fra før,
  er krysset av.
-->
<script lang="ts">
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Avkrysninger from './Avkrysninger.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import { VARSELVALGET } from './tekster';
  import {
    datoeneForVarslene,
    datokontrollen,
    valgteVarsler,
    varselvalgene,
    type OppgittIPaaberopelsen,
  } from './varselvalget';

  let {
    id,
    u,
    valgt = $bindable(),
    underkategori,
    oppgitt,
    feil = null,
  }: {
    id: string;
    u: Utledning;
    /** Uten et valg gjelder de påberopelsen bygger på fra før (`valgteVarsler`). */
    valgt: string[] | undefined;
    /** Forholdet som påberopes. */
    underkategori: string | null;
    oppgitt: OppgittIPaaberopelsen | null;
    feil?: string | null;
  } = $props();

  const valgene = $derived(varselvalgene(u));
  const valgte = $derived(valgteVarsler(u, valgt));
</script>

<div>
  <Avkrysninger
    {id}
    spoersmaal={VARSELVALGET.spoersmaal(underkategori)}
    hjelp={VARSELVALGET.flere(valgene.length)}
    valg={valgene}
    stablet
    erValgt={(v) => valgte.includes(v)}
    onendre={(v, paa) => (valgt = paa ? [...valgte, v] : valgte.filter((x) => x !== v))}
    {feil}
  />
  <Datokontroll tekst={datokontrollen(datoeneForVarslene(u, valgt), oppgitt)} />
</div>
