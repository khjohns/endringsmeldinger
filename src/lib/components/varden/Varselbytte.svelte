<!--
  TE bytter varselet påberopelsen bygger på, i et kort brev uten en ny versjon av påberopelsen
  (VS-U146 punkt 11). TE velger blant varslene i saken. Rammen er `Kortbrev`. Kjernen lager brevet og
  avviser det den ikke godtar.
-->
<script lang="ts">
  import { underkategorien } from './lesing';
  import { sisteDatoopplysning, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Avkrysninger from './Avkrysninger.svelte';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import { varselbyttet, type Byttevalg } from './kommandoer';
  import Knapp from './Knapp.svelte';
  import Kortbrev from './Kortbrev.svelte';
  import Melding from './Melding.svelte';
  import { VARSELBREVET, VARSELBYTTE, VARSELVALGET } from './tekster';
  import {
    paaberopelsen,
    varseletIBrevet,
    varsleneIByttet,
    virkningeneAvBrevet,
  } from './varselbrevet';
  import { datokontrollen } from './varselvalget';

  let {
    kjernesak,
    u,
    tittel,
    gjelder,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    tittel: string;
    /** Varselet som byttes (`bytte_varsel:<id>`). */
    gjelder: string;
    valg: Byttevalg;
    onbrevkontroll: (k: TilBrevkontrollen & { kvittering: string }) => void;
    onforkast: () => void;
  } = $props();

  const fra = $derived(varseletIBrevet(u, gjelder)!.varselet);
  const kravet = $derived(paaberopelsen(u)!);
  const varslene = $derived(varsleneIByttet(u));
  const valgte = $derived(varslene.filter((v) => valg.varsler.includes(v.valg.varsel)));
  const valgetErEndret = $derived(valgte.length !== valg.varsler.length);
  const til = $derived(valgetErEndret ? [] : valgte);
  // Uten forklaringen, så saken ikke regnes på nytt for hvert tegn.
  const etter = $derived(
    til.length
      ? kjernesak.forhaandsvist(varselbyttet({ ...valg, forklaring: '' }, gjelder, til))
      : null
  );
  const virkninger = $derived(
    virkningeneAvBrevet(VARSELBYTTE.utfallet, etter, kjernesak.handlinger)
  );
</script>

<Kortbrev
  {kjernesak}
  {u}
  spor="forhold"
  {tittel}
  tekster={VARSELBYTTE}
  rader={[
    { dt: VARSELBREVET.paaberopelsen, dd: VARSELBREVET.brevet(kravet) },
    { dt: VARSELBREVET.staarI, dd: VARSELBREVET.brevet(fra), brev: fra.brev },
  ]}
  {virkninger}
  iBrevkontrollen={virkninger}
  mangel={valgetErEndret
    ? VARSELBYTTE.endret
    : til.length
      ? null
      : varslene.length
        ? VARSELVALGET.mangler
        : VARSELBYTTE.ingen}
  linjer={til.length
    ? [...til.map((v) => VARSELBYTTE.linjeNy(v.ref)), VARSELBYTTE.linjeTidligere(fra)]
    : []}
  kommando={varselbyttet(valg, gjelder, til)}
  bind:forklaring={valg.forklaring}
  onbrevkontroll={(k) =>
    onbrevkontroll({
      ...k,
      kvittering: VARSELBYTTE.kvittering(til.map((v) => v.ref)),
    })}
  {onforkast}
>
  {#snippet felt(id, feil)}
    <!-- Får fokus når noe mangler. Er det ikke noe å velge, sier meldingen hvorfor. -->
    <div {id} tabindex="-1">
      {#if valgetErEndret}
        <Melding art="feil">{VARSELBYTTE.endret}</Melding>
        <Knapp variant="lenke" onclick={() => (valg.varsler = [])}>{VARSELBYTTE.velgPaaNytt}</Knapp>
      {:else if varslene.length}
        <Avkrysninger
          id={`${id}-varsel`}
          spoersmaal={VARSELVALGET.spoersmaal(underkategorien(u))}
          hjelp={VARSELBYTTE.hjelp(kravet, varslene.length)}
          valg={varslene.map((v) => ({
            verdi: v.valg.varsel,
            ...VARSELVALGET.valget(v.ref.brev, v),
          }))}
          stablet
          erValgt={(x) => valg.varsler.includes(x)}
          onendre={(x, paa) =>
            (valg.varsler = paa ? [...valg.varsler, x] : valg.varsler.filter((y) => y !== x))}
          {feil}
        />
      {:else}
        <Melding art="info" levende={false}>{VARSELBYTTE.ingen}</Melding>
      {/if}
      <Datokontroll
        tekst={datokontrollen(
          til.map((v) => v.dato),
          sisteDatoopplysning(u)
        )}
      />
    </div>
  {/snippet}
</Kortbrev>
