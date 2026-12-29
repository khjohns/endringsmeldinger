<!--
  TE viser til varsler fristkravet eller vederlagskravet også bygger på, i et kort brev uten en ny versjon av
  kravet (VS-U163 punkt 2, VS-U164). TE velger blant varslene kjernen sier brevet kan vise til. Rammen er
  `Kortbrev`. Kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import { varselEtterKravet } from '#kjerne/innganger/varselvalget.ts';
  import { sisteDatoopplysning, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Kravspor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Avkrysninger from './Avkrysninger.svelte';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datofelt from './Datofelt.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import { varselhenvisningen, type Henvisningsbrevvalg } from './kommandoer';
  import Kortbrev from './Kortbrev.svelte';
  import Melding from './Melding.svelte';
  import {
    FRISTKRAV,
    VARSELBREVET,
    VARSELHENVISNING,
    VARSELRETTING,
    VARSELRETTING_I_KRAVET,
    VARSELVALGET,
  } from './tekster';
  import { paaberopelsen, varsleneIHenvisningen } from './varselbrevet';
  import { datokontrollen } from './varselvalget';

  let {
    kjernesak,
    u,
    spor,
    tittel,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    spor: Kravspor;
    tittel: string;
    valg: Henvisningsbrevvalg;
    onbrevkontroll: (k: TilBrevkontrollen & { kvittering: string }) => void;
    onforkast: () => void;
  } = $props();

  const kravet = $derived(paaberopelsen(u, spor)!);
  const henvisning = $derived(varsleneIHenvisningen(u, spor, valg));
  const { varslene, valgte } = $derived(henvisning);
  function datofeil(dato: string, senest: string) {
    if (!dato) return VARSELRETTING.skrivDatoen;
    return varselEtterKravet(dato, senest)
      ? VARSELRETTING_I_KRAVET.etterPaaberopelsen(kravet)
      : null;
  }
  const feilDato = $derived(
    henvisning.spor === 'frist'
      ? henvisning.valgte.map((v) => datofeil(v.dato, v.senest)).find(Boolean)
      : null
  );
</script>

<Kortbrev
  {kjernesak}
  {u}
  {spor}
  {tittel}
  tekster={VARSELHENVISNING}
  rader={[{ dt: VARSELBREVET.kravet, dd: VARSELBREVET.brevet(kravet), brev: kravet.brev }]}
  virkninger={[VARSELHENVISNING.utfallet]}
  iBrevkontrollen={[VARSELHENVISNING.utfallet]}
  mangel={feilDato ??
    (valgte.length ? null : varslene.length ? VARSELHENVISNING.mangler : VARSELHENVISNING.ingen)}
  linjer={valgte.map((v) => VARSELHENVISNING.linje(v.ref))}
  kommando={varselhenvisningen(valg, henvisning)}
  bind:forklaring={valg.forklaring}
  onbrevkontroll={(k) =>
    onbrevkontroll({
      ...k,
      kvittering: VARSELHENVISNING.kvittering(valgte.map((v) => v.ref)),
    })}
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
          feil={feilDato ? null : feil}
        />
        {#if henvisning.spor === 'frist'}
          {#each henvisning.valgte as v (v.valg.varsel)}
            {#if !v.fastDato}
              <Datofelt
                id={`${id}-dato-${v.valg.varsel}`}
                etikett={FRISTKRAV.varseldato}
                hjelp={VARSELBREVET.brevet(v.ref)}
                maks={v.senest}
                paakrevd
                feil={feil && datofeil(v.dato, v.senest)}
                bind:verdi={
                  () => v.dato, (dato) => (valg.datoer = { ...valg.datoer, [v.valg.varsel]: dato })
                }
              />
            {/if}
          {/each}
        {/if}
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
