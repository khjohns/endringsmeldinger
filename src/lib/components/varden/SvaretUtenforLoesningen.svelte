<!--
  Spørsmålet om byggherren alt har svart utenfor løsningen, i svaret på vederlag eller frist mens
  påberopelsen av forholdet ikke er besvart (OV-U45, U-9 og D-10 i BF-08, prototypen
  `forholdssvar.html`, `#henvisning`). «Nei» gir forbeholdet, og «Ja» gir henvisningen til
  dokumentet: korrespondanse fra byggherren i saken, eller typen, datoen og en kort beskrivelse.
  Ingenting er forhåndsvalgt.
-->
<script lang="ts">
  import { stor } from '#kjerne/frosset/brevdeler.ts';
  import { DOKUMENTTYPER, type Dokumenttype } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/utled.ts';
  import Datofelt from './Datofelt.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Valg from './Valg.svelte';
  import { brevene } from './lesing';
  import { dokumentene, feltene, type SvaretUtenfor } from './svaretutenfor';
  import { SVARET_UTENFOR } from './tekster';

  let {
    u,
    uid,
    svaret = $bindable(),
    feil,
    idag,
  }: {
    u: Utledning;
    /** Starten på ID-ene, den samme som skjemaet gir manglene (`manglerI`). */
    uid: string;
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
  const dokumenter = $derived(dokumentene(u));
  const ikkeLagtTil = $derived(!dokumenter.length || svaret.dokument === null);
</script>

{#if gjeldende}
  <section class="svaret-utenfor" aria-labelledby={`${uid}-ikke-besvart`}>
    <p class="ikke-besvart" id={`${uid}-ikke-besvart`}>
      <strong>{SVARET_UTENFOR.ikkeBesvart(gjeldende)}</strong>
    </p>
    <Valg
      navn={id.svart}
      spoersmaal={SVARET_UTENFOR.spoersmaal(gjeldende)}
      hjelp={eldre ? SVARET_UTENFOR.hjelpEldre(gjeldende, eldre) : SVARET_UTENFOR.hjelp}
      valg={[
        { verdi: false, tekst: SVARET_UTENFOR.nei(gjeldende) },
        { verdi: true, tekst: SVARET_UTENFOR.ja(gjeldende) },
      ]}
      bind:verdi={svaret.svart}
      feil={feil(id.svart)}
    />
    {#if svaret.svart}
      <div class="dokumentet">
        {#if dokumenter.length}
          <Valg
            navn={id.dokument}
            spoersmaal={SVARET_UTENFOR.dokumentet}
            valg={[
              ...dokumenter.map((b) => ({
                verdi: b.id,
                tekst: b.beskrivelse ?? stor(b.omtale ?? ''),
                forklaring: b.beskrivelse && b.omtale ? stor(b.omtale) : undefined,
              })),
              { verdi: '', tekst: SVARET_UTENFOR.ikkeLagtTil },
            ]}
            bind:verdi={
              () => (svaret.dokument === undefined ? null : (svaret.dokument ?? '')),
              (x: string | null) => (svaret.dokument = x === null ? undefined : x || null)
            }
            feil={feil(id.dokument)}
            stablet
            lett
          />
        {/if}
        {#if ikkeLagtTil}
          <Valg
            navn={id.dokumenttype}
            spoersmaal={SVARET_UTENFOR.typen}
            valg={DOKUMENTTYPER.map((t) => ({ verdi: t, tekst: SVARET_UTENFOR.typene[t] }))}
            bind:verdi={
              () => svaret.dokumenttype, (x: Dokumenttype | null) => (svaret.dokumenttype = x)
            }
            feil={feil(id.dokumenttype)}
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
{/if}

<style>
  .svaret-utenfor {
    padding: var(--spacing-5) var(--spacing-6);
    border-bottom: var(--rule);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  .ikke-besvart {
    color: var(--ink);
  }
  .dokumentet {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
</style>
