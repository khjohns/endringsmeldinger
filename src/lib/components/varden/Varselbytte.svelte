<!--
  TE bytter varselet påberopelsen bygger på, i et kort brev uten en ny versjon av påberopelsen
  (VS-U146 punkt 11). TE velger blant varslene i saken. Rammen er `Kortbrev`. Kjernen lager brevet og
  avviser det den ikke godtar.
-->
<script lang="ts">
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { UTSAGNSTITTEL } from '#kjerne/frosset/brevtittel.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import { varselbyttet, type Byttevalg } from './kommandoer';
  import Kortbrev from './Kortbrev.svelte';
  import Melding from './Melding.svelte';
  import Valg from './Valg.svelte';
  import { VARSELBREVET, VARSELBYTTE, VARSELVALGET } from './tekster';
  import {
    paaberopelsen,
    svaretOmVarselet,
    varseletIBrevet,
    varsleneIByttet,
  } from './varselbrevet';

  let {
    kjernesak,
    u,
    gjelder,
    valg = $bindable(),
    onbrevkontroll,
    onforkast,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Varselet som byttes (`bytte_varsel:<id>`). */
    gjelder: string;
    valg: Byttevalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    onforkast: () => void;
  } = $props();

  const fra = $derived(varseletIBrevet(u, gjelder)!.varselet);
  const kravet = $derived(paaberopelsen(u)!);
  const varslene = $derived(varsleneIByttet(u));
  const til = $derived(varslene.find((v) => v.valg.varsel === valg.varsel) ?? null);
  const svaret = $derived(svaretOmVarselet(u, gjelder));
  const virkninger = $derived([
    VARSELBYTTE.utfallet,
    ...(svaret
      ? [
          VARSELBREVET.svaretGjelder(
            svaret,
            'varselet',
            kjernesak.handlinger.includes('godta:forhold')
          ),
        ]
      : []),
  ]);
</script>

<Kortbrev
  {kjernesak}
  {u}
  spor="forhold"
  tittel={UTSAGNSTITTEL.bytte_av_varsel}
  tekster={VARSELBYTTE}
  rader={[
    { dt: VARSELBREVET.paaberopelsen, dd: VARSELBREVET.brevet(kravet) },
    { dt: VARSELBREVET.staarI, dd: VARSELBREVET.brevet(fra), brev: fra.brev },
  ]}
  {virkninger}
  iBrevkontrollen={virkninger}
  mangel={til ? null : varslene.length ? VARSELBYTTE.mangler : VARSELBYTTE.ingen}
  linjer={til ? [VARSELBYTTE.linjeNy(til.ref), VARSELBYTTE.linjeTidligere(fra)] : []}
  kommando={varselbyttet(valg, gjelder, til)}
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
          bind:verdi={valg.varsel}
          {feil}
        />
      {:else}
        <Melding art="info" levende={false}>{VARSELBYTTE.ingen}</Melding>
      {/if}
    </div>
  {/snippet}
</Kortbrev>
