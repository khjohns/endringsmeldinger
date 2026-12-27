<!--
  TE retter datoen for et varsel i et dokument, i et kort brev (VS-U146 punkt 11). Rammen er
  `Datobrev`, som for korrigeringen av datoen i påberopelsen. Kjernen lager brevet og avviser det
  den ikke godtar.
-->
<script lang="ts">
  import { sisteDatoopplysning, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datobrev from './Datobrev.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import { varselrettingen, type Korrigeringsvalg } from './kommandoer';
  import { VARSELBREVET, VARSELRETTING } from './tekster';
  import { erLukket, varseletIBrevet, virkningeneAvBrevet } from './varselbrevet';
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
    /** Varselet datoen gjelder (`rette_varseldato:<id>`). */
    gjelder: string;
    valg: Korrigeringsvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
  } = $props();

  const det = $derived(varseletIBrevet(u, gjelder)!);
  const lukket = $derived(erLukket(u));
  // En lukket sak får ikke et nytt svar. Uten forklaringen, så saken ikke regnes på nytt for hvert tegn.
  const etter = $derived(
    lukket || !valg.dato
      ? null
      : kjernesak.forhaandsvist(varselrettingen({ ...valg, forklaring: '' }, gjelder))
  );
  const virkninger = $derived(
    virkningeneAvBrevet(VARSELRETTING.utfallet(lukket), etter, kjernesak.handlinger)
  );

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
  {tittel}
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
>
  {#snippet underDatoen()}
    <Datokontroll tekst={datofeil ? null : datokontrollen([valg.dato], sisteDatoopplysning(u))} />
  {/snippet}
</Datobrev>
