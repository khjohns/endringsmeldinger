<!--
  Spørsmålet om byggherren har en innsigelse mot varslene etter én bestemmelse, i svaret på vederlagskravet
  (VS-U146 punkt 12 og 14). Svarene er de samme som for forholdet. Er innsigelsen ikke ventet, står en lenke som
  legger den til (VS-U167). Bygger kravposten på flere varsler, svarer byggherren samlet og kan si hvilke
  innsigelsen gjelder (VS-U146 punkt 15). Byggherrens tidligere innsigelse står over spørsmålet (#3454).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { innsigelsenSomHindrer } from '#lib/kjernesak/innsigelser.ts';
  import Avkrysninger from './Avkrysninger.svelte';
  import { VARSELSVARENE, type SvarOmVarselet } from './forholdssvar';
  import type { Innsigelsesvisning } from './innsigelser';
  import Knapp from './Knapp.svelte';
  import { innsigelsenI } from './kommandoer';
  import { fokuser } from './mangler';
  import { FORHOLDSSVAR, SKJEMA } from './tekster';
  import TidligereInnsigelse from './TidligereInnsigelse.svelte';
  import Knapperad from './Knapperad.svelte';
  import Valg from './Valg.svelte';

  let {
    navn,
    hjemmel,
    spoersmaal,
    tittel = null,
    svaret = $bindable(null),
    valgfri,
    valgfriHjelp = SKJEMA.innsigelsenIkkeVentet(hjemmel),
    kanVelges = VARSELSVARENE,
    innsigelsene = [],
    varslene = [],
    mot = $bindable([]),
    aapen = false,
    sagtFoer = null,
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
    /** Navnet på varselet foran den tidligere innsigelsen, når spørsmålet ikke har en egen overskrift. */
    tittel?: string | null;
    svaret: SvarOmVarselet | null;
    /** Kjernen venter ikke innsigelsen, og svaret kan sendes uten. */
    valgfri: boolean;
    /** Hjelpen når svaret er valgfritt, eller `null` når spørsmålet gjelder et varsel som er gitt. */
    valgfriHjelp?: string | null;
    /** Svarene kjernen tar imot for varselet. */
    kanVelges?: readonly SvarOmVarselet[];
    innsigelsene?: readonly Innsigelsesvisning[];
    /** Varslene kravposten bygger på etter bestemmelsen. */
    varslene?: readonly { id: string; tekst: string }[];
    /** Varslene innsigelsen gjelder. Tom er alle. */
    mot?: string[];
    /** Spørsmålet står åpent når skjemaet har lagt det til. */
    aapen?: boolean;
    /** Byggherrens svar på varselet i et tidligere brev, når de ikke hadde en innsigelse. */
    sagtFoer?: string | null;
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
  const hindrer = $derived(innsigelsenSomHindrer(innsigelsene));
  const aapent = $derived(!valgfri || aapen || lagtTil || svaret !== null || !!hindrer);
  const flere = $derived(varslene.length > 1);
  const svarene = $derived(FORHOLDSSVAR.varselSvar(flere));
  // Et svar uten innsigelsen frafaller den, også der svaret er valgfritt (VS-U146 punkt 12).
  const frafalles = $derived(
    hindrer?.iTideBetyr !== 'gjelder_ikke' &&
      !!hindrer &&
      (svaret === 'ingen' || (svaret === null && valgfri))
  );
  const hjelp = $derived(
    [valgfri ? valgfriHjelp : null, flere ? FORHOLDSSVAR.varselSamlet : null, sagtFoer]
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
    <TidligereInnsigelse id={`${navn}-foer`} {innsigelsene} {tittel} />
    {#if kompakt}
      <Knapperad
        {navn}
        {spoersmaal}
        {hjelp}
        {valgfri}
        {feil}
        beskrevetAv={[innsigelsene.length ? `${navn}-foer` : undefined, beskrevetAv]
          .filter(Boolean)
          .join(' ') || undefined}
        valg={kanVelges.map((verdi) => ({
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
        valg={kanVelges.map((verdi) => ({ verdi, tekst: svarene[verdi] }))}
        bind:verdi={svaret}
        stablet
        {lett}
        {valgfri}
        beskrevetAv={[innsigelsene.length ? `${navn}-foer` : undefined, beskrevetAv]
          .filter(Boolean)
          .join(' ') || undefined}
        {feil}
      />
    {/if}
    <!-- Den levende regionen står fra start, så teksten leses opp når den kommer. -->
    <div aria-live="polite">
      {#if frafalles}<p class="dempet">{FORHOLDSSVAR.innsigelsenFrafalles}</p>{/if}
    </div>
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
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
</style>
