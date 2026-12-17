<!--
  Spørsmålet om byggherren alt har svart utenfor løsningen, i svaret på vederlag eller frist mens
  påberopelsen av forholdet ikke er besvart (OV-U45, U-9 og D-10 i BF-08, prototypen
  `forholdssvar.html`, `#henvisning`). «Nei» gir forbeholdet, og «Ja» gir henvisningen til
  dokumentet: korrespondanse fra byggherren i saken, eller typen, datoen og en kort beskrivelse.
  Ingenting er forhåndsvalgt.
-->
<script lang="ts">
  import { DOKUMENTTYPER } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Datofelt from './Datofelt.svelte';
  import Knapperad from './Knapperad.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Valg from './Valg.svelte';
  import { brevene, type Brevet } from './lesing';
  import { feltene, type SvaretUtenfor } from './svaretutenfor';
  import { LEGG_TIL, SVARET_UTENFOR } from './tekster';

  let {
    u,
    uid,
    dokumenter,
    svaret = $bindable(),
    feil,
    idag,
  }: {
    u: Utledning;
    /** Starten på ID-ene, den samme som skjemaet gir manglene (`manglerI`). */
    uid: string;
    /** Korrespondansen fra byggherren som kan velges (`dokumentene`). */
    dokumenter: Brevet[];
    svaret: SvaretUtenfor;
    feil: (id: string) => string | null;
    /** Den seneste datoen som kan velges, som `YYYY-MM-DD`. */
    idag: string;
  } = $props();

  const id = $derived(feltene(uid));
  const alle = $derived(brevene(u));
  const krav = $derived(u.spor.forhold.gjeldendeKrav);
  const gjeldende = $derived(alle.find((b) => b.id === krav?.dokument));
  const eldreKrav = $derived(
    krav?.erstatter ? u.spor.forhold.krav.find((k) => k.id === krav.erstatter) : undefined
  );
  const eldre = $derived(alle.find((b) => b.id === eldreKrav?.dokument));
  const ikkeLagtTil = $derived(!dokumenter.length || svaret.dokument === '');
  const svarvalg = $derived([
    { verdi: true, tekst: SVARET_UTENFOR.ja(gjeldende) },
    { verdi: false, tekst: SVARET_UTENFOR.nei(gjeldende) },
  ]);
  const dokumentvalg = $derived([
    ...dokumenter.map((b) => ({
      verdi: b.id,
      tekst: b.beskrivelse ?? LEGG_TIL.sammeValg(b),
      forklaring: LEGG_TIL.sammeSendt(b),
    })),
    { verdi: '', tekst: SVARET_UTENFOR.ikkeLagtTil },
  ]);
  const typevalg = DOKUMENTTYPER.map((t) => ({ verdi: t, tekst: SVARET_UTENFOR.typene[t] }));
</script>

<section class="svaret-utenfor" aria-labelledby={`${uid}-ikke-besvart`}>
  <p class="ikke-besvart" id={`${uid}-ikke-besvart`}>
    {gjeldende ? SVARET_UTENFOR.ikkeBesvart(gjeldende) : SVARET_UTENFOR.ikkeBesvartUten}
  </p>
  <Knapperad
    navn={id.svart}
    spoersmaal={gjeldende ? SVARET_UTENFOR.spoersmaal(gjeldende) : SVARET_UTENFOR.spoersmaalUten}
    hjelp={gjeldende && eldre ? SVARET_UTENFOR.hjelpEldre(gjeldende, eldre) : SVARET_UTENFOR.hjelp}
    valg={svarvalg}
    bind:verdi={svaret.svart}
    feil={feil(id.svart)}
  />
  {#if svaret.svart}
    <div class="dokumentet">
      {#if dokumenter.length}
        <Valg
          navn={id.dokument}
          spoersmaal={SVARET_UTENFOR.dokumentet}
          valg={dokumentvalg}
          bind:verdi={svaret.dokument}
          feil={feil(id.dokument)}
          stablet
          lett
        />
      {/if}
      {#if ikkeLagtTil}
        <Valg
          navn={id.dokumenttype}
          spoersmaal={SVARET_UTENFOR.typen}
          valg={typevalg}
          bind:verdi={svaret.dokumenttype}
          feil={feil(id.dokumenttype)}
          stablet
        />
        <Datofelt
          id={id.dato}
          etikett={SVARET_UTENFOR.datoen}
          maks={idag}
          bind:verdi={svaret.dato}
          feil={feil(id.dato)}
        />
        <Linjefelt
          id={id.identifikasjon}
          etikett={SVARET_UTENFOR.identifikasjon}
          hjelp={SVARET_UTENFOR.identifikasjonHjelp}
          bredde="tekst"
          bind:verdi={svaret.identifikasjon}
          feil={feil(id.identifikasjon)}
        />
      {/if}
    </div>
  {/if}
</section>

<style>
  .svaret-utenfor {
    padding: var(--spacing-6) 0;
    border-bottom: var(--rule);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  /* Grunnen til spørsmålet, dempet under spørsmålet i vekt (system.md, «To vekter på et valg»). */
  .ikke-besvart {
    color: var(--ink-2);
  }
  .dokumentet {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
</style>
