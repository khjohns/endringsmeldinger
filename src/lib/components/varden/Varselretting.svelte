<!--
  TE retter datoen for et varsel i et dokument, i et kort brev (VS-U146 punkt 11). Rammen er
  `Datobrev`, som for korrigeringen av datoen i påberopelsen. Kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import { varselEtterKravet } from '#kjerne/innganger/varselvalget.ts';
  import { sisteDatoopplysning, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { lukningen } from './lesing';
  import { VARSELSPOR } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datobrev from './Datobrev.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import { varselrettingen, type Korrigeringsvalg } from './kommandoer';
  import { VARSELBREVET, VARSELRETTING, VARSELRETTING_I_KRAVET } from './tekster';
  import { svaretMedDatoen, varseletIBrevet, virkningeneAvBrevet } from './varselbrevet';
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
  const spor = $derived(VARSELSPOR[det.hjemmel ?? '32.2']);
  const T = $derived(det.hjemmel ? VARSELRETTING_I_KRAVET : VARSELRETTING);
  const lukning = $derived(lukningen(u));
  const kanGodtas = $derived(kjernesak.handlinger.includes(`godta:${spor}`));
  // En lukket sak får ikke et nytt svar. Uten forklaringen, så saken ikke regnes på nytt for hvert tegn.
  const etter = $derived(
    lukning || !valg.dato || det.hjemmel
      ? null
      : kjernesak.forhaandsvist(varselrettingen({ ...valg, forklaring: '' }, gjelder))
  );
  const svaretPaaKravet = $derived(
    spor !== 'forhold' && !lukning ? svaretMedDatoen(u, spor, gjelder) : null
  );
  const virkninger = $derived([
    ...virkningeneAvBrevet(T.utfallet(lukning), etter, kjernesak.handlinger),
    ...(svaretPaaKravet ? [VARSELBREVET.svaretGjelder(svaretPaaKravet, 'datoen', kanGodtas)] : []),
  ]);

  // Det som hindrer, med skjemaets ord, før brevkontrollen (MM-U32). Kjernen avviser det samme med
  // `DATOEN_ER_UENDRET` og `VARSEL_ETTER_KRAVET`.
  const datofeil = $derived(
    !valg.dato
      ? T.skrivDatoen
      : valg.dato === det.varselet.dato
        ? T.uendret(valg.dato)
        : varselEtterKravet(valg.dato, det.paaberopelsen.dato)
          ? T.etterPaaberopelsen(det.paaberopelsen)
          : null
  );
</script>

<Datobrev
  {kjernesak}
  {u}
  {spor}
  {tittel}
  tekster={T}
  rader={[
    ...(det.hjemmel
      ? [{ dt: VARSELBREVET.varselet, dd: VARSELBREVET.navnet(det.hjemmel, det.gjelder) }]
      : []),
    {
      dt: VARSELBREVET.staarI,
      dd: VARSELBREVET.brevet(det.varselet),
      brev: det.varselet.brev,
    },
    { dt: T.oppgitt, dd: T.dato(det.varselet.dato) },
  ]}
  {virkninger}
  iBrevkontrollen={virkninger}
  dato={{ etikett: T.nyDato, maks: det.paaberopelsen.dato, feil: datofeil }}
  linjer={(dato) => [T.linjeNy(dato), T.linjeTidligere(det.varselet.dato)]}
  iTidslinja={T.iTidslinja}
  kommando={varselrettingen(valg, gjelder)}
  bind:valg
  {onbrevkontroll}
  {onforkast}
>
  {#snippet underDatoen()}
    <Datokontroll tekst={datofeil ? null : datokontrollen([valg.dato], sisteDatoopplysning(u))} />
  {/snippet}
</Datobrev>
