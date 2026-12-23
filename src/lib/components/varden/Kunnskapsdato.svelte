<!--
  TE oppgir datoen TE ble klar over at utgiftene etter punkt 34.1.3 annet ledd ville påløpe, eller
  en annen dato, i et eget brev (BF-48, VS-U86 punkt 14, VS-U82). Skjemaet har utkastkortet,
  varselet og TEs siste opplysning, datofeltet og forklaringen, og panelet til høyre har
  hovedlinjene og «Se brevet før sending», som skjemaet for korrigeringen av datoen
  (`Korrigering.svelte`, U-5). Kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import {
    avsluttetAvTe,
    type Kjernesakkontekst,
    slikDenVises,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { UTSAGNSTITTEL } from '#kjerne/frosset/brevtittel.ts';
  import { utkastetsHode } from './utkastetsHode';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datobrev from './Datobrev.svelte';
  import { kunnskapsdatoen, type Korrigeringsvalg } from './kommandoer';
  import { brevMedElement, brevene, sisteKunnskapsdatoen } from './lesing';
  import { KUNNSKAPSDATO, OPPGITT, dagensDato } from './tekster';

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
    /** Varselet etter § 34.1.3 kjernen tilbyr handlingen for (`oppgi_kunnskapsdato:<id>`). */
    gjelder: string;
    /** Datoen og forklaringen står når TE går til brevkontrollen og tilbake. */
    valg?: Korrigeringsvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** TE har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
  } = $props();
  /** Med det som er falt bort (OV-U144). Handlingene leser `u`. */
  const saken = $derived(slikDenVises(u));

  const siste = $derived(sisteKunnskapsdatoen(u));
  const varselbrevet = $derived(brevMedElement(u, gjelder)!);
  const svarbrevet = $derived.by(() => {
    const s = saken.spor.vederlag.gjeldendeSvar;
    return s ? (brevene(u).find((b) => b.id === s.dokument) ?? null) : null;
  });
  const lukket = $derived(avsluttetAvTe(u));

  // Dagens dato i Oslo, som datofeltet ikke kan gå forbi (U-6).
  const idag = dagensDato();

  const kommando = $derived(kunnskapsdatoen(valg, gjelder));
  const hode = $derived(utkastetsHode(u, UTSAGNSTITTEL.kunnskapsdato));

  // Det som hindrer, med skjemaets ord, før brevkontrollen (U-6, MM-U32). Kjernen avviser det
  // samme med `DATOEN_ER_UENDRET` og `DATO_ETTER_BREVET`.
  const datofeil = $derived(
    !valg.dato
      ? KUNNSKAPSDATO.skrivDatoen
      : siste && valg.dato === siste.dato
        ? KUNNSKAPSDATO.uendret(siste)
        : valg.dato > idag
          ? KUNNSKAPSDATO.etterIdag(valg.dato, idag)
          : null
  );
</script>

<Datobrev
  {kjernesak}
  {u}
  {hode}
  spor="vederlag"
  {kommando}
  {datofeil}
  tekster={KUNNSKAPSDATO}
  etikett={KUNNSKAPSDATO.etikett}
  rader={[
    { dt: KUNNSKAPSDATO.gjelder, dd: KUNNSKAPSDATO.varselet(varselbrevet), brev: varselbrevet },
    { dt: KUNNSKAPSDATO.sisteOpplysning, dd: KUNNSKAPSDATO.opplysningen(siste) },
  ]}
  virkninger={[KUNNSKAPSDATO.straks, ...(lukket ? [KUNNSKAPSDATO.lukket] : [])]}
  virkningerIKontrollen={[KUNNSKAPSDATO.staar(lukket, svarbrevet)].filter((v) => v !== null)}
  linjer={() => [KUNNSKAPSDATO.linjeNy(valg.dato), KUNNSKAPSDATO.linjeTidligere(siste)]}
  utfylt={() => [
    { naar: valg.dato, hva: OPPGITT.klar_over_utgiftene, kilde: KUNNSKAPSDATO.linjeNy(valg.dato) },
  ]}
  bind:valg
  {onbrevkontroll}
  {onforkast}
/>
