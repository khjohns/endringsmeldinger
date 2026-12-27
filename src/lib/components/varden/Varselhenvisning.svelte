<!--
  TE viser til varsler etter punkt 34.1.2 vederlagskravet også bygger på, i et kort brev uten en ny versjon av
  kravet (VS-U163 punkt 2, VS-U164). TE velger blant varslene kjernen sier brevet kan vise til. Rammen er
  `Kortbrev`. Kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import { sisteDatoopplysning, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Avkrysninger from './Avkrysninger.svelte';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import { varselhenvisningen, type Henvisningsbrevvalg } from './kommandoer';
  import Kortbrev from './Kortbrev.svelte';
  import Melding from './Melding.svelte';
  import { VARSELBREVET, VARSELHENVISNING, VARSELVALGET } from './tekster';
  import { paaberopelsen, varsleneIHenvisningen } from './varselbrevet';
  import { datokontrollen } from './varselvalget';

  let {
    kjernesak,
    u,
    tittel,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    tittel: string;
    valg: Henvisningsbrevvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
  } = $props();

  const kravet = $derived(paaberopelsen(u, 'vederlag')!);
  const varslene = $derived(varsleneIHenvisningen(u));
  const valgte = $derived(varslene.filter((v) => valg.varsler.includes(v.valg.varsel)));
</script>

<Kortbrev
  {kjernesak}
  {u}
  spor="vederlag"
  {tittel}
  tekster={VARSELHENVISNING}
  rader={[{ dt: VARSELBREVET.kravet, dd: VARSELBREVET.brevet(kravet), brev: kravet.brev }]}
  virkninger={[VARSELHENVISNING.utfallet]}
  iBrevkontrollen={[VARSELHENVISNING.utfallet]}
  mangel={valgte.length
    ? null
    : varslene.length
      ? VARSELHENVISNING.mangler
      : VARSELHENVISNING.ingen}
  linjer={valgte.map((v) => VARSELHENVISNING.linje(v.ref))}
  kommando={varselhenvisningen(valg, valgte)}
  bind:forklaring={valg.forklaring}
  {onbrevkontroll}
  {onforkast}
>
  {#snippet felt(id, feil)}
    <!-- Får fokus når noe mangler. Er det ikke noe å velge, sier meldingen hvorfor. -->
    <div {id} tabindex="-1">
      {#if varslene.length}
        <Avkrysninger
          id={`${id}-varslene`}
          spoersmaal={VARSELHENVISNING.spoersmaal}
          hjelp={VARSELHENVISNING.hjelp(kravet)}
          valg={varslene.map((v) => ({
            verdi: v.valg.varsel,
            tekst: VARSELVALGET.navn(v),
            forklaring: VARSELVALGET.sted(v.ref.brev, v),
          }))}
          erValgt={(x) => valg.varsler.includes(x)}
          onendre={(x, paa) =>
            (valg.varsler = paa ? [...valg.varsler, x] : valg.varsler.filter((y) => y !== x))}
          stablet
          {feil}
        />
      {:else}
        <Melding art="info" levende={false}>{VARSELHENVISNING.ingen}</Melding>
      {/if}
      <Datokontroll
        tekst={datokontrollen(
          valgte.map((v) => v.dato),
          sisteDatoopplysning(u)
        )}
      />
    </div>
  {/snippet}
</Kortbrev>
