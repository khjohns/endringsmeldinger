<!--
  TE retter datoen for et varsel eller et krav TE har lagt til som korrespondanse, i et eget brev
  (BF-50, MM-U59 punkt 8 og 18, MM-U63). Skjemaet har utkastkortet, varselet eller kravet med
  datoen som gjelder, datofeltet og forklaringen, og panelet til høyre har hovedlinjene og «Se
  brevet før sending», som korrigeringen av datoen (`Korrigering.svelte`, U-2). Kjernen lager
  brevet og avviser det den ikke godtar, også en dato før påberopelsen (D-7).
-->
<script lang="ts">
  import { RETTINGSTITTEL } from '#kjerne/frosset/brevtittel.ts';
  import {
    avsluttetAvTe,
    elementenesSpor,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { utkastetsHode } from './utkastetsHode';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datobrev from './Datobrev.svelte';
  import { rettingen, type Korrigeringsvalg } from './kommandoer';
  import { datorettingene } from './lesing';
  import { RETTING, dagensDato } from './tekster';

  let {
    kjernesak,
    u,
    gjelder,
    endringsordre,
    valg = $bindable({ dato: '', forklaring: '' }),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Varselet eller kravet kjernen tilbyr handlingen for (`rette_datoen:<id>`). */
    gjelder: string;
    endringsordre?: string;
    /** Datoen og forklaringen står når TE går til brevkontrollen og tilbake. */
    valg?: Korrigeringsvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** TE har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
  } = $props();

  // Kalleren viser skjemaet bare når kjernen tilbyr handlingen, og da finnes datoene.
  const r = $derived(datorettingene(u, gjelder)!);
  const gjeldende = $derived(r.datoene.at(-1)!);
  const lukket = $derived(avsluttetAvTe(u));
  const spor = $derived(elementenesSpor(u).get(gjelder) ?? 'forhold');

  // Dagens dato i Oslo, som datofeltet ikke kan gå forbi (U-9).
  const idag = dagensDato();

  const kommando = $derived(rettingen(valg, gjelder));
  const hode = $derived(utkastetsHode(u, RETTINGSTITTEL[r.det.art]));

  // Det som hindrer, med skjemaets ord, før brevkontrollen (U-9). Kjernen avviser det samme med
  // `DATOEN_ER_UENDRET` og `DATO_ETTER_BREVET`, og en dato før påberopelsen med sin egen melding.
  const datofeil = $derived(
    !valg.dato
      ? RETTING.skrivDatoen
      : valg.dato === gjeldende.dato
        ? RETTING.uendret(r.det, gjeldende)
        : valg.dato > idag
          ? RETTING.etterIdag(valg.dato, idag)
          : null
  );
</script>

<Datobrev
  {kjernesak}
  {u}
  {hode}
  {spor}
  {kommando}
  {datofeil}
  tekster={RETTING}
  etikett={RETTING.etikett(r.det)}
  rader={[
    { dt: RETTING.detRad(r.det), dd: RETTING.brevet(r.brev), brev: r.brev },
    { dt: RETTING.sendtRad, dd: RETTING.sendtVerdi(gjeldende) },
  ]}
  virkninger={[
    RETTING.straks,
    ...(lukket ? [RETTING.lukket] : []),
    ...(endringsordre ? [RETTING.endringsordre(endringsordre)] : []),
  ]}
  linjer={() => [RETTING.linjeNy(valg.dato), RETTING.linjeGjelder(gjeldende)]}
  utfylt={() => [{ naar: valg.dato, hva: RETTING.tidslinje(r.det), kilde: RETTING.tidslinjeKilde }]}
  bind:valg
  {onbrevkontroll}
  {onforkast}
/>
