<!--
  TE bytter varselet påberopelsen bygger på, i et kort brev uten en ny versjon av påberopelsen
  (VS-U146 punkt 11). TE velger blant varslene i saken. Rammen er `Kortbrev`. Kjernen lager brevet og
  avviser det den ikke godtar.
-->
<script lang="ts">
  import { sisteDatoopplysning, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Datokontroll from './Datokontroll.svelte';
  import { varselbyttet, type Byttevalg } from './kommandoer';
  import Kortbrev from './Kortbrev.svelte';
  import Melding from './Melding.svelte';
  import Valg from './Valg.svelte';
  import { VARSELBREVET, VARSELBYTTE, VARSELVALGET } from './tekster';
  import {
    paaberopelsen,
    varseletIBrevet,
    varsleneIByttet,
    virkningeneAvBrevet,
  } from './varselbrevet';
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
    /** Varselet som byttes (`bytte_varsel:<id>`). */
    gjelder: string;
    valg: Byttevalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
  } = $props();

  const fra = $derived(varseletIBrevet(u, gjelder)!.varselet);
  const kravet = $derived(paaberopelsen(u)!);
  const varslene = $derived(varsleneIByttet(u));
  const til = $derived(varslene.find((v) => v.valg.varsel === valg.varsler[0]) ?? null);
  // Uten forklaringen, så saken ikke regnes på nytt for hvert tegn.
  const etter = $derived(
    til && kjernesak.forhaandsvist(varselbyttet({ ...valg, forklaring: '' }, gjelder, [til]))
  );
  const virkninger = $derived(
    virkningeneAvBrevet(VARSELBYTTE.utfallet, etter, kjernesak.handlinger)
  );
</script>

<Kortbrev
  {kjernesak}
  {u}
  spor="forhold"
  {tittel}
  tekster={VARSELBYTTE}
  rader={[
    { dt: VARSELBREVET.paaberopelsen, dd: VARSELBREVET.brevet(kravet) },
    { dt: VARSELBREVET.staarI, dd: VARSELBREVET.brevet(fra), brev: fra.brev },
  ]}
  {virkninger}
  iBrevkontrollen={virkninger}
  mangel={til ? null : varslene.length ? VARSELVALGET.mangler : VARSELBYTTE.ingen}
  linjer={til ? [VARSELBYTTE.linjeNy(til.ref), VARSELBYTTE.linjeTidligere(fra)] : []}
  kommando={varselbyttet(valg, gjelder, til ? [til] : [])}
  bind:forklaring={valg.forklaring}
  {onbrevkontroll}
  {onforkast}
>
  {#snippet felt(id, feil)}
    <!-- Får fokus når noe mangler. Er det ikke noe å velge, sier meldingen hvorfor. -->
    <div {id} tabindex="-1">
      {#if varslene.length}
        <Valg
          navn={`${id}-varsel`}
          spoersmaal={VARSELBYTTE.spoersmaal}
          hjelp={VARSELBYTTE.hjelp(kravet)}
          valg={varslene.map((v) => ({
            verdi: v.valg.varsel,
            tekst: VARSELVALGET.navn(v),
            forklaring: VARSELVALGET.sted(v.ref.brev, v).join(' · '),
          }))}
          stablet
          bind:verdi={() => valg.varsler[0] ?? null, (id) => (valg.varsler = id ? [id] : [])}
          {feil}
        />
      {:else}
        <Melding art="info" levende={false}>{VARSELBYTTE.ingen}</Melding>
      {/if}
      <Datokontroll tekst={til ? datokontrollen([til.dato], sisteDatoopplysning(u)) : null} />
    </div>
  {/snippet}
</Kortbrev>
