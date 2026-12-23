<!--
  TE korrigerer datoen pålegget ble mottatt, eller når TE ble klar over forholdet, i et eget brev
  (BF-02A, BF-02C og BF-02D; MM-U59 punkt 10, 11 og 24). Skjemaet har utkastkortet, opplysningen
  som korrigeres, datofeltet og forklaringen, og panelet til høyre har hovedlinjene og «Se brevet
  før sending». Brevet sendes fra brevkontrollen, som de andre brevene (svaret på S-4b i BF-10,
  oppdragsgiver 06.11). Kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import { avsluttetAvTe, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { korrigeringstittel } from '#kjerne/frosset/brevtittel.ts';
  import { utkastetsHode } from './utkastetsHode';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datobrev from './Datobrev.svelte';
  import { korrigeringen, type Korrigeringsvalg } from './kommandoer';
  import { brevene, datoopplysningene } from './lesing';
  import { FORHOLDET, KORRIGERING, dagensDato } from './tekster';

  let {
    kjernesak,
    u,
    gjelder,
    valg = $bindable({ dato: '', forklaring: '' }),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Opplysningen som korrigeres, TEs siste (`korrigere:<id>`). */
    gjelder: string;
    /** Datoen og forklaringen står når TE går til brevkontrollen og tilbake. */
    valg?: Korrigeringsvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** TE har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
  } = $props();

  const opplysningen = $derived(datoopplysningene(u).find((o) => o.id === gjelder)!);
  const svarbrevet = $derived.by(() => {
    const s = u.spor.forhold.gjeldendeSvar;
    return s ? (brevene(u).find((b) => b.id === s.dokument) ?? null) : null;
  });
  const lukket = $derived(avsluttetAvTe(u));

  // Dagens dato i Oslo, som datofeltet ikke kan gå forbi (U-3).
  const idag = dagensDato();

  const kommando = $derived(korrigeringen(valg, opplysningen));
  const hode = $derived(utkastetsHode(u, korrigeringstittel(opplysningen.hva)));

  // Det som hindrer, med skjemaets ord, før brevkontrollen (U-3, MM-U32). Kjernen avviser det
  // samme med `DATOEN_ER_UENDRET` og datosperren.
  const datofeil = $derived(
    !valg.dato
      ? KORRIGERING.skrivDatoen(opplysningen.hva)
      : valg.dato === opplysningen.dato
        ? KORRIGERING.uendret(opplysningen)
        : valg.dato > idag
          ? KORRIGERING.etterIdag
          : null
  );
</script>

<Datobrev
  {kjernesak}
  {u}
  {hode}
  spor="forhold"
  {kommando}
  {datofeil}
  tekster={KORRIGERING}
  etikett={KORRIGERING.nyDato(opplysningen.hva)}
  rader={[
    { dt: KORRIGERING.duKorrigerer, dd: KORRIGERING.opplysningen(opplysningen) },
    {
      dt: KORRIGERING.oppgittI,
      dd: KORRIGERING.brevet(opplysningen.brev),
      brev: opplysningen.brev,
    },
  ]}
  virkninger={[KORRIGERING.straks, ...(lukket ? [KORRIGERING.lukket] : [])]}
  virkningerIKontrollen={[FORHOLDET.korrigeringenStaar(lukket, svarbrevet)].filter(
    (v) => v !== null
  )}
  linjer={() => [
    KORRIGERING.linjeNy(opplysningen.hva, valg.dato),
    KORRIGERING.linjeTidligere(opplysningen),
  ]}
  bind:valg
  {onbrevkontroll}
  {onforkast}
/>
