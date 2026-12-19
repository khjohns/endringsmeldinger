<!--
  Informasjonsflaten i svaret på vederlag eller frist mens påberopelsen av forholdet ikke er
  besvart (GR-U43, GR-U44, U-9 og D-10 i BF-08). Flaten sier at brevet får forbeholdet, og har
  ingen obligatoriske valg. «Vis til et tidligere svar» åpner henvisningen til et svar byggherren
  har gitt utenfor løsningen: korrespondanse fra byggherren i saken, eller typen, datoen og en kort
  beskrivelse. «Gå til forholdet» åpner forholdet, der svaret kan registreres (U-14).
-->
<script lang="ts">
  import { DOKUMENTTYPER } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import Datofelt from './Datofelt.svelte';
  import Knapp from './Knapp.svelte';
  import Knapperad from './Knapperad.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Melding from './Melding.svelte';
  import Valg from './Valg.svelte';
  import { brevene, type Brevet } from './lesing';
  import { feltene, tomtSvar, type SvaretUtenfor } from './svaretutenfor';
  import { LEGG_TIL, SVARET_UTENFOR, VEDERLAGET } from './tekster';

  let {
    u,
    uid,
    dokumenter,
    svaret = $bindable(),
    feil,
    idag,
    onforholdet,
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
    /** Åpner forholdet uten å forkaste utkastet (U-9 og U-14 i BF-08). */
    onforholdet?: () => void;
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
  const dokumentvalg = $derived([
    ...dokumenter.map((b) => ({
      verdi: b.id,
      tekst: b.beskrivelse ?? LEGG_TIL.sammeValg(b),
      forklaring: LEGG_TIL.sammeSendt(b),
    })),
    { verdi: '', tekst: SVARET_UTENFOR.ikkeLagtTil },
  ]);
  // «Fjern henvisningen» tar henvisningen ut av brevet og tømmer feltene (oppdragsgiver 19.12).
  function fjern() {
    Object.assign(svaret, tomtSvar(svaret.paaberopelse));
  }
  const typevalg = DOKUMENTTYPER.map((t) => ({ verdi: t, tekst: SVARET_UTENFOR.typene[t] }));
</script>

<section class="svaret-utenfor" aria-labelledby={`${uid}-ikke-registrert`}>
  <Melding art="info" levende={false}>
    <p class="tittel" id={`${uid}-ikke-registrert`}>{SVARET_UTENFOR.ikkeRegistrert}</p>
    <p>{SVARET_UTENFOR.forbeholdet}</p>
    <p class="lenkene">
      <!-- Én knapp som bytter navn, så fokuset blir stående (WCAG 2.4.3). -->
      <Knapp
        variant="lenke"
        kompakt
        iFlukt
        aria-expanded={svaret.aapen}
        aria-controls={svaret.aapen ? id.henvisningen : undefined}
        onclick={() => (svaret.aapen ? fjern() : (svaret.aapen = true))}
        >{svaret.aapen ? SVARET_UTENFOR.fjern : SVARET_UTENFOR.visTil}</Knapp
      >
      {#if onforholdet}
        <Knapp variant="lenke" kompakt iFlukt onclick={onforholdet}>{VEDERLAGET.tilForholdet}</Knapp
        >
      {/if}
    </p>
  </Melding>
  {#if svaret.aapen}
    <div class="henvisningen" id={id.henvisningen}>
      <p>{gjeldende ? SVARET_UTENFOR.henvisningen(gjeldende) : SVARET_UTENFOR.henvisningenUten}</p>
      {#if gjeldende && eldre}
        <p class="dempet">{SVARET_UTENFOR.hjelpEldre(gjeldende, eldre)}</p>
      {/if}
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
        <Knapperad
          navn={id.dokumenttype}
          spoersmaal={SVARET_UTENFOR.typen}
          valg={typevalg}
          bind:verdi={svaret.dokumenttype}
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

<style>
  .svaret-utenfor {
    padding: var(--spacing-6) 0;
    border-bottom: var(--rule);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-5);
  }
  .svaret-utenfor p {
    margin: 0;
  }
  .tittel {
    font-weight: 600;
  }
  .svaret-utenfor .lenkene {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--spacing-5);
    row-gap: var(--spacing-2);
    margin-top: var(--spacing-2);
  }
  .henvisningen {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  .dempet {
    color: var(--ink-2);
  }
</style>
