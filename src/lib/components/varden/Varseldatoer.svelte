<!--
  Datoene ved spørsmålet om varselet i svarskjemaet: når TE ble klar over forholdet, når varselet
  og kravet ble sendt, og tiden til varselet, eller til kravet når det er varselet. Er datoen for
  kravet eller varselet rettet, står datoen som gjelder, med brevet den kommer fra (U-6 i BF-50,
  MM-U63). Byggherren vurderer selv om varselet kom i tide.
-->
<script lang="ts">
  import { sakenPaaDagen } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import {
    datertMedBrev,
    datoraden,
    datoradene,
    rettingslinja,
    varselsdatoene,
  } from './varselsdatoene';
  import Datoer from './Datoer.svelte';
  import Datorader, { type Datorad } from './Datorader.svelte';
  import { SKJEMA } from './tekster';

  type Kravet = {
    spor: 'vederlag' | 'frist';
    /** Kravversjonen svaret gjelder. Datoene står som rader. */
    krav: string;
    gjelder?: never;
  };
  type Varselet = {
    /** Varselet eller kravet ved et enkelt valg om rettidighet. */
    gjelder: string | undefined;
    spor?: never;
    krav?: never;
  };

  let {
    u,
    spor,
    gjelder,
    krav,
    svaretSendt = null,
    rader = false,
    foerst = [],
    medDatoen = false,
    id,
  }: {
    u: Utledning;
    /**
     * Dagen et svar lagt til oppgir at det ble sendt. Da gjelder opplysningene og rettingene sendt
     * til og med den dagen (OV-U98, punkt 8 i MM-U59).
     */
    svaretSendt?: string | null;
    /** Med `gjelder`: datoen som en rad med navn, dato og kilde, og ikke som en setning. */
    rader?: boolean;
    /** Radene over datoen for varselet, som datoen totalentreprenøren oppgir etter § 34.1.3. */
    foerst?: readonly Datorad[];
    /** Med `gjelder`: datoen varselet ble sendt står også når den ikke er rettet. */
    medDatoen?: boolean;
    id?: string;
  } & (Kravet | Varselet) = $props();
  const R = SKJEMA.datorader;

  const paaDagen = $derived(sakenPaaDagen(u, svaretSendt));
  const varselet = $derived(gjelder ? datertMedBrev(paaDagen, gjelder) : null);
  const rettet = $derived(rettingslinja(varselet));

  const radene = $derived.by((): Datorad[] => {
    if (!krav)
      return rader
        ? [...foerst, ...(medDatoen || rettet ? datoraden(R.varslet, varselet) : [])]
        : [];
    const frist = spor === 'frist';
    return datoradene(varselsdatoene(paaDagen, frist ? '33.4' : '34.1.2', krav), {
      klarOver: R.klarOverForholdet,
      kravet: R.kravetSendt,
      kravetSomVarsel: frist ? R.kravetSendt : R.varslet,
      tidTilKravet: frist ? R.tidTilKravet : R.tidBrukt,
    });
  });
</script>

{#if radene.length}
  <Datorader rader={radene} {id} />
{:else if rettet && !rader}
  <Datoer tekst={rettet} />
{/if}
