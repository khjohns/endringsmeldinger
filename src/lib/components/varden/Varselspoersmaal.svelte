<!--
  Spørsmålet om byggherren har en innsigelse mot varslene etter én bestemmelse, i svaret på vederlagskravet
  (VS-U146 punkt 12 og 14). Svarene er de samme som for forholdet. Er innsigelsen ikke ventet, står en lenke som
  legger den til (VS-U167). Bygger kravposten på flere varsler, svarer byggherren samlet og kan si hvilke
  innsigelsen gjelder (VS-U146 punkt 15). Byggherrens tidligere svar står over spørsmålet (VS-U178).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Avkrysninger from './Avkrysninger.svelte';
  import { VARSELSVARENE, type SvarOmVarselet } from './forholdssvar';
  import type { Begrunnelsesfeltet, SvarISkjemaet } from './innsigelser';
  import Knapp from './Knapp.svelte';
  import { innsigelsenI } from './kommandoer';
  import { fokuser } from './mangler';
  import { FORHOLDSSVAR, SKJEMA } from './tekster';
  import Svarhistorikk from './Svarhistorikk.svelte';
  import Knapperad from './Knapperad.svelte';
  import Valg from './Valg.svelte';

  let {
    navn,
    hjemmel,
    spoersmaal,
    svaret = $bindable(null),
    valgfri,
    valgfriHjelp = SKJEMA.innsigelsenIkkeVentet(hjemmel),
    tidligere = [],
    felt = null,
    naa,
    varslene = [],
    mot = $bindable([]),
    aapen = false,
    kompakt = false,
    lett = false,
    feil = null,
    overskrift,
    beskrevetAv,
    foran,
    children,
  }: {
    navn: string;
    hjemmel: string;
    spoersmaal: string;
    svaret: SvarOmVarselet | null;
    /** Kjernen venter ikke innsigelsen, og svaret kan sendes uten. */
    valgfri: boolean;
    /** Hjelpen når svaret er valgfritt, eller `null` når spørsmålet gjelder et varsel som er gitt. */
    valgfriHjelp?: string | null;
    tidligere?: readonly SvarISkjemaet[];
    /** Feltet «Vis til» setter inn i. */
    felt?: Begrunnelsesfeltet | null;
    /** Se `Svarhistorikk`. */
    naa?: readonly string[];
    /** Varslene kravposten bygger på etter bestemmelsen. */
    varslene?: readonly { id: string; tekst: string }[];
    /** Varslene innsigelsen gjelder. Tom er alle. */
    mot?: string[];
    /** Spørsmålet står åpent når skjemaet har lagt det til. */
    aapen?: boolean;
    kompakt?: boolean;
    lett?: boolean;
    feil?: string | null;
    /** Id-en til overskriften, som skiller like lenker for skjermleseren (#3338). */
    overskrift: string;
    beskrevetAv?: string;
    /** Datoene og «Gjelder hvis» over spørsmålet. */
    foran?: Snippet;
    /** Det som følger av innsigelsen, som beløpet når den fører frem. */
    children?: Snippet;
  } = $props();

  let lagtTil = $state(false);
  const aapent = $derived(!valgfri || aapen || lagtTil || svaret !== null || tidligere.length > 0);
  const flere = $derived(varslene.length > 1);
  const svarene = $derived(FORHOLDSSVAR.varselSvar(flere));
  const hjelp = $derived(
    [valgfri ? valgfriHjelp : null, flere ? FORHOLDSSVAR.varselSamlet : null]
      .filter(Boolean)
      .join(' ') || undefined
  );

  async function leggTil() {
    lagtTil = true;
    await fokuser(() => document.getElementById(navn));
  }
</script>

{#if aapent}
  <div class="varselet" class:lett>
    {@render foran?.()}
    <Svarhistorikk
      id={`${navn}-foer`}
      {tidligere}
      {naa}
      {felt}
      innsigelse={!!innsigelsenI(svaret)}
    />
    {#if kompakt}
      <Knapperad
        {navn}
        {spoersmaal}
        {hjelp}
        {valgfri}
        {feil}
        beskrevetAv={[tidligere.length ? `${navn}-foer` : undefined, beskrevetAv]
          .filter(Boolean)
          .join(' ') || undefined}
        valg={VARSELSVARENE.map((verdi) => ({
          verdi,
          tekst: SKJEMA.korteVarselsvar[verdi],
          lest: svarene[verdi],
        }))}
        bind:verdi={svaret}
      />
    {:else}
      <Valg
        {navn}
        {spoersmaal}
        {hjelp}
        valg={VARSELSVARENE.map((verdi) => ({ verdi, tekst: svarene[verdi] }))}
        bind:verdi={svaret}
        stablet
        {lett}
        {valgfri}
        beskrevetAv={[tidligere.length ? `${navn}-foer` : undefined, beskrevetAv]
          .filter(Boolean)
          .join(' ') || undefined}
        {feil}
      />
    {/if}
    {#if flere && innsigelsenI(svaret)}
      <Avkrysninger
        id={`${navn}-varslene`}
        spoersmaal={SKJEMA.motVarslene}
        hjelp={SKJEMA.motVarsleneHjelp}
        valg={varslene.map((v) => ({ verdi: v.id, tekst: v.tekst }))}
        erValgt={(id) => mot.includes(id)}
        onendre={(id, valgt) => (mot = valgt ? [...mot, id] : mot.filter((x) => x !== id))}
        stablet
      />
    {/if}
    {@render children?.()}
  </div>
{:else}
  <Knapp variant="lenke" iFlukt aria-describedby={overskrift} onclick={leggTil}
    >{SKJEMA.leggTilInnsigelse(hjemmel)}</Knapp
  >
{/if}

<style>
  .varselet {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  /* Datoene hører til spørsmålet under, ikke til feltet over. */
  .varselet.lett {
    margin-top: var(--spacing-4);
  }
</style>
