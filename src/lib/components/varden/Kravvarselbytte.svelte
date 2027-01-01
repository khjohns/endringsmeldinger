<!--
  TE bytter et varsel kravposter i vederlagskravet bygger på, i et kort brev uten en ny versjon av kravet
  (VS-U146 punkt 11). TE velger kravpostene når flere bygger på varselet, og ett eller flere av varslene kjernen sier de
  kan bygge på. Rammen er `Kortbrev`, som for påberopelsen (`Varselbytte`). Kjernen lager brevet og avviser
  det den ikke godtar.
-->
<script lang="ts">
  import { sisteDatoopplysning, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { kravposteneMedVarselet } from '#lib/kjernesak/vederlagskrav.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Avkrysninger from './Avkrysninger.svelte';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import { varselbyttet, type Byttevalg } from './kommandoer';
  import Knapp from './Knapp.svelte';
  import Kortbrev from './Kortbrev.svelte';
  import Melding from './Melding.svelte';
  import { VARSELBREVET, VARSELBYTTE_I_KRAVET, VARSELVALGET } from './tekster';
  import {
    paaberopelsen,
    svaretOmDetGamleIKravet,
    varseletIBrevet,
    varsleneIKravbyttet,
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

  const det = $derived(varseletIBrevet(u, gjelder)!);
  const kravet = $derived(paaberopelsen(u, 'vederlag')!);
  const kravpostene = $derived(kravposteneMedVarselet(u, gjelder));
  const valgte = $derived(kravpostene.filter((p) => valg.poster?.includes(p.id) ?? true));
  const poster = $derived(valgte.map((p) => p.id));
  const betegnelser = $derived((valgte.length ? valgte : kravpostene).map((p) => p.betegnelse));
  const varslene = $derived(varsleneIKravbyttet(u, gjelder, poster));
  const til = $derived(varslene.filter((v) => valg.varsler.includes(v.valg.varsel)));
  const valgetErEndret = $derived(til.length !== valg.varsler.length);
  const svaret = $derived(svaretOmDetGamleIKravet(u, gjelder, til, poster));
  const virkninger = $derived([
    VARSELBYTTE_I_KRAVET.utfallet,
    ...(svaret
      ? [
          VARSELBREVET.svaretGjelder(
            svaret,
            'varselet',
            kjernesak.handlinger.includes('godta:vederlag')
          ),
        ]
      : []),
  ]);
  const mangel = $derived(
    !poster.length
      ? VARSELBYTTE_I_KRAVET.manglerPost
      : valgetErEndret
        ? VARSELBYTTE_I_KRAVET.endret
        : til.length
          ? null
          : varslene.length
            ? VARSELBYTTE_I_KRAVET.mangler(betegnelser)
            : VARSELBYTTE_I_KRAVET.ingen(betegnelser)
  );
</script>

<Kortbrev
  {kjernesak}
  {u}
  spor="vederlag"
  {tittel}
  tekster={VARSELBYTTE_I_KRAVET}
  rader={[
    { dt: VARSELBREVET.kravet, dd: VARSELBREVET.brevet(kravet) },
    { dt: VARSELBREVET.varselet, dd: VARSELBREVET.navnet(det.hjemmel!, det.gjelder) },
    { dt: VARSELBREVET.staarI, dd: VARSELBREVET.brevet(det.varselet), brev: det.varselet.brev },
  ]}
  {virkninger}
  iBrevkontrollen={virkninger}
  {mangel}
  linjer={til.length
    ? [
        ...til.map((v) => VARSELBYTTE_I_KRAVET.linjeNy(v.ref)),
        VARSELBYTTE_I_KRAVET.linjeTidligere(det.varselet),
      ]
    : []}
  kommando={varselbyttet(valg, gjelder, til, poster)}
  bind:forklaring={valg.forklaring}
  onbrevkontroll={(k) =>
    onbrevkontroll({
      ...k,
      kvittering: VARSELBYTTE_I_KRAVET.kvittering(til.map((v) => v.ref)),
    })}
  {onforkast}
>
  {#snippet felt(id, feil)}
    <!-- Får fokus når noe mangler. Er det ikke noe å velge, sier meldingen hvorfor. -->
    <div class="valgene" {id} tabindex="-1">
      {#if kravpostene.length > 1}
        <Avkrysninger
          id={`${id}-poster`}
          spoersmaal={VARSELBYTTE_I_KRAVET.poster}
          valg={kravpostene.map((p) => ({
            verdi: p.id,
            tekst: `${p.betegnelse} ${p.beskrivelse}`,
          }))}
          erValgt={(x) => poster.includes(x)}
          onendre={(x, paa) => (valg.poster = paa ? [...poster, x] : poster.filter((y) => y !== x))}
          stablet
          feil={poster.length ? null : feil}
        />
      {/if}
      {#if poster.length && valgetErEndret}
        <Melding art="feil">{VARSELBYTTE_I_KRAVET.endret}</Melding>
        <Knapp variant="lenke" onclick={() => (valg.varsler = [])}
          >{VARSELBYTTE_I_KRAVET.velgPaaNytt}</Knapp
        >
      {:else if varslene.length}
        <Avkrysninger
          id={`${id}-varsel`}
          spoersmaal={VARSELBYTTE_I_KRAVET.spoersmaal(betegnelser)}
          hjelp={VARSELBYTTE_I_KRAVET.hjelp(kravet)}
          valg={varslene.map((v) => ({
            verdi: v.valg.varsel,
            tekst: VARSELVALGET.navn(v),
            forklaring: VARSELVALGET.sted(v.ref.brev, v).join(' · '),
          }))}
          stablet
          erValgt={(x) => valg.varsler.includes(x)}
          onendre={(x, paa) =>
            (valg.varsler = paa ? [...valg.varsler, x] : valg.varsler.filter((y) => y !== x))}
          {feil}
        />
      {:else if poster.length}
        <Melding art="info" levende={false}>{VARSELBYTTE_I_KRAVET.ingen(betegnelser)}</Melding>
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

<style>
  .valgene {
    display: grid;
    gap: var(--spacing-4);
  }
</style>
