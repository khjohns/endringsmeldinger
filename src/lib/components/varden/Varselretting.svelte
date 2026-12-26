<!--
  TE retter datoen for et varsel i et dokument, i et kort brev (VS-U146 punkt 11). Rammen er
  `Datobrev`, som for korrigeringen av datoen i påberopelsen. Kjernen lager brevet og avviser det
  den ikke godtar.
-->
<script lang="ts">
  import { avsluttetAvTe, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { UTSAGNSTITTEL } from '#kjerne/frosset/brevtittel.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datobrev from './Datobrev.svelte';
  import { varselrettingen, type Korrigeringsvalg } from './kommandoer';
  import { VARSELBREVET, VARSELRETTING } from './tekster';
  import { svaretOmVarselet, varseletIBrevet } from './varselbrevet';

  let {
    kjernesak,
    u,
    gjelder,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Varselet datoen gjelder (`rette_varseldato:<id>`). */
    gjelder: string;
    valg: Korrigeringsvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
  } = $props();

  const det = $derived(varseletIBrevet(u, gjelder)!);
  const lukket = $derived(avsluttetAvTe(u));
  const svaret = $derived(svaretOmVarselet(u, gjelder));
  const virkninger = $derived([
    VARSELRETTING.utfallet(lukket),
    ...(svaret && !lukket
      ? [
          VARSELBREVET.svaretGjelder(
            svaret,
            'datoen',
            kjernesak.handlinger.includes('godta:forhold')
          ),
        ]
      : []),
  ]);

  // Det som hindrer, med skjemaets ord, før brevkontrollen (MM-U32). Kjernen avviser det samme med
  // `DATOEN_ER_UENDRET` og `VARSEL_ETTER_KRAVET`.
  const datofeil = $derived(
    !valg.dato
      ? VARSELRETTING.skrivDatoen
      : valg.dato === det.varselet.dato
        ? VARSELRETTING.uendret(valg.dato)
        : valg.dato > det.paaberopelsen.dato
          ? VARSELRETTING.etterPaaberopelsen(det.paaberopelsen)
          : null
  );
</script>

<Datobrev
  {kjernesak}
  {u}
  spor="forhold"
  tittel={UTSAGNSTITTEL.retting_av_varseldato}
  tekster={VARSELRETTING}
  rader={[
    {
      dt: VARSELBREVET.staarI,
      dd: VARSELBREVET.brevet(det.varselet),
      brev: det.varselet.brev,
    },
    { dt: VARSELRETTING.oppgitt, dd: VARSELRETTING.dato(det.varselet.dato) },
  ]}
  {virkninger}
  iBrevkontrollen={virkninger}
  dato={{ etikett: VARSELRETTING.nyDato, maks: det.paaberopelsen.dato, feil: datofeil }}
  linjer={(dato) => [VARSELRETTING.linjeNy(dato), VARSELRETTING.linjeTidligere(det.varselet.dato)]}
  iTidslinja={VARSELRETTING.iTidslinja}
  kommando={varselrettingen(valg, gjelder)}
  bind:valg
  {onbrevkontroll}
  {onforkast}
/>
