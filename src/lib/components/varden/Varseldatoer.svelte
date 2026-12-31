<!--
  Datoene ved spørsmålet om varselet i svarskjemaet: når TE ble klar over forholdet, når varselet
  og kravet ble sendt, og tiden til varselet, eller til kravet når det er varselet. Byggherren vurderer selv om varselet kom i tide.
-->
<script lang="ts">
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import {
    datertMedBrev,
    datoraden,
    datoradene,
    varsleneIFristkravet,
    varselsdatoene,
  } from './varselsdatoene';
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
    foerst = [],
    id,
  }: {
    u: Utledning;
    /** Radene over datoen for varselet, som datoen totalentreprenøren oppgir etter § 34.1.3. */
    foerst?: readonly Datorad[];
    id?: string;
  } & (Kravet | Varselet) = $props();
  const R = SKJEMA.datorader;

  const radene = $derived.by((): Datorad[] => {
    if (!krav)
      return [...foerst, ...datoraden(R.varslet, gjelder ? datertMedBrev(u, gjelder) : null)];
    const frist = spor === 'frist';
    return datoradene(
      varselsdatoene(u, frist ? '33.4' : '34.1.2', krav),
      {
        klarOver: R.klarOverForholdet,
        kravet: R.kravetSendt,
        kravetSomVarsel: frist ? R.kravetSendt : R.varslet,
        tidTilKravet: frist ? R.tidTilKravet : R.tidBrukt,
      },
      frist ? varsleneIFristkravet(u, krav) : []
    );
  });
</script>

{#if radene.length}
  <Datorader rader={radene} {id} />
{/if}
