<!--
  TE korrigerer datoen pålegget ble mottatt, eller når TE ble klar over forholdet, i et eget brev
  (BF-02A, BF-02C og BF-02D; MM-U59 punkt 10, 11 og 24). Skjemaet har utkastkortet, opplysningen
  som korrigeres, datofeltet og forklaringen, og panelet til høyre har hovedlinjene og «Se brevet
  før sending». Brevet sendes fra brevkontrollen, som de andre brevene (svaret på S-4b i BF-10,
  oppdragsgiver 06.11). Kjernen lager brevet og avviser det den ikke godtar.
-->
<script lang="ts">
  import {
    erEtterBrevet,
    sakenErAapen,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import { korrigeringstittel } from '#kjerne/frosset/brevtittel.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import type { OppgittDatofelt } from '#kjerne/typer.ts';
  import Datobrev from './Datobrev.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import Knapp from './Knapp.svelte';
  import { fokuser } from './mangler';
  import { datoeneForVarslene, datokontrollen } from './varselvalget';
  import { annenDatoEnn, korrigeringen, type Korrigeringsvalg } from './kommandoer';
  import { brevene, datoopplysningene } from './lesing';
  import { FORHOLDET, KORRIGERING, OPPGITT, VARSELVALGET } from './tekster';
  import { iDagIOslo } from './dagen.svelte';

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
  const lukket = $derived(!sakenErAapen(u));

  // Korrigeringen kan også rette hva datoen gjelder, når kategorien kan ha begge (VS-U146 punkt 17).
  const hva = $derived(valg.hva ?? opplysningen.hva);
  const annenDato = $derived(annenDatoEnn(u, hva));
  async function byttHva(til: OppgittDatofelt, felt: string) {
    valg.hva = til;
    await fokuser(() => document.getElementById(felt));
  }

  // Dagens dato i Oslo, som datofeltet ikke kan gå forbi (U-3).
  const idag = $derived(iDagIOslo());

  // Det som hindrer, med skjemaets ord, før brevkontrollen (U-3, MM-U32). Kjernen avviser det
  // samme med `DATOEN_ER_UENDRET` og datosperren.
  const datofeil = $derived(
    !valg.dato
      ? KORRIGERING.skrivDatoen(hva)
      : hva === opplysningen.hva && valg.dato === opplysningen.dato
        ? KORRIGERING.uendret(opplysningen)
        : erEtterBrevet(valg.dato, idag)
          ? KORRIGERING.etterIdag
          : null
  );
</script>

<Datobrev
  {kjernesak}
  {u}
  spor="forhold"
  tittel={korrigeringstittel(hva)}
  tekster={KORRIGERING}
  rader={[
    { dt: KORRIGERING.duKorrigerer, dd: KORRIGERING.opplysningen(opplysningen) },
    {
      dt: KORRIGERING.oppgittI,
      dd: KORRIGERING.brevet(opplysningen.brev),
      brev: opplysningen.brev,
    },
  ]}
  virkninger={[KORRIGERING.straks, ...(lukket ? [KORRIGERING.lukket] : [])]}
  iBrevkontrollen={[FORHOLDET.korrigeringenStaar(lukket, svarbrevet)].filter((v) => v !== null)}
  dato={{ etikett: KORRIGERING.nyDato(hva), maks: idag, feil: datofeil }}
  linjer={(dato) => [KORRIGERING.linjeNy(hva, dato), KORRIGERING.linjeTidligere(opplysningen)]}
  iTidslinja={OPPGITT[hva]}
  kommando={korrigeringen(valg, opplysningen)}
  bind:valg
  {onbrevkontroll}
  {onforkast}
>
  {#snippet underDatoen(felt)}
    {#if annenDato}
      <div class="bytt">
        <Knapp variant="lenke" kompakt onclick={() => byttHva(annenDato, felt)}
          >{VARSELVALGET.byttDato[annenDato]}</Knapp
        >
      </div>
    {/if}
    <Datokontroll
      tekst={datofeil
        ? null
        : datokontrollen(datoeneForVarslene(u, undefined), { felt: hva, dato: valg.dato })}
    />
  {/snippet}
</Datobrev>

<style>
  .bytt {
    margin-top: var(--spacing-2);
  }
</style>
